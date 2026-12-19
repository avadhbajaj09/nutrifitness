import { getAdminSupabase } from './supabase';
import { PRODUCTS } from './catalog';

/**
 * Verified fallback order of top-selling product IDs based on production order history.
 * Used only if live order aggregation is unavailable (e.g., offline build without DB).
 */
export const FALLBACK_TOP_SELLER_IDS: string[] = [
  'prod-25678',
  'prod-14341',
  'prod-mv-5756',
  'prod-21965',
  'prod-18593',
  'prod-ds-212',
  'prod-9378',
  'prod-12867',
  'prod-mv-6670',
  'prod-11269',
  'prod-15512',
  'prod-24641',
];

const EXCLUDED_ORDER_STATUSES = new Set([
  'abandoned',
  'payment_failed',
  'cancelled',
  'pending',
]);

function normalizeNameKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Aggregates real completed order quantities from PostgreSQL (`public.orders`)
 * and resolves them to canonical `PRODUCTS` IDs sorted from most sold to least sold.
 */
export async function getTopSellingProductIds(limit = 16): Promise<string[]> {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from('orders')
      .select('items, status')
      .limit(2000);

    if (error || !Array.isArray(data) || data.length === 0) {
      return FALLBACK_TOP_SELLER_IDS.slice(0, limit);
    }

    const catalogById = new Map<string, string>();
    const catalogByNamePrefix = new Map<string, string>();
    for (const product of PRODUCTS) {
      const id = product.id.toLowerCase().trim();
      catalogById.set(id, product.id);
      const normName = normalizeNameKey(product.name.fr || '');
      if (normName) {
        catalogByNamePrefix.set(normName, product.id);
      }
    }

    const salesByProductId = new Map<string, number>();

    for (const order of data) {
      const status = String((order as { status?: string }).status || '').toLowerCase().trim();
      if (EXCLUDED_ORDER_STATUSES.has(status)) continue;

      const items = (order as { items?: unknown }).items;
      if (!Array.isArray(items)) continue;

      for (const rawItem of items) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const item = rawItem as Record<string, unknown>;
        const rawPid = String(item.productId || item.product_id || item.id || '').toLowerCase().trim();
        const rawName = normalizeNameKey(String(item.name || item.productName || item.title || ''));
        const qty = Math.max(1, Number(item.quantity) || 1);

        let canonicalId = catalogById.get(rawPid);
        if (!canonicalId && rawName) {
          canonicalId = catalogByNamePrefix.get(rawName);
        }
        if (!canonicalId && rawPid) {
          canonicalId = rawPid;
        }
        if (!canonicalId) continue;

        salesByProductId.set(canonicalId, (salesByProductId.get(canonicalId) || 0) + qty);
      }
    }

    const ranked = Array.from(salesByProductId.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id);

    const merged = [...ranked];
    for (const fallbackId of FALLBACK_TOP_SELLER_IDS) {
      if (!merged.includes(fallbackId)) {
        merged.push(fallbackId);
      }
    }

    return merged.slice(0, limit);
  } catch (err) {
    console.warn('[getTopSellingProductIds] Falling back to static top sellers:', err);
    return FALLBACK_TOP_SELLER_IDS.slice(0, limit);
  }
}
