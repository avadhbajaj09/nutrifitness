import { NextResponse } from 'next/server';
import { getCoachLiveCatalogue } from '@/lib/coach/catalogue';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const country = (searchParams.get('country') || 'CH').toUpperCase().trim();
    const catalogue = await getCoachLiveCatalogue(country);

    return NextResponse.json(
      {
        success: true,
        country,
        fetchedAt: new Date().toISOString(),
        products: catalogue,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    console.error('[Coach Catalogue API Error]', err);
    return NextResponse.json(
      { error: err.message || 'Impossible de vérifier le catalogue en direct.' },
      { status: 500 }
    );
  }
}
