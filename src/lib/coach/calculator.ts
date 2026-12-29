import { COACH_FOODS, type CoachLocale, type CoachFoodRecord } from './foods';
import { trCoach } from './i18n';

export type CoachGoal = 'muscle' | 'weight' | 'well';
export type CoachDiet = 'classic' | 'veg' | 'plant';
export type CoachSupplementPref = 'none' | 'more';
export type CoachSex = 'm' | 'f' | 'u';

export interface MacroTotals {
  p: number;
  c: number;
  f: number;
  k: number;
}

export interface MealRow {
  key: string;
  name: string;
  prep: string;
  grams: number;
  p: number;
  c: number;
  f: number;
  k: number;
}

export interface PlannedMeal {
  name: string;
  rows: MealRow[];
  total: MacroTotals;
}

export interface PlannedDay {
  name: string;
  meals: PlannedMeal[];
  total: MacroTotals;
}

export interface ShoppingItem {
  key: string;
  name: string;
  prep: string;
  grams: number;
}

export interface CalorieEstimateResult {
  maintain: string | null;
  target: string | null;
  targetKcal: number | null;
  unavailable: boolean;
  message: string;
}

const DAY_KEYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const;
const MEAL_NAMES_FR = ['Petit-déjeuner', 'Déjeuner', 'Collation', 'Dîner'] as const;

const MEAL_PROTEIN: Record<CoachDiet, string[]> = {
  classic: ['chicken', 'salmon', 'egg', 'turkey', 'tuna', 'beef', 'cod'],
  veg: ['tofu', 'egg', 'lentils', 'chickpeas', 'tempeh', 'beans', 'tofu'],
  plant: ['tofu', 'lentils', 'chickpeas', 'tempeh', 'beans', 'edamame', 'tofu'],
};

const MEAL_CARB = ['brownrice', 'potato', 'quinoa', 'pasta', 'bulgur', 'rice', 'sweetpotato'];
const MEAL_VEG = ['broccoli', 'carrot', 'spinach', 'zucchini', 'greenbeans', 'pepper', 'lettuce'];
const MEAL_FRUIT = ['banana', 'apple', 'pear', 'raspberry', 'orange', 'kiwi', 'blueberry'];

export function formatMacroNum(val: number, locale: CoachLocale): string {
  const locMap: Record<CoachLocale, string> = {
    fr: 'fr-CH',
    de: 'de-CH',
    it: 'it-CH',
    en: 'en-GB',
  };
  return Math.round(val).toLocaleString(locMap[locale] || 'fr-CH');
}

export function macroOf(key: string, grams: number, locale: CoachLocale): MacroTotals {
  const food: CoachFoodRecord | undefined = COACH_FOODS[locale]?.[key] || COACH_FOODS.fr[key];
  if (!food) return { p: 0, c: 0, f: 0, k: 0 };
  return {
    p: (food.p * grams) / 100,
    c: (food.c * grams) / 100,
    f: (food.f * grams) / 100,
    k: (food.k * grams) / 100,
  };
}

export function sumMacros(items: Array<[string, number]>, locale: CoachLocale): MacroTotals {
  return items.reduce(
    (acc, [key, g]) => {
      const n = macroOf(key, g, locale);
      acc.p += n.p;
      acc.c += n.c;
      acc.f += n.f;
      acc.k += n.k;
      return acc;
    },
    { p: 0, c: 0, f: 0, k: 0 }
  );
}

function makeBaseDay(i: number, goal: CoachGoal, diet: CoachDiet): Array<[string, Array<[string, number]>]> {
  const muscle = goal === 'muscle';
  const plant = diet === 'plant';
  const vegetarian = diet !== 'classic';
  const y = plant ? 'soy' : 'yogurt';
  const proteins = MEAL_PROTEIN[diet];
  const cereal = i % 2 === 0 ? 'ricecream' : 'oats';

  const protWeight = (k: string) => (k === 'egg' ? 150 : vegetarian ? 220 : 160);
  const carbWeight = (k: string) =>
    k === 'potato' || k === 'sweetpotato' ? (muscle ? 360 : 300) : muscle ? 270 : 230;

  const p1 = proteins[i];
  const p2 = proteins[(i + 3) % 7];
  const c1 = MEAL_CARB[i];
  const c2 = MEAL_CARB[(i + 3) % 7];
  const v1 = MEAL_VEG[i];
  const v2 = MEAL_VEG[(i + 3) % 7];

  const breakfast: Array<[string, number]> = [
    [cereal, muscle ? 90 : 75],
    [y, plant ? 250 : 230],
    [MEAL_FRUIT[i], 150],
    ['almond', 25],
  ];
  if (plant) breakfast.push(['soymilk', 200]);

  const lunch: Array<[string, number]> = [
    [p1, protWeight(p1)],
    [c1, carbWeight(c1)],
    [v1, 180],
    ['oil', 15],
  ];

  const snack: Array<[string, number]> = [
    [y, plant ? 220 : 180],
    ['bread', muscle ? 100 : 80],
    [MEAL_FRUIT[(i + 2) % 7], 150],
    ['almond', 20],
  ];
  if (plant) snack.push(['soymilk', 200]);

  const dinner: Array<[string, number]> = [
    [p2, protWeight(p2)],
    [c2, carbWeight(c2)],
    [v2, 180],
    ['oil', 15],
  ];

  return [
    [MEAL_NAMES_FR[0], breakfast],
    [MEAL_NAMES_FR[1], lunch],
    [MEAL_NAMES_FR[2], snack],
    [MEAL_NAMES_FR[3], dinner],
  ];
}

export function buildWeeklyPlan(
  goal: CoachGoal,
  diet: CoachDiet,
  calorieTarget: number | null,
  locale: CoachLocale
): { days: PlannedDay[]; shopping: ShoppingItem[] } {
  const shoppingAcc: Record<string, number> = {};
  const foodsDict = COACH_FOODS[locale] || COACH_FOODS.fr;

  const days: PlannedDay[] = DAY_KEYS_FR.map((dayFr, i) => {
    const rawMeals = makeBaseDay(i, goal, diet);
    const baseKcal = sumMacros(rawMeals.flatMap((m) => m[1]), locale).k;
    const factor = calorieTarget ? Math.max(0.75, Math.min(1.55, calorieTarget / baseKcal)) : 1;

    const scaledMeals: Array<[string, Array<[string, number]>]> = rawMeals.map(([mealFr, items]) => [
      trCoach(mealFr, locale),
      items.map(([key, grams]) => [key, Math.max(5, Math.round((grams * factor) / 5) * 5)]),
    ]);

    const dayTotal = sumMacros(scaledMeals.flatMap((m) => m[1]), locale);

    const meals: PlannedMeal[] = scaledMeals.map(([mealName, items]) => {
      const mealTotal = sumMacros(items, locale);
      const rows: MealRow[] = items.map(([key, g]) => {
        shoppingAcc[key] = (shoppingAcc[key] || 0) + g;
        const f = foodsDict[key] || COACH_FOODS.fr[key];
        const m = macroOf(key, g, locale);
        return {
          key,
          name: f.name,
          prep: f.prep,
          grams: g,
          ...m,
        };
      });
      return { name: mealName, rows, total: mealTotal };
    });

    return {
      name: trCoach(dayFr, locale),
      meals,
      total: dayTotal,
    };
  });

  const shopping: ShoppingItem[] = Object.entries(shoppingAcc).map(([key, grams]) => {
    const f = foodsDict[key] || COACH_FOODS.fr[key];
    return {
      key,
      name: f.name,
      prep: f.prep,
      grams,
    };
  });

  return { days, shopping };
}

/**
 * Preserves exact Mifflin-St Jeor (1990) adult guardrail estimator from NutriFit Coach source.
 */
export function estimateCalories(
  age: number,
  height: number,
  weight: number,
  sex: CoachSex,
  activity: number,
  goal: CoachGoal,
  locale: CoachLocale
): CalorieEstimateResult {
  if (!Number.isFinite(age) || !Number.isFinite(height) || !Number.isFinite(weight) || !Number.isFinite(activity)) {
    return {
      maintain: null,
      target: null,
      targetKcal: null,
      unavailable: true,
      message: trCoach(
        'Une estimation par formule peut être inadaptée à ta situation. Demande un avis professionnel pour choisir un objectif calorique.',
        locale
      ),
    };
  }

  if (age < 19 || age > 78) {
    return {
      maintain: null,
      target: null,
      targetKcal: null,
      unavailable: true,
      message: trCoach(
        'Une estimation par formule peut être inadaptée à ta situation. Demande un avis professionnel pour choisir un objectif calorique.',
        locale
      ),
    };
  }

  const bmi = weight / (height / 100) ** 2;
  const base = 10 * weight + 6.25 * height - 5 * age;
  const restLow = base + (sex === 'm' ? 5 : -161);
  const restHigh = base + (sex === 'f' ? -161 : 5);
  const restMid = (restLow + restHigh) / 2;
  const m = restMid * activity;

  const round50 = (x: number) => Math.round(x / 50) * 50;
  const rangeStr = (lo: number, hi: number) =>
    `${formatMacroNum(round50(lo), locale)} – ${formatMacroNum(round50(hi), locale)}`;

  if (bmi < 18.5 || bmi >= 40 || m < 1500) {
    return {
      maintain: null,
      target: null,
      targetKcal: null,
      unavailable: true,
      message: trCoach(
        'Une estimation par formule peut être inadaptée à ta situation. Demande un avis professionnel pour choisir un objectif calorique.',
        locale
      ),
    };
  }

  const maintain = rangeStr(restLow * activity * 0.9, restHigh * activity * 1.1);

  if (goal === 'muscle') {
    return {
      maintain,
      target: rangeStr(m * 1.04, m * 1.08),
      targetKcal: m * 1.06,
      unavailable: false,
      message: trCoach(
        'Un léger surplus peut être un point de départ indicatif si tu t’entraînes régulièrement.',
        locale
      ),
    };
  }

  if (goal === 'weight') {
    if (bmi >= 25 && m * 0.95 >= Math.max(restMid, 1500)) {
      const lo = Math.max(m * 0.9, restMid, 1500);
      const hi = m * 0.95;
      return {
        maintain,
        target: rangeStr(lo, hi),
        targetKcal: (lo + hi) / 2,
        unavailable: false,
        message: trCoach(
          'Un petit écart sous les besoins d’entretien peut être un repère, sans restriction extrême.',
          locale
        ),
      };
    }
    return {
      maintain,
      target: null,
      targetKcal: null,
      unavailable: false,
      message: trCoach(
        'Pas de cible de réduction automatique. Échange avec un professionnel si tu souhaites modifier ton poids.',
        locale
      ),
    };
  }

  return {
    maintain,
    target: maintain,
    targetKcal: m,
    unavailable: false,
    message: trCoach(
      'Un apport proche des besoins d’entretien est un repère pour une routine équilibrée.',
      locale
    ),
  };
}

export function buildExtendedPlan(
  goal: CoachGoal,
  diet: CoachDiet,
  calorieTarget: number | null,
  locale: CoachLocale,
  totalDays: number = 30
): { days: PlannedDay[]; shopping: ShoppingItem[] } {
  const shoppingAcc: Record<string, number> = {};
  const foodsDict = COACH_FOODS[locale] || COACH_FOODS.fr;
  const FULL_DAY_KEYS_FR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] as const;

  const days: PlannedDay[] = Array.from({ length: totalDays }, (_, idx) => {
    const dayIdx = idx % 7;
    const rawMeals = makeBaseDay((dayIdx + Math.floor(idx / 7)) % 7, goal, diet);
    const baseKcal = sumMacros(rawMeals.flatMap((m) => m[1]), locale).k;
    const factor = calorieTarget ? Math.max(0.75, Math.min(1.55, calorieTarget / baseKcal)) : 1;

    const scaledMeals: Array<[string, Array<[string, number]>]> = rawMeals.map(([mealFr, items]) => [
      trCoach(mealFr, locale),
      items.map(([key, grams]) => [key, Math.max(5, Math.round((grams * factor) / 5) * 5)]),
    ]);

    const dayTotal = sumMacros(scaledMeals.flatMap((m) => m[1]), locale);

    const meals: PlannedMeal[] = scaledMeals.map(([mealName, items]) => {
      const mealTotal = sumMacros(items, locale);
      const rows: MealRow[] = items.map(([key, g]) => {
        shoppingAcc[key] = (shoppingAcc[key] || 0) + g;
        const f = foodsDict[key] || COACH_FOODS.fr[key];
        const m = macroOf(key, g, locale);
        return {
          key,
          name: f.name,
          prep: f.prep,
          grams: g,
          ...m,
        };
      });
      return { name: mealName, rows, total: mealTotal };
    });

    const weekday = trCoach(FULL_DAY_KEYS_FR[dayIdx], locale);
    return {
      name: `${trCoach('Jour', locale) === 'Jour' && locale !== 'fr' ? (locale === 'en' ? 'Day' : locale === 'de' ? 'Tag' : 'Giorno') : 'Jour'} ${idx + 1} · ${weekday}`,
      meals,
      total: dayTotal,
    };
  });

  const shopping: ShoppingItem[] = Object.entries(shoppingAcc).map(([key, grams]) => {
    const f = foodsDict[key] || COACH_FOODS.fr[key];
    return {
      key,
      name: f.name,
      prep: f.prep,
      grams,
    };
  });

  return { days, shopping };
}

export function getTrackerWeekKey(): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
