import { getAdminSupabase } from './supabase';
import { DEFAULT_HERO_BANNERS, type HeroBanner } from './banners-shared';

export { DEFAULT_HERO_BANNERS, type HeroBanner };

function mapRowToBanner(row: any): HeroBanner {
  return {
    id: String(row.id),
    productName: row.product_name || '',
    brand: row.brand || 'Marvelous Nutrition',
    tag: row.tag || '',
    badge: row.badge || '100% Stock Suisse',
    wideImage: row.wide_image || '',
    mobileImage: row.mobile_image || row.wide_image || '',
    link: row.link || '/',
    ctaText: row.cta_text || 'Commander',
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function getActiveHeroBanners(): Promise<HeroBanner[]> {
  try {
    const client = getAdminSupabase();
    const { data, error } = await client
      .from('hero_banners')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return DEFAULT_HERO_BANNERS;
    }

    return data.map(mapRowToBanner);
  } catch (err) {
    console.warn('[Banners] Fallback to default slides due to error:', err);
    return DEFAULT_HERO_BANNERS;
  }
}

export async function getAllHeroBanners(): Promise<HeroBanner[]> {
  try {
    const client = getAdminSupabase();
    const { data, error } = await client
      .from('hero_banners')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return DEFAULT_HERO_BANNERS;
    }

    return data.map(mapRowToBanner);
  } catch (err) {
    console.warn('[Banners] Fallback to default slides due to error:', err);
    return DEFAULT_HERO_BANNERS;
  }
}
