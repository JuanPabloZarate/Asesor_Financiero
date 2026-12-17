import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAuth';
import {
  createKnowledgeBaseItem,
  getKnowledgeBaseItemById,
  listKnowledgeBaseItems,
  updateKnowledgeBaseItem,
} from '@/lib/db';
import type {
  KnowledgeBaseCategory,
  KnowledgeBaseItem,
  KnowledgeBaseStatus,
} from '@/types';

const VALID_STATUSES: KnowledgeBaseStatus[] = [
  'activo',
  'en_revision',
  'borrador',
  'desactualizado',
];

const VALID_CATEGORIES: KnowledgeBaseCategory[] = [
  'producto',
  'normativa_asfi',
  'objeciones',
  'playbook',
  'respuestas_rapidas',
  'faq',
  'bancos',
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export async function GET(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const allItems = await listKnowledgeBaseItems();

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get('status') as KnowledgeBaseStatus | null;
    const categoryFilter = searchParams.get('category') as KnowledgeBaseCategory | null;
    const queryText = searchParams.get('q')?.trim().toLowerCase() ?? '';

    const items = allItems.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (categoryFilter && item.category !== categoryFilter) return false;
      if (queryText) {
        const haystack = `${item.title} ${item.summary} ${item.content} ${item.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(queryText)) return false;
      }
      return true;
    });

    const byStatus: Record<KnowledgeBaseStatus, number> = {
      activo: 0,
      en_revision: 0,
      borrador: 0,
      desactualizado: 0,
    };
    const byCategory: Record<string, number> = {};

    for (const item of allItems) {
      if (item.status in byStatus) {
        byStatus[item.status] += 1;
      }
      byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    }

    return NextResponse.json({
      ok: true,
      items,
      stats: {
        total: allItems.length,
        ...byStatus,
        byCategory,
      },
    });
  } catch (error) {
    console.error('[api/admin/knowledge-base GET] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al obtener las bases de conocimiento.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const body = (await request.json()) as Partial<KnowledgeBaseItem>;
    const title = String(body.title ?? '').trim();
    const content = String(body.content ?? '').trim();
    const summary = String(body.summary ?? '').trim() || content.slice(0, 140);
    const category = (body.category ?? 'normativa_asfi') as KnowledgeBaseCategory;
    const status = (body.status ?? 'borrador') as KnowledgeBaseStatus;

    if (!title || !content) {
      return NextResponse.json(
        { ok: false, error: 'El título y el contenido son obligatorios.' },
        { status: 400 }
      );
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { ok: false, error: 'Categoría inválida.' },
        { status: 400 }
      );
    }

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { ok: false, error: 'Estado inválido.' },
        { status: 400 }
      );
    }

    const tags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean)
      : [];

    const item = await createKnowledgeBaseItem({
      slug: body.slug?.trim() || slugify(title) || `kb-${Date.now()}`,
      title,
      category,
      summary,
      content,
      status,
      tags,
      notes: body.notes?.trim() || null,
      source: 'panel-admin',
      updated_by: auth.session.sub,
    });

    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (error) {
    console.error('[api/admin/knowledge-base POST] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al crear elemento de base de conocimiento.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = requireAdminSession(request);
  if ('response' in auth) return auth.response;

  try {
    const body = (await request.json()) as Partial<KnowledgeBaseItem> & {
      id?: string;
    };
    const id = String(body.id ?? '').trim();
    if (!id) {
      return NextResponse.json(
        { ok: false, error: 'El id del elemento es obligatorio.' },
        { status: 400 }
      );
    }

    // Ensure seed items exist before lookup
    await listKnowledgeBaseItems();
    const existing = await getKnowledgeBaseItemById(id);
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: 'Elemento de base de conocimiento no encontrado.' },
        { status: 404 }
      );
    }

    if (body.status && !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { ok: false, error: 'Estado inválido.' },
        { status: 400 }
      );
    }

    if (body.category && !VALID_CATEGORIES.includes(body.category)) {
      return NextResponse.json(
        { ok: false, error: 'Categoría inválida.' },
        { status: 400 }
      );
    }

    const patch: Partial<KnowledgeBaseItem> = {
      updated_by: auth.session.sub,
    };

    if (body.title !== undefined) patch.title = String(body.title).trim();
    if (body.summary !== undefined) patch.summary = String(body.summary).trim();
    if (body.content !== undefined) patch.content = String(body.content).trim();
    if (body.status !== undefined) patch.status = body.status;
    if (body.category !== undefined) patch.category = body.category;
    if (body.notes !== undefined) patch.notes = body.notes ? String(body.notes).trim() : null;
    if (body.tags !== undefined && Array.isArray(body.tags)) {
      patch.tags = body.tags.map((t) => String(t).trim()).filter(Boolean);
    }

    const updated = await updateKnowledgeBaseItem(id, patch);
    return NextResponse.json({ ok: true, item: updated });
  } catch (error) {
    console.error('[api/admin/knowledge-base PATCH] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al actualizar base de conocimiento.' },
      { status: 500 }
    );
  }
}
