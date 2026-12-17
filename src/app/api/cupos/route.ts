import { NextRequest, NextResponse } from 'next/server';
import { countActiveOrdersByProductSlug } from '@/lib/db';
import {
  COMPLETE_ADVISORY_PRODUCT_SLUG,
  COMPLETE_ADVISORY_TOTAL_CUPOS,
  COURSE_PRODUCT_SLUG,
  COURSE_TOTAL_CUPOS,
  SECURITY_PRODUCT_SLUG,
  SECURITY_TOTAL_CUPOS,
} from '@/data/knowledgeBase';

export const dynamic = 'force-dynamic';

type CupoTier = 'free' | 'half_off' | 'regular' | 'full';

function buildCuposPayload(slug: string, usados: number) {
  if (slug === COMPLETE_ADVISORY_PRODUCT_SLUG) {
    const totalCupos = COMPLETE_ADVISORY_TOTAL_CUPOS;
    const disponibles = Math.max(0, totalCupos - usados);
    const currentTier: CupoTier = usados >= totalCupos ? 'full' : 'regular';

    return {
      slug,
      totalCupos,
      usados,
      disponibles,
      freeTotal: 0,
      freeRemaining: 0,
      halfOffTotal: 0,
      halfOffRemaining: 0,
      nextPosition: usados + 1,
      currentTier,
      regularPriceBs: 189,
      currentPriceBs: 189,
    };
  }

  if (slug === SECURITY_PRODUCT_SLUG) {
    const totalCupos = SECURITY_TOTAL_CUPOS;
    const disponibles = Math.max(0, totalCupos - usados);
    const currentTier: CupoTier = usados >= totalCupos ? 'full' : 'regular';

    return {
      slug,
      totalCupos,
      usados,
      disponibles,
      freeTotal: 0,
      freeRemaining: 0,
      halfOffTotal: 0,
      halfOffRemaining: 0,
      nextPosition: usados + 1,
      currentTier,
      regularPriceBs: 89,
      currentPriceBs: 89,
    };
  }

  // Default: curso-seguridad-bancaria
  const totalCupos = COURSE_TOTAL_CUPOS;
  const disponibles = Math.max(0, totalCupos - usados);
  const freeTotal = 1;
  const freeRemaining = usados === 0 ? 1 : 0;
  const halfOffTotal = 5;
  const halfOffRemaining =
    usados < 6 ? Math.max(0, Math.min(5, 6 - Math.max(1, usados))) : 0;
  const nextPosition = usados + 1;

  let currentTier: CupoTier;
  let currentPriceBs: number;

  if (usados >= totalCupos) {
    currentTier = 'full';
    currentPriceBs = 89;
  } else if (usados === 0) {
    currentTier = 'free';
    currentPriceBs = 0;
  } else if (usados <= 5) {
    currentTier = 'half_off';
    currentPriceBs = 44.5;
  } else {
    currentTier = 'regular';
    currentPriceBs = 89;
  }

  return {
    slug,
    totalCupos,
    usados,
    disponibles,
    freeTotal,
    freeRemaining,
    halfOffTotal,
    halfOffRemaining,
    nextPosition,
    currentTier,
    regularPriceBs: 89,
    currentPriceBs,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug')?.trim() || COURSE_PRODUCT_SLUG;

  try {
    const usados = await countActiveOrdersByProductSlug(slug);
    return NextResponse.json(buildCuposPayload(slug, usados));
  } catch (error) {
    console.warn('[api/cupos GET] Fallback seguro:', error);
    return NextResponse.json(buildCuposPayload(slug, 0));
  }
}
