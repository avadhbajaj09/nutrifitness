import { PRODUCTS } from '@/lib/catalog';
import { getAdminSupabase } from '@/lib/supabase';
import { getHiddenProductSlugs } from '@/lib/hiddenProducts';
import { isProductDeliverableToCountry } from '@/lib/delivery/defaults';
import type { ProductItem } from '@/lib/types';

export type CoachProductAlias =
  | 'whey'
  | 'creatine'
  | 'amino'
  | 'mag'
  | 'omega'
  | 'hydra'
  | 'plant'
  | 'ignite';

export interface CoachLiveVariant {
  id: string;
  sku: string;
  flavor: string;
  format: string;
  priceChf: number;
  priceEur: number;
  stockGeneva: number;
  stockPortugal: number;
  inStockForCountry: boolean;
  image: string;
}

export interface CoachLiveProduct {
  alias: CoachProductAlias;
  cartable: boolean;
  slug: string | null;
  url: string | null;
  packImages: string[];
  label: string;
  storeProduct: ProductItem | null;
  priceChf: number | null;
  shippingOrigin: 'switzerland' | 'portugal' | 'common';
  locationType: 'COMMON' | 'GENEVA_ONLY' | 'PORTUGAL_ONLY';
  isDeliverable: boolean;
  totalStockGeneva: number;
  totalStockPortugal: number;
  variants: CoachLiveVariant[];
  noteVerified: boolean;
}

interface AliasMappingSpec {
  alias: CoachProductAlias;
  slug: string | null;
  label: string;
  packImages: string[];
  requiresVerifiedListing?: boolean;
}

const COACH_PRODUCT_SPECS: AliasMappingSpec[] = [
  {
    alias: 'whey',
    slug: 'iso-bulk-whey-biologique',
    label: 'WHEY',
    packImages: ['/coach/assets/products/iso-bulk.png'],
  },
  {
    alias: 'creatine',
    slug: 'marvelous-line-creatine-monohydrate-pure',
    label: 'CREATINE',
    packImages: ['/coach/assets/products/creatine-marvelous.png'],
  },
  {
    alias: 'amino',
    slug: 'amino-fuel-300g',
    label: 'AMINO',
    packImages: ['/coach/assets/products/amino-mango.png', '/coach/assets/products/amino-raspberry.png'],
  },
  {
    alias: 'mag',
    slug: 'magnesium-bisglycinate-90-caps',
    label: 'MAG',
    packImages: ['/coach/assets/products/magnesium-marvelous.png'],
  },
  {
    alias: 'omega',
    slug: 'omega-3-120-softgels',
    label: 'OMEGA',
    packImages: ['/coach/assets/products/omega-marvelous.png'],
  },
  {
    alias: 'hydra',
    slug: 'marvelous-hydralytes-electrolytes-eau-de-coco',
    label: 'HYDRALYTES',
    packImages: ['/coach/assets/products/hydralytes-lemon.jpg', '/coach/assets/products/hydralytes-coco.jpg'],
  },
  {
    alias: 'plant',
    slug: null, // Hold cartable link until verified plant protein product/ingredients are confirmed
    label: 'PLANT',
    packImages: [],
    requiresVerifiedListing: true,
  },
  {
    alias: 'ignite',
    slug: 'ignite-210g-poudre',
    label: 'IGNITE',
    packImages: ['/coach/assets/products/ignite.png'],
    requiresVerifiedListing: true,
  },
];

export async function getCoachLiveCatalogue(countryCode = 'CH'): Promise<Record<CoachProductAlias, CoachLiveProduct>> {
  const dest = (countryCode || 'CH').toUpperCase().trim();
  const isSwissDest = dest === 'CH' || dest === 'LI';
  const hiddenSlugs = await getHiddenProductSlugs();

  const targetSlugs = COACH_PRODUCT_SPECS.map((s) => s.slug).filter((s): s is string => Boolean(s));
  let dbBySlug = new Map<string, any>();

  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from('products')
      .select(`
        id, woo_id, sku, slug, name, brand, base_price, compare_at_price,
        images, gtin13, stock_geneva, stock_portugal, main_location, status, deleted_at,
        ingredients, allergens, short_description,
        product_variants (
          id, sku, attribute_value, format, price, compare_at_price,
          image_url, stock_geneva, stock_portugal, gtin13
        )
      `)
      .in('slug', targetSlugs)
      .is('deleted_at', null)
      .eq('status', 'published');

    if (!error && Array.isArray(data)) {
      dbBySlug = new Map(data.map((row: any) => [String(row.slug || '').toLowerCase().trim(), row]));
    }
  } catch (err) {
    console.warn('[getCoachLiveCatalogue] DB fetch warning:', err);
  }

  const out = {} as Record<CoachProductAlias, CoachLiveProduct>;

  for (const spec of COACH_PRODUCT_SPECS) {
    if (!spec.slug) {
      out[spec.alias] = {
        alias: spec.alias,
        cartable: false,
        slug: null,
        url: 'https://nutrifitness.ch/boutique/?q=vegan',
        packImages: spec.packImages,
        label: spec.label,
        storeProduct: null,
        priceChf: null,
        shippingOrigin: 'switzerland',
        locationType: 'GENEVA_ONLY',
        isDeliverable: false,
        totalStockGeneva: 0,
        totalStockPortugal: 0,
        variants: [],
        noteVerified: false,
      };
      continue;
    }

    const slugKey = spec.slug.toLowerCase().trim();
    const dbRow = dbBySlug.get(slugKey);
    const staticItem = PRODUCTS.find((p) => (p.slug?.fr || '').toLowerCase().trim() === slugKey);

    const isHidden =
      hiddenSlugs.has(slugKey) ||
      (dbRow?.id && hiddenSlugs.has(String(dbRow.id).toLowerCase())) ||
      (staticItem?.id && hiddenSlugs.has(staticItem.id.toLowerCase()));

    if (isHidden || !dbRow) {
      out[spec.alias] = {
        alias: spec.alias,
        cartable: false,
        slug: spec.slug,
        url: null,
        packImages: spec.packImages,
        label: spec.label,
        storeProduct: null,
        priceChf: null,
        shippingOrigin: 'switzerland',
        locationType: 'GENEVA_ONLY',
        isDeliverable: false,
        totalStockGeneva: 0,
        totalStockPortugal: 0,
        variants: [],
        noteVerified: false,
      };
      continue;
    }

    const mainLoc = String(dbRow.main_location || 'GENEVA').toUpperCase();
    const shippingOrigin: 'switzerland' | 'portugal' | 'common' =
      mainLoc === 'COMMON' ? 'common' : mainLoc === 'PORTUGAL' ? 'portugal' : 'switzerland';
    const locationType: 'COMMON' | 'GENEVA_ONLY' | 'PORTUGAL_ONLY' =
      mainLoc === 'COMMON' ? 'COMMON' : mainLoc === 'PORTUGAL' ? 'PORTUGAL_ONLY' : 'GENEVA_ONLY';

    const basePrice = Number(dbRow.base_price) > 0 ? Number(dbRow.base_price) : (staticItem?.priceChf ?? 0);
    const rawVariants: any[] = Array.isArray(dbRow.product_variants) ? dbRow.product_variants : [];

    const mappedVariants: CoachLiveVariant[] =
      rawVariants.length > 0
        ? rawVariants.map((v: any) => {
            const flavor = String(v.attribute_value || 'Standard').trim();
            const gen = Math.max(0, Number(v.stock_geneva) || 0);
            const pt = Math.max(0, Number(v.stock_portugal) || 0);
            const vPrice = Number(v.price) > 0 ? Number(v.price) : basePrice;
            const staticVar = staticItem?.variants?.find(
              (sv) => sv.id === v.id || sv.sku === v.sku || sv.flavorName?.fr?.trim().toLowerCase() === flavor.toLowerCase()
            );
            const format =
              (typeof v.format === 'string' && v.format.trim()) ||
              staticVar?.format ||
              '1 unité';
            const inStockForCountry = isSwissDest
              ? gen > 0 || (pt > 0 && shippingOrigin !== 'switzerland')
              : pt > 0 && shippingOrigin !== 'switzerland';
            return {
              id: v.id,
              sku: v.sku || staticVar?.sku || dbRow.sku || dbRow.id,
              flavor,
              format,
              priceChf: vPrice,
              priceEur: Math.round(vPrice * 0.95 * 100) / 100,
              stockGeneva: gen,
              stockPortugal: pt,
              inStockForCountry,
              image: v.image_url || staticVar?.image || spec.packImages[0] || '/images/placeholder.webp',
            };
          })
        : [
            {
              id: dbRow.id,
              sku: dbRow.sku || dbRow.id,
              flavor: 'Standard',
              format: '1 unité',
              priceChf: basePrice,
              priceEur: Math.round(basePrice * 0.95 * 100) / 100,
              stockGeneva: Math.max(0, Number(dbRow.stock_geneva) || 0),
              stockPortugal: Math.max(0, Number(dbRow.stock_portugal) || 0),
              inStockForCountry: isSwissDest
                ? Number(dbRow.stock_geneva) > 0 || (Number(dbRow.stock_portugal) > 0 && shippingOrigin !== 'switzerland')
                : Number(dbRow.stock_portugal) > 0 && shippingOrigin !== 'switzerland',
              image: spec.packImages[0] || staticItem?.images?.[0]?.src || '/images/placeholder.webp',
            },
          ];

    const totalGen = mappedVariants.reduce((s, v) => s + v.stockGeneva, 0);
    const totalPt = mappedVariants.reduce((s, v) => s + v.stockPortugal, 0);
    const isDeliverable = isProductDeliverableToCountry(dest, locationType, shippingOrigin, totalGen, totalPt);

    const storeVariants = mappedVariants.map((mv) => ({
      id: mv.id,
      sku: mv.sku,
      flavorName: { fr: mv.flavor, de: mv.flavor, it: mv.flavor, en: mv.flavor },
      format: mv.format,
      priceChf: mv.priceChf,
      priceEur: mv.priceEur,
      priceEurEurope: mv.priceEur,
      inventoryQuantity: mv.stockGeneva + mv.stockPortugal,
      inStock: mv.stockGeneva + mv.stockPortugal > 0,
      stockGeneva: mv.stockGeneva,
      stockPortugal: mv.stockPortugal,
      image: mv.image,
    }));

    const storeProduct: ProductItem = {
      ...(staticItem || {
        id: dbRow.woo_id ? `prod-${String(dbRow.woo_id).replace(/^prod-/, '')}` : dbRow.id,
        gtin13: dbRow.gtin13 || undefined,
        slug: { fr: dbRow.slug, de: dbRow.slug, it: dbRow.slug, en: dbRow.slug },
        name: { fr: dbRow.name, de: dbRow.name, it: dbRow.name, en: dbRow.name },
        brand: dbRow.brand || 'NutriFitness',
        categorySlug: 'proteines',
        taxCategory: 'food_reduced',
        priceChf: basePrice,
        priceEur: Math.round(basePrice * 0.95 * 100) / 100,
        images: [{ src: mappedVariants[0]?.image || '/images/placeholder.webp', alt: { fr: dbRow.name, de: dbRow.name, it: dbRow.name, en: dbRow.name }, width: 800, height: 800 }],
        shortDescription: { fr: dbRow.short_description || '', de: dbRow.short_description || '', it: dbRow.short_description || '', en: dbRow.short_description || '' },
        directAnswerAeo: { fr: dbRow.short_description || '', de: dbRow.short_description || '', it: dbRow.short_description || '', en: dbRow.short_description || '' },
        longDescription: { fr: '', de: '', it: '', en: '' },
        usageInstructions: { fr: '', de: '', it: '', en: '' },
        ingredients: { fr: '', de: '', it: '', en: '' },
        allergens: { fr: '', de: '', it: '', en: '' },
        nutrition: {
          servingSize: '',
          servingsPerContainer: 0,
          energyKj: 0,
          energyKcal: 0,
          fatG: 0,
          saturatedFatG: 0,
          carbsG: 0,
          sugarsG: 0,
          proteinG: 0,
          saltG: 0,
        },
        variants: storeVariants,
      }),
      id: staticItem?.id || (dbRow.woo_id ? `prod-${String(dbRow.woo_id).replace(/^prod-/, '')}` : dbRow.id),
      priceChf: basePrice,
      shippingOrigin,
      locationType,
      mainLocation: mainLoc as 'COMMON' | 'GENEVA' | 'PORTUGAL',
      stockGeneva: totalGen,
      stockPortugal: totalPt,
      inStock: totalGen + totalPt > 0,
      variants: storeVariants,
    };

    const hasVerifiedListing =
      !spec.requiresVerifiedListing ||
      (dbRow.status === 'published' && basePrice > 0 && mappedVariants.some((v) => v.inStockForCountry));

    out[spec.alias] = {
      alias: spec.alias,
      cartable: hasVerifiedListing && isDeliverable && basePrice > 0 && mappedVariants.some((v) => v.inStockForCountry),
      slug: spec.slug,
      url: `https://nutrifitness.ch/produit/${spec.slug}/`,
      packImages: spec.packImages,
      label: spec.label,
      storeProduct,
      priceChf: basePrice > 0 ? basePrice : null,
      shippingOrigin,
      locationType,
      isDeliverable,
      totalStockGeneva: totalGen,
      totalStockPortugal: totalPt,
      variants: mappedVariants,
      noteVerified: Boolean(hasVerifiedListing),
    };
  }

  return out;
}
