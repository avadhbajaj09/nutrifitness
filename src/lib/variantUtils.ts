import type { ProductItem, ProductVariant, SupportedLocale } from './types';
import { getLocalized } from './types';

const GENERIC_FORMATS = new Set([
  '',
  '1 unité',
  '1 unite',
  'standard',
  'format standard',
  'unique',
]);

export function normalizeTextKey(val: unknown): string {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Extracts a meaningful weight/format label from variant `format` or flavor string.
 * Returns `''` if the variant uses only a generic placeholder (`1 unité`, `Standard`).
 */
export function resolveVariantFormat(v: Pick<ProductVariant, 'format' | 'flavorName'>): string {
  const rawFormat = String(v.format || '').trim();
  if (rawFormat && !GENERIC_FORMATS.has(rawFormat.toLowerCase())) {
    return rawFormat;
  }

  const rawFlavor = String(v.flavorName?.fr || v.flavorName?.en || '').trim();
  const parenMatch = rawFlavor.match(/\((\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l|caps|gélules|tablets|tabs))\)/i);
  if (parenMatch) {
    return parenMatch[1].replace(/\s+/g, ' ').toUpperCase();
  }

  const bareWeightMatch = rawFlavor.match(/^(\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l))$/i);
  if (bareWeightMatch) {
    return bareWeightMatch[1].replace(/\s+/g, ' ').trim();
  }

  return '';
}

/**
 * Removes redundant weight suffix such as `(3KG)` or `(4KG)` from flavor display labels
 * when a dedicated weight/format box is shown separately.
 */
export function stripWeightFromFlavorLabel(label: string): string {
  const cleaned = String(label || '')
    .replace(/\s*\(\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l)\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || String(label || '').trim();
}

export interface WeightFormatGroup {
  key: string;
  label: string;
  minPriceChf: number;
  maxPriceChf: number;
  variants: ProductVariant[];
}

/**
 * Groups product variants by distinct weight/format (`3 KG`, `4 KG`, `1 kg`, `2.3 kg`, etc.).
 * Returns groups ONLY when the product actually has 2+ distinct weight/format options.
 */
export function getWeightFormatGroups(variants: ProductVariant[] = []): WeightFormatGroup[] {
  if (!Array.isArray(variants) || variants.length < 2) return [];

  const groupsMap = new Map<string, WeightFormatGroup>();

  for (const v of variants) {
    const label = resolveVariantFormat(v);
    if (!label) return []; // Mixed/unlabelled variants stay in standard single selector
    const key = normalizeTextKey(label);
    const existing = groupsMap.get(key);
    const price = Number(v.priceChf) || 0;

    if (existing) {
      existing.variants.push(v);
      if (price > 0) {
        existing.minPriceChf = existing.minPriceChf > 0 ? Math.min(existing.minPriceChf, price) : price;
        existing.maxPriceChf = Math.max(existing.maxPriceChf, price);
      }
    } else {
      groupsMap.set(key, {
        key,
        label,
        minPriceChf: price,
        maxPriceChf: price,
        variants: [v],
      });
    }
  }

  const groups = Array.from(groupsMap.values());
  return groups.length >= 2 ? groups : [];
}

/**
 * Finds the exact variant matching `variantId`, `sku`, or `(flavor + format)` pair.
 */
export function findExactVariant(
  product: Pick<ProductItem, 'variants'>,
  criteria: {
    variantId?: string | null;
    sku?: string | null;
    flavor?: string | null;
    format?: string | null;
    locale?: SupportedLocale;
  }
): ProductVariant | undefined {
  const variants = product.variants || [];
  if (variants.length === 0) return undefined;

  if (criteria.variantId) {
    const byId = variants.find((v) => v.id === criteria.variantId);
    if (byId) return byId;
  }

  if (criteria.sku) {
    const skuLower = criteria.sku.toLowerCase().trim();
    const bySku = variants.find((v) => (v.sku || '').toLowerCase().trim() === skuLower);
    if (bySku) return bySku;
  }

  const targetFlavor = normalizeTextKey(criteria.flavor);
  const targetFormat = normalizeTextKey(criteria.format);
  const locale = criteria.locale || 'fr';

  const matchesFlavor = (v: ProductVariant) => {
    if (!targetFlavor || !v.flavorName) return false;
    const candidates = [
      v.flavorName[locale],
      v.flavorName.fr,
      v.flavorName.en,
      stripWeightFromFlavorLabel(v.flavorName[locale] || v.flavorName.fr || ''),
    ].map(normalizeTextKey);
    return candidates.includes(targetFlavor);
  };

  if (targetFlavor && targetFormat) {
    const byBoth = variants.find(
      (v) => matchesFlavor(v) && normalizeTextKey(resolveVariantFormat(v)) === targetFormat
    );
    if (byBoth) return byBoth;
  }

  if (targetFlavor) {
    const byFlavor = variants.find(matchesFlavor);
    if (byFlavor) return byFlavor;
  }

  if (targetFormat) {
    const byFormat = variants.find(
      (v) => normalizeTextKey(resolveVariantFormat(v)) === targetFormat
    );
    if (byFormat) return byFormat;
  }

  return undefined;
}

/**
 * Computes minimum variant price on a product when variants have varying prices.
 */
export function getMinVariantPriceChf(product: ProductItem): number {
  const variantPrices = (product.variants || [])
    .map((v) => Number(v.priceChf))
    .filter((p) => Number.isFinite(p) && p > 0);
  if (variantPrices.length === 0) return product.priceChf;
  return Math.min(...variantPrices);
}

export function hasVaryingVariantPrices(product: ProductItem): boolean {
  const prices = new Set(
    (product.variants || [])
      .map((v) => Number(v.priceChf))
      .filter((p) => Number.isFinite(p) && p > 0)
  );
  return prices.size > 1;
}

export function getDisplayFlavorForProduct(
  variant: ProductVariant,
  locale: SupportedLocale,
  hasWeightGroups: boolean
): string {
  const raw = getLocalized(variant.flavorName, locale) || variant.flavorName?.fr || 'Standard';
  return hasWeightGroups ? stripWeightFromFlavorLabel(raw) : raw;
}
