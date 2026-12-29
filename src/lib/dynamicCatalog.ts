import { PRODUCTS } from './catalog';
import { getAdminSupabase } from './supabase';
import { getHiddenProductSlugs } from './hiddenProducts';
import type { ProductItem, ProductVariant } from './types';

function normalizeLocalized(value: unknown, fallback = ''): { fr: string; de: string; it: string; en: string } {
  const str = typeof value === 'string' ? value : fallback;
  return { fr: str, de: str, it: str, en: str };
}

function mapImages(rawImages: unknown, productName: string) {
  if (!Array.isArray(rawImages)) return [];
  return rawImages
    .filter((img: any) => {
      const src = typeof img === 'string' ? img : img?.src;
      if (!src || typeof src !== 'string') return false;
      if (src.includes('nutrifitness.ch/wp-content')) return false;
      if (src.includes('punhmwlpaghmjndpyusf.supabase.co')) return false;
      return true;
    })
    .map((img: any) => {
      const src = typeof img === 'string' ? img : img.src;
      const altText =
        typeof img === 'string'
          ? productName
          : typeof img.alt === 'string'
          ? img.alt
          : img.alt?.fr || productName;
      return {
        src,
        alt: normalizeLocalized(altText, productName),
        width: 800,
        height: 800,
      };
    });
}

function mapVariants(dbProduct: any, effectivePriceChf: number, fallbackImage: string): ProductVariant[] {
  const cleanProdId = String(dbProduct.woo_id || dbProduct.id || 'NF').replace(/^prod-/, '');
  const rawVariants = Array.isArray(dbProduct.product_variants) ? dbProduct.product_variants : [];

  if (rawVariants.length === 0) {
    const gen = Number(dbProduct.stock_geneva) || 0;
    const pt = Number(dbProduct.stock_portugal) || 0;
    return [
      {
        id: `var-${dbProduct.id}`,
        sku: dbProduct.sku || `NF-${cleanProdId}-1`,
        gtin13: dbProduct.gtin13 || undefined,
        flavorName: normalizeLocalized('Standard'),
        format: '1 unité',
        priceChf: effectivePriceChf,
        priceEurEurope: Math.round(effectivePriceChf * 0.95 * 100) / 100,
        priceEur: Math.round(effectivePriceChf * 0.95 * 100) / 100,
        inventoryQuantity: gen + pt,
        inStock: gen + pt > 0,
        stockGeneva: gen,
        stockPortugal: pt,
        image: fallbackImage,
      },
    ];
  }

  return rawVariants.map((v: any, idx: number) => {
    const gen = Number(v.stock_geneva) || 0;
    const pt = Number(v.stock_portugal) || 0;
    const flavor = v.attribute_value || 'Standard';
    const vPrice = Number(v.price) > 0 ? Number(v.price) : effectivePriceChf;
    const format =
      (typeof v.format === 'string' && v.format.trim()) ||
      (flavor.includes('4KG') ? '4 KG' : flavor.includes('3KG') ? '3 KG' : '1 unité');

    return {
      id: v.id,
      sku: v.sku || `NF-${cleanProdId}-${idx + 1}`,
      gtin13: v.gtin13 || dbProduct.gtin13 || undefined,
      flavorName: normalizeLocalized(flavor),
      format,
      priceChf: vPrice,
      compareAtPriceChf: v.compare_at_price ? Number(v.compare_at_price) : undefined,
      priceEurEurope: Math.round(vPrice * 0.95 * 100) / 100,
      priceEur: Math.round(vPrice * 0.95 * 100) / 100,
      inventoryQuantity: gen + pt,
      inStock: gen + pt > 0,
      stockGeneva: gen,
      stockPortugal: pt,
      image: v.image_url || fallbackImage,
    };
  });
}

function resolveCategorySlugsFromDb(dbRow: any): string[] {
  const fromJoin = Array.isArray(dbRow.product_categories)
    ? dbRow.product_categories
        .map((pc: any) => pc?.categories?.slug || pc?.category?.slug)
        .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
    : [];
  if (fromJoin.length > 0) return Array.from(new Set(fromJoin));

  const nameLower = String(dbRow.name || '').toLowerCase();
  if (nameLower.includes('ignite') || nameLower.includes('burn') || nameLower.includes('carnitine')) {
    return ['perte-de-poids', 'complements-perte-de-poids-metabolisme', 'avant-sport'];
  }
  if (nameLower.includes('creatine') || nameLower.includes('créatine')) {
    return ['creatine'];
  }
  if (nameLower.includes('gainer') || nameLower.includes('mass')) {
    return ['gainers-prise-de-masse'];
  }
  if (nameLower.includes('amino') || nameLower.includes('eaa') || nameLower.includes('bcaa')) {
    return ['acides-amines-recuperation'];
  }
  return ['proteines'];
}

export function mapDbProductToProductItem(dbRow: any): ProductItem {
  const variantPrices = Array.isArray(dbRow.product_variants)
    ? dbRow.product_variants.map((v: any) => Number(v.price)).filter((pr: number) => pr > 0)
    : [];
  const basePriceNum = Number(dbRow.base_price) || 0;
  const effectivePriceChf = basePriceNum > 0 ? basePriceNum : variantPrices.length > 0 ? Math.min(...variantPrices) : 29.9;

  const images = mapImages(dbRow.images, dbRow.name || 'NutriFitness');
  const fallbackImg = images[0]?.src || '/images/placeholder.webp';
  const variants = mapVariants(dbRow, effectivePriceChf, fallbackImg);
  const categorySlugs = resolveCategorySlugsFromDb(dbRow);

  const mainLoc = String(dbRow.main_location || 'GENEVA').toUpperCase();
  const shippingOrigin = mainLoc === 'COMMON' ? 'common' : mainLoc === 'PORTUGAL' ? 'portugal' : 'switzerland';
  const locationType = mainLoc === 'COMMON' ? 'COMMON' : mainLoc === 'PORTUGAL' ? 'PORTUGAL_ONLY' : 'GENEVA_ONLY';

  const sumGen = variants.reduce((s, v) => s + (v.stockGeneva ?? 0), 0);
  const sumPt = variants.reduce((s, v) => s + (v.stockPortugal ?? 0), 0);
  const stockGeneva = variants.length > 0 ? sumGen : Number(dbRow.stock_geneva) || 0;
  const stockPortugal = variants.length > 0 ? sumPt : Number(dbRow.stock_portugal) || 0;

  return {
    id: dbRow.woo_id ? `prod-${String(dbRow.woo_id).replace(/^prod-/, '')}` : dbRow.id,
    gtin13: dbRow.gtin13 || undefined,
    slug: normalizeLocalized(dbRow.slug),
    name: normalizeLocalized(dbRow.name),
    brand: dbRow.brand || 'NutriFitness',
    categorySlug: categorySlugs[0] || 'proteines',
    categorySlugs,
    taxCategory: 'food_reduced',
    priceChf: effectivePriceChf,
    compareAtPriceChf: dbRow.compare_at_price ? Number(dbRow.compare_at_price) : undefined,
    priceEurSwiss: effectivePriceChf,
    priceEurEurope: Math.round(effectivePriceChf * 0.95 * 100) / 100,
    priceEur: Math.round(effectivePriceChf * 0.95 * 100) / 100,
    images: images.length > 0 ? images : [{ src: '/images/placeholder.webp', alt: normalizeLocalized(dbRow.name), width: 800, height: 800 }],
    shortDescription: normalizeLocalized(dbRow.short_description || ''),
    directAnswerAeo: normalizeLocalized(dbRow.short_description || ''),
    longDescription: normalizeLocalized(dbRow.description || ''),
    usageInstructions: normalizeLocalized(dbRow.usage_instructions || ''),
    ingredients: normalizeLocalized(dbRow.ingredients || ''),
    allergens: normalizeLocalized(dbRow.allergens || ''),
    nutrition: dbRow.nutrition || { servingSize: '1 dose', servingsPerContainer: 30, energyKcal: 0, energyKj: 0, proteinG: 0, carbsG: 0, sugarsG: 0, fatG: 0, saturatedFatG: 0, saltG: 0 },
    variants,
    isSwissOrigin: mainLoc !== 'PORTUGAL',
    shippingOrigin,
    locationType,
    mainLocation: mainLoc as 'COMMON' | 'GENEVA' | 'PORTUGAL',
    stockGeneva,
    stockPortugal,
    inventoryQuantity: stockGeneva + stockPortugal,
    inStock: stockGeneva + stockPortugal > 0,
    status: 'published',
  };
}

/**
 * Returns the static catalog merged with live PostgreSQL product data:
 * - Excludes draft/deleted/hidden products
 * - Syncs updated prices, variant formats/prices/stocks, and images onto static products
 * - Appends any published DB-only products (e.g. newly added items in /wp-admin)
 */
export async function getMergedCatalogProducts(): Promise<ProductItem[]> {
  const hiddenSlugs = await getHiddenProductSlugs();

  const isVisibleId = (slug?: string, id?: string, sku?: string) => {
    const s = (slug || '').toLowerCase().trim();
    const pid = (id || '').toLowerCase().trim();
    const cleanId = pid.replace(/^prod-/, '');
    const vSku = (sku || '').toLowerCase().trim();
    if (s && hiddenSlugs.has(s)) return false;
    if (pid && (hiddenSlugs.has(pid) || hiddenSlugs.has(cleanId) || hiddenSlugs.has(`prod-${cleanId}`))) return false;
    if (vSku && hiddenSlugs.has(vSku)) return false;
    return true;
  };

  let dbRows: any[] = [];
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from('products')
      .select(`
        id, woo_id, sku, slug, name, brand, base_price, compare_at_price,
        images, gtin13, stock_geneva, stock_portugal, main_location, status, deleted_at,
        nutrition, ingredients, allergens, usage_instructions, short_description, description,
        product_variants (
          id, woo_id, sku, attribute_name, attribute_value, format, price, compare_at_price,
          image_url, stock_geneva, stock_portugal, gtin13
        )
      `)
      .is('deleted_at', null)
      .eq('status', 'published');

    if (!error && Array.isArray(data)) {
      dbRows = data;
    }
  } catch (err) {
    console.warn('[getMergedCatalogProducts] DB lookup warning:', err);
  }

  // Attach category slugs directly when DB rows lack them via separate lightweight map if needed
  const dbByKey = new Map<string, any>();
  for (const row of dbRows) {
    if (row.id) dbByKey.set(String(row.id).toLowerCase().trim(), row);
    if (row.slug) dbByKey.set(String(row.slug).toLowerCase().trim(), row);
    if (row.woo_id) {
      const clean = String(row.woo_id).replace(/^prod-/, '').toLowerCase().trim();
      dbByKey.set(clean, row);
      dbByKey.set(`prod-${clean}`, row);
    }
  }

  const matchedDbIds = new Set<string>();
  const result: ProductItem[] = [];

  for (const p of PRODUCTS) {
    if (p.status === 'draft') continue;
    if (!isVisibleId(p.slug?.fr, p.id, p.variants?.[0]?.sku)) continue;

    const slugKey = (p.slug?.fr || '').toLowerCase().trim();
    const idKey = (p.id || '').toLowerCase().trim();
    const cleanId = idKey.replace(/^prod-/, '');
    const dbRow = dbByKey.get(slugKey) || dbByKey.get(idKey) || dbByKey.get(cleanId);

    if (!dbRow) {
      result.push(p);
      continue;
    }

    matchedDbIds.add(dbRow.id);
    const mappedDb = mapDbProductToProductItem(dbRow);

    // Preserve rich localized copy from static catalog while merging live DB variants/prices/stock
    const mergedVariants: ProductVariant[] =
      Array.isArray(dbRow.product_variants) && dbRow.product_variants.length > 0
        ? dbRow.product_variants.map((dv: any, idx: number) => {
            const dvFlav = dv.attribute_value || 'Standard';
            const dvFormat =
              (typeof dv.format === 'string' && dv.format.trim()) || undefined;
            const staticVar = p.variants?.find(
              (sv) =>
                (sv.id && sv.id === dv.id) ||
                (sv.sku && dv.sku && sv.sku === dv.sku) ||
                ((sv.flavorName?.fr || '').toLowerCase() === dvFlav.toLowerCase() &&
                  (!dvFormat || (sv.format || '').toLowerCase() === dvFormat.toLowerCase()))
            );
            const gen = Number(dv.stock_geneva) || 0;
            const pt = Number(dv.stock_portugal) || 0;
            const priceChf = Number(dv.price) > 0 ? Number(dv.price) : (staticVar?.priceChf || mappedDb.priceChf);
            return {
              id: dv.id,
              sku: dv.sku || staticVar?.sku || `NF-${cleanId}-${idx + 1}`,
              gtin13: dv.gtin13 || staticVar?.gtin13,
              flavorName: staticVar?.flavorName || normalizeLocalized(dvFlav),
              format: dvFormat || staticVar?.format || '1 unité',
              priceChf,
              compareAtPriceChf: dv.compare_at_price ? Number(dv.compare_at_price) : staticVar?.compareAtPriceChf,
              priceEurEurope: staticVar?.priceEurEurope ?? Math.round(priceChf * 0.95 * 100) / 100,
              priceEur: staticVar?.priceEur ?? Math.round(priceChf * 0.95 * 100) / 100,
              inventoryQuantity: gen + pt,
              inStock: gen + pt > 0,
              stockGeneva: gen,
              stockPortugal: pt,
              image: dv.image_url || staticVar?.image || p.images?.[0]?.src,
            };
          })
        : p.variants;

    result.push({
      ...p,
      name: dbRow.name ? { ...p.name, fr: dbRow.name } : p.name,
      brand: dbRow.brand || p.brand,
      priceChf: mappedDb.priceChf > 0 ? mappedDb.priceChf : p.priceChf,
      compareAtPriceChf: mappedDb.compareAtPriceChf ?? p.compareAtPriceChf,
      images: mappedDb.images.length > 0 && mappedDb.images[0].src !== '/images/placeholder.webp' ? mappedDb.images : p.images,
      shippingOrigin: mappedDb.shippingOrigin,
      locationType: mappedDb.locationType,
      mainLocation: mappedDb.mainLocation,
      stockGeneva: mappedDb.stockGeneva,
      stockPortugal: mappedDb.stockPortugal,
      variants: mergedVariants,
    });
  }

  // Append newly added published DB products not present in static catalog.ts
  for (const dbRow of dbRows) {
    if (matchedDbIds.has(dbRow.id)) continue;
    if (!isVisibleId(dbRow.slug, dbRow.id, dbRow.sku)) continue;
    result.unshift(mapDbProductToProductItem(dbRow));
  }

  return result;
}
