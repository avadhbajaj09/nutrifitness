import { getAdminSupabase } from './supabase';
import {
  DEFAULT_BLACK_FRIDAY_CONFIG,
  isBlackFridayActive,
  calculateBlackFridayDiscount,
  type BlackFridayTier,
  type BlackFridayConfig,
  type BlackFridayCalculation,
} from './black-friday-shared';

export {
  DEFAULT_BLACK_FRIDAY_CONFIG,
  isBlackFridayActive,
  calculateBlackFridayDiscount,
  type BlackFridayTier,
  type BlackFridayConfig,
  type BlackFridayCalculation,
};

let cachedConfig: BlackFridayConfig | null = null;
let cachedConfigTimestamp = 0;
const CACHE_TTL_MS = 10_000;

export async function getBlackFridayConfig(): Promise<BlackFridayConfig> {
  const now = Date.now();
  if (cachedConfig && now - cachedConfigTimestamp < CACHE_TTL_MS) {
    return cachedConfig;
  }

  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase
      .from('black_friday_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_BLACK_FRIDAY_CONFIG;
    }

    const config: BlackFridayConfig = {
      enabled: Boolean(data.enabled),
      startDate: data.start_date || DEFAULT_BLACK_FRIDAY_CONFIG.startDate,
      endDate: data.end_date || DEFAULT_BLACK_FRIDAY_CONFIG.endDate,
      tiers: Array.isArray(data.tiers) && data.tiers.length > 0 ? data.tiers : DEFAULT_BLACK_FRIDAY_CONFIG.tiers,
      bannerText: data.banner_text || DEFAULT_BLACK_FRIDAY_CONFIG.bannerText,
    };

    cachedConfig = config;
    cachedConfigTimestamp = now;
    return config;
  } catch (err) {
    console.warn('[BlackFriday] Error loading config from database, using defaults:', err);
    return DEFAULT_BLACK_FRIDAY_CONFIG;
  }
}

export async function saveBlackFridayConfig(newConfig: Partial<BlackFridayConfig>): Promise<BlackFridayConfig> {
  const current = await getBlackFridayConfig();
  const merged: BlackFridayConfig = {
    enabled: typeof newConfig.enabled === 'boolean' ? newConfig.enabled : current.enabled,
    startDate: newConfig.startDate || current.startDate,
    endDate: newConfig.endDate || current.endDate,
    tiers: Array.isArray(newConfig.tiers) && newConfig.tiers.length > 0 ? newConfig.tiers : current.tiers,
    bannerText: newConfig.bannerText || current.bannerText,
  };

  const supabase = getAdminSupabase();
  const { error } = await supabase
    .from('black_friday_settings')
    .upsert({
      id: 'default',
      enabled: merged.enabled,
      start_date: merged.startDate,
      end_date: merged.endDate,
      tiers: merged.tiers,
      banner_text: merged.bannerText,
      updated_at: new Date().toISOString(),
    });

  if (error) {
    throw new Error(`Failed to save Black Friday configuration: ${error.message}`);
  }

  cachedConfig = merged;
  cachedConfigTimestamp = Date.now();
  return merged;
}
