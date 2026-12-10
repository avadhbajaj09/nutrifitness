export interface BlackFridayTier {
  threshold: number;      // Cart product subtotal threshold in CHF (e.g. 50, 110, 200)
  discountPercent: number; // Discount percentage (e.g. 10, 15, 25)
}

export interface BlackFridayConfig {
  enabled: boolean;
  startDate: string; // ISO 8601 string in Europe/Zurich
  endDate: string;   // ISO 8601 string in Europe/Zurich
  tiers: BlackFridayTier[];
  bannerText: string;
}

export interface BlackFridayCalculation {
  isActive: boolean;
  eligible: boolean;
  tier: BlackFridayTier | null;
  discountPercent: number;
  discountAmount: number;
  originalSubtotal: number;
  finalSubtotal: number;
  savings: number;
  nextTier: {
    threshold: number;
    discountPercent: number;
    remaining: number;
  } | null;
  progressPercent: number; // 0 to 100
  message: string;
}

export const DEFAULT_BLACK_FRIDAY_CONFIG: BlackFridayConfig = {
  enabled: false,
  startDate: '2026-11-20T00:00:00+01:00',
  endDate: '2026-11-29T23:59:59+01:00',
  tiers: [
    { threshold: 50, discountPercent: 10 },
    { threshold: 110, discountPercent: 15 },
    { threshold: 200, discountPercent: 25 },
  ],
  bannerText: 'BLACK FRIDAY — JUSQU’À −25%',
};

/**
 * Checks if the Black Friday promotion is currently active based on enabled flag
 * and the Europe/Zurich campaign dates.
 */
export function isBlackFridayActive(config?: BlackFridayConfig | null, now?: Date): boolean {
  const cfg = config || DEFAULT_BLACK_FRIDAY_CONFIG;
  if (!cfg.enabled) return false;

  const current = now || new Date();

  if (cfg.startDate) {
    const start = new Date(cfg.startDate);
    if (!isNaN(start.getTime()) && current < start) {
      return false;
    }
  }

  if (cfg.endDate) {
    const end = new Date(cfg.endDate);
    if (!isNaN(end.getTime()) && current > end) {
      return false;
    }
  }

  return true;
}

/**
 * Calculates the highest eligible automatic discount for a given product subtotal.
 */
export function calculateBlackFridayDiscount(
  subtotal: number,
  config?: BlackFridayConfig | null,
  now?: Date
): BlackFridayCalculation {
  const cfg = config || DEFAULT_BLACK_FRIDAY_CONFIG;
  const active = isBlackFridayActive(cfg, now);

  const cleanSubtotal = Number.isFinite(subtotal) ? Math.max(0, Math.round(subtotal * 100) / 100) : 0;

  const sortedTiers = [...(cfg.tiers || DEFAULT_BLACK_FRIDAY_CONFIG.tiers)].sort(
    (a, b) => a.threshold - b.threshold
  );

  if (!active || sortedTiers.length === 0) {
    return {
      isActive: active,
      eligible: false,
      tier: null,
      discountPercent: 0,
      discountAmount: 0,
      originalSubtotal: cleanSubtotal,
      finalSubtotal: cleanSubtotal,
      savings: 0,
      nextTier: null,
      progressPercent: 0,
      message: '',
    };
  }

  let eligibleTier: BlackFridayTier | null = null;
  for (const t of sortedTiers) {
    if (cleanSubtotal >= t.threshold - 0.001) {
      eligibleTier = t;
    }
  }

  let nextTier: { threshold: number; discountPercent: number; remaining: number } | null = null;
  for (const t of sortedTiers) {
    if (cleanSubtotal < t.threshold - 0.001) {
      const remaining = Math.round((t.threshold - cleanSubtotal) * 100) / 100;
      nextTier = {
        threshold: t.threshold,
        discountPercent: t.discountPercent,
        remaining: Math.max(0.01, remaining),
      };
      break;
    }
  }

  const discountPercent = eligibleTier ? eligibleTier.discountPercent : 0;
  const discountAmount = Math.round(((cleanSubtotal * discountPercent) / 100) * 100) / 100;
  const finalSubtotal = Math.round((cleanSubtotal - discountAmount) * 100) / 100;

  const maxThreshold = sortedTiers[sortedTiers.length - 1].threshold;
  const progressPercent = Math.min(100, Math.max(0, Math.round((cleanSubtotal / maxThreshold) * 100)));

  let message = '';
  if (nextTier) {
    message = `Plus que CHF ${nextTier.remaining.toFixed(2)} pour profiter de ${nextTier.discountPercent}% de réduction !`;
  } else if (eligibleTier) {
    message = `Félicitations ! Vous profitez de la remise maximale de ${eligibleTier.discountPercent}% !`;
  }

  return {
    isActive: true,
    eligible: discountPercent > 0,
    tier: eligibleTier,
    discountPercent,
    discountAmount,
    originalSubtotal: cleanSubtotal,
    finalSubtotal,
    savings: discountAmount,
    nextTier,
    progressPercent,
    message,
  };
}
