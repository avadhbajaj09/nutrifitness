import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { PRODUCTS } from '@/lib/catalog';
import { mapDbProductToProductItem } from '@/lib/dynamicCatalog';
import type { ProductItem } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

let cachedOverrides: Record<string, any> | null = null;
let cachedExtraProducts: ProductItem[] = [];
let cachedAt = 0;
const OVERRIDES_TTL_MS = 15_000;

export async function GET() {
  try {
    const now = Date.now();
    if (cachedOverrides && now - cachedAt < OVERRIDES_TTL_MS) {
      return NextResponse.json({
        success: true,
        overrides: cachedOverrides,
        extraProducts: cachedExtraProducts,
      });
    }

    const supabase = getAdminSupabase();

    const { data: dbProducts, error } = await supabase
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

    if (error) {
      console.error('[Catalog Overrides API] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const staticKeys = new Set<string>();
    for (const p of PRODUCTS) {
      if (p.id) {
        staticKeys.add(p.id.toLowerCase().trim());
        staticKeys.add(p.id.toLowerCase().trim().replace(/^prod-/, ''));
      }
      if (p.slug?.fr) staticKeys.add(p.slug.fr.toLowerCase().trim());
    }

    const overrides: Record<string, any> = {};
    const extraProducts: ProductItem[] = [];

    for (const p of dbProducts || []) {
      const variantPrices = Array.isArray(p.product_variants)
        ? p.product_variants.map((v: any) => Number(v.price)).filter((pr: number) => pr > 0)
        : [];
      const minVariantPrice = variantPrices.length > 0 ? Math.min(...variantPrices) : undefined;
      const basePriceNum = Number(p.base_price) || 0;
      const effectivePriceChf = basePriceNum > 0 ? basePriceNum : minVariantPrice;

      const rawImages = Array.isArray(p.images) ? p.images : [];
      const validImages = rawImages.filter((img: any) => {
        const src = typeof img === 'string' ? img : img?.src;
        if (!src || typeof src !== 'string') return false;
        if (src.includes('nutrifitness.ch/wp-content')) return false;
        if (src.includes('punhmwlpaghmjndpyusf.supabase.co')) return false;
        return true;
      });

      const entry: Record<string, any> = {
        id: p.id,
        wooId: p.woo_id,
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        ...(effectivePriceChf !== undefined ? { priceChf: effectivePriceChf } : {}),
        compareAtPriceChf: p.compare_at_price ? Number(p.compare_at_price) : undefined,
        ...(validImages.length > 0 ? { images: validImages } : {}),
        gtin13: p.gtin13 || '',
        stockGeneva: Number(p.stock_geneva) || 0,
        stockPortugal: Number(p.stock_portugal) || 0,
        mainLocation: p.main_location,
        shippingOrigin: p.main_location === 'COMMON' ? 'common' : p.main_location === 'PORTUGAL' ? 'portugal' : 'switzerland',
        locationType: p.main_location === 'COMMON' ? 'COMMON' : p.main_location === 'PORTUGAL' ? 'PORTUGAL_ONLY' : 'GENEVA_ONLY',
        nutrition: p.nutrition,
        shortDescription: p.short_description,
        description: p.description,
        ingredients: p.ingredients,
        allergens: p.allergens,
        usageInstructions: p.usage_instructions,
        variants: Array.isArray(p.product_variants) ? p.product_variants.map((v: any) => {
          const flv = v.attribute_value || 'Standard';
          const vFormat =
            (typeof v.format === 'string' && v.format.trim()) ||
            (flv.includes('4KG') ? '4 KG' : flv.includes('3KG') ? '3 KG' : '1 unité');
          const vPrice = Number(v.price) > 0 ? Number(v.price) : (effectivePriceChf || 0);
          return {
            id: v.id,
            sku: v.sku,
            flavor: flv,
            flavorName: { fr: flv, de: flv, it: flv, en: flv },
            format: vFormat,
            priceChf: vPrice,
            priceEurEurope: Math.round(vPrice * 0.95 * 100) / 100,
            priceEur: Math.round(vPrice * 0.95 * 100) / 100,
            compareAtPriceChf: v.compare_at_price ? Number(v.compare_at_price) : undefined,
            image: v.image_url,
            stockGeneva: Number(v.stock_geneva) || 0,
            stockPortugal: Number(v.stock_portugal) || 0,
            inventoryQuantity: (Number(v.stock_geneva) || 0) + (Number(v.stock_portugal) || 0),
            inStock: ((Number(v.stock_geneva) || 0) + (Number(v.stock_portugal) || 0)) > 0,
            gtin13: v.gtin13 || ''
          };
        }) : []
      };

      if (p.id) overrides[p.id] = entry;
      if (p.slug) overrides[p.slug.toLowerCase().trim()] = entry;
      if (p.sku) overrides[p.sku.toLowerCase().trim()] = entry;
      if (p.woo_id) {
        const wid = String(p.woo_id).trim();
        overrides[wid] = entry;
        const cleanWid = wid.replace(/^prod-/, '');
        overrides[cleanWid] = entry;
        overrides[`prod-${cleanWid}`] = entry;
      }

      const idNorm = String(p.id || '').toLowerCase().trim();
      const slugNorm = String(p.slug || '').toLowerCase().trim();
      const wooClean = String(p.woo_id || '').toLowerCase().trim().replace(/^prod-/, '');
      if (!staticKeys.has(idNorm) && !staticKeys.has(slugNorm) && (!wooClean || !staticKeys.has(wooClean))) {
        extraProducts.push(mapDbProductToProductItem(p));
      }
    }

    cachedOverrides = overrides;
    cachedExtraProducts = extraProducts;
    cachedAt = Date.now();

    return NextResponse.json({
      success: true,
      overrides,
      extraProducts,
    });
  } catch (err: any) {
    console.error('[Catalog Overrides API] Unexpected error:', err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
