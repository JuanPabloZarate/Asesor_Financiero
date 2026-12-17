import { NextRequest, NextResponse } from 'next/server';
import { countActiveOrdersByProductSlug } from '@/lib/db';
import {
  SECURITY_PRODUCT_SLUG,
  SECURITY_TOTAL_CUPOS,
} from '@/data/knowledgeBase';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug')?.trim() || SECURITY_PRODUCT_SLUG;
  const totalCupos = SECURITY_TOTAL_CUPOS;

  try {
    const usados = await countActiveOrdersByProductSlug(slug);
    const disponibles = Math.max(0, totalCupos - usados);

    return NextResponse.json({
      slug,
      totalCupos,
      usados,
      disponibles,
    });
  } catch (error) {
    console.warn('[api/cupos GET] Fallback seguro:', error);
    return NextResponse.json({
      slug,
      totalCupos,
      usados: 0,
      disponibles: totalCupos,
    });
  }
}
