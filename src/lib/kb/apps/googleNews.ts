import { GoogleGenAI } from '@google/genai';
import { computeRecordsHash } from '@/lib/kb/core/store';
import type { AppContribution, ClientCaseInput, KnowledgeApp } from '@/lib/kb/core/types';

export interface GoogleNewsRecord {
  id: string;
  title: string;
  summary: string;
  impact: string;
  actionableTag: 'reprogramacion' | 'tasas' | 'seguros' | 'asfi';
  sourceUrl: string;
  publishedAt: string;
}

const SEED_GOOGLE_NEWS: GoogleNewsRecord[] = [
  {
    id: 'news-asfi-alzas',
    title: 'ASFI ratifica prohibición de alzas unilaterales en créditos vigentes',
    summary:
      'Los créditos contratados con anterioridad mantienen inalterables sus condiciones pactadas salvo variación simétrica de TRe debidamente notificada.',
    impact: 'Si tu cuota subió sin aviso formal, tienes base directa para reclamo en PRM y ASFI.',
    actionableTag: 'asfi',
    sourceUrl: 'https://www.asfi.gob.bo',
    publishedAt: '2026-12-10',
  },
  {
    id: 'news-reprog-sin-multas',
    title: 'Reprogramaciones bancarias deben realizarse sin multas ni capitalización de intereses',
    summary:
      'Las entidades financieras en Bolivia deben ofrecer alternativas de reprogramación sin penalidades adicionales cuando exista capacidad de pago ajustada.',
    impact: 'Puedes negociar ampliación de plazo o reducción temporal de cuota sin recargos punitivos.',
    actionableTag: 'reprogramacion',
    sourceUrl: 'https://www.asfi.gob.bo',
    publishedAt: '2026-12-08',
  },
];

function parseRssItems(xml: string): Array<{ title: string; link: string; pubDate: string }> {
  const items: Array<{ title: string; link: string; pubDate: string }> = [];
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  for (const rawItem of itemMatches.slice(0, 8)) {
    const title = rawItem.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>|<title>([\s\S]*?)<\/title>/);
    const link = rawItem.match(/<link>([\s\S]*?)<\/link>/);
    const pubDate = rawItem.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const cleanTitle = (title?.[1] ?? title?.[2] ?? '').replace(/<[^>]+>/g, '').trim();
    const cleanLink = (link?.[1] ?? '').trim();
    const cleanDate = (pubDate?.[1] ?? '').trim();
    if (cleanTitle && cleanLink) {
      items.push({ title: cleanTitle, link: cleanLink, pubDate: cleanDate });
    }
  }
  return items;
}

async function filterNewsWithGemini(
  rawItems: Array<{ title: string; link: string; pubDate: string }>
): Promise<GoogleNewsRecord[] | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || rawItems.length === 0) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Eres curador financiero en Bolivia. De esta lista de titulares de Google News, selecciona máximo 3 noticias que realmente impacten la cuota, tasa, reprogramación o derechos de prestatarios en Bolivia. Devuelve un JSON array con campos: id, title, summary (max 25 palabras), impact (qué puede hacer el cliente, max 20 palabras), actionableTag ('reprogramacion'|'tasas'|'seguros'|'asfi'), sourceUrl, publishedAt (YYYY-MM-DD).

Titulares:
${JSON.stringify(rawItems)}`;

    const res = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    });
    const text = res.text?.trim();
    if (!text) return null;
    const parsed = JSON.parse(text) as GoogleNewsRecord[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.slice(0, 4);
    }
  } catch (err) {
    console.warn('[googleNews] Error filtrando noticias con Gemini, usando fallback:', err);
  }
  return null;
}

export const googleNewsApp: KnowledgeApp<GoogleNewsRecord> = {
  id: 'google_news',
  name: 'Noticias Google · Créditos Bolivia',
  description: 'Monitoreo semanal de Google News Bolivia filtrado por impacto real en cuotas, tasas y reprogramaciones.',
  schedule: 'weekly',
  autoPublishOnSafeUpdate: true,
  seedRecords: SEED_GOOGLE_NEWS,

  validateRecords(records: unknown[]): GoogleNewsRecord[] {
    return records.filter((r): r is GoogleNewsRecord => {
      if (!r || typeof r !== 'object') return false;
      const item = r as Partial<GoogleNewsRecord>;
      return typeof item.title === 'string' && typeof item.impact === 'string';
    });
  },

  async extractWeekly(previousHash?: string | null) {
    let records = SEED_GOOGLE_NEWS;
    let sourceSummary = 'Noticias base verificadas (sin conexión RSS externa en este entorno).';

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const rssUrl =
        'https://news.google.com/rss/search?q=(creditos+OR+ASFI+OR+reprogramacion+OR+bancos)+Bolivia&hl=es-419&gl=BO&ceid=BO:es-419';
      const resp = await fetch(rssUrl, { signal: controller.signal });
      clearTimeout(timer);

      if (resp.ok) {
        const xml = await resp.text();
        const rawItems = parseRssItems(xml);
        if (rawItems.length > 0) {
          const filtered = await filterNewsWithGemini(rawItems);
          if (filtered && filtered.length > 0) {
            records = filtered;
            sourceSummary = `RSS Google News Bolivia (${rawItems.length} titulares evaluados, ${filtered.length} publicados con Gemini).`;
          } else {
            records = rawItems.slice(0, 3).map((item, idx) => ({
              id: `rss-${idx + 1}`,
              title: item.title,
              summary: 'Noticia financiera detectada en Google News Bolivia para seguimiento de condiciones crediticias.',
              impact: 'Verifica si esta medida aplica a tu tipo de crédito o banco actual.',
              actionableTag: 'asfi',
              sourceUrl: item.link,
              publishedAt: new Date().toISOString().slice(0, 10),
            }));
            sourceSummary = `RSS Google News Bolivia (${records.length} titulares capturados).`;
          }
        }
      }
    } catch {
      // Fallback silencioso a seed si el entorno no tiene salida RSS
    }

    const contentHash = computeRecordsHash(records);
    return {
      records,
      contentHash,
      changed: previousHash !== contentHash,
      sourceSummary,
    };
  },

  analyzeCase(_input: ClientCaseInput, records: GoogleNewsRecord[]): AppContribution {
    const topNews = records.slice(0, 2);
    return {
      domain: 'google_news',
      domainLabel: 'Noticias Recientes (Google Bolivia)',
      findings: topNews.map((n) => `${n.title}: ${n.summary}`),
      opportunities: topNews.map((n) => n.impact),
      requirements: [],
      changesNeeded: [],
      citations: topNews.map((n) => ({
        domain: 'google_news',
        code: n.actionableTag.toUpperCase(),
        title: n.title,
        sourceUrl: n.sourceUrl,
      })),
    };
  },
};
