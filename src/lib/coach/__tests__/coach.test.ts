import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Load env for DB-backed live catalogue check if run directly via tsx
const envPath = path.join(process.cwd(), '.env.production');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m && !process.env[m[1].trim()]) {
      process.env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, '');
    }
  }
}

import { COACH_FOODS, type CoachLocale } from '../foods';
import { buildWeeklyPlan, buildExtendedPlan, estimateCalories } from '../calculator';
import { buildFreeCoachPdf, buildPremiumCoachPdf } from '../pdf';
import { getCoachLiveCatalogue } from '../catalogue';
import { trCoach } from '../i18n';
import { signCoachToken, verifyCoachToken } from '../entitlements';

async function main() {
  console.log('=== NUTRIFIT COACH INTEGRATION TEST SUITE ===');

  // 1. 42 USDA food records invariant across FR, EN, DE, IT
  const locales: CoachLocale[] = ['fr', 'en', 'de', 'it'];
  const frKeys = Object.keys(COACH_FOODS.fr).sort();
  assert.equal(frKeys.length, 42, 'Must preserve exact 42 USDA food records');
  for (const loc of locales) {
    assert.deepEqual(Object.keys(COACH_FOODS[loc]).sort(), frKeys, `Key mismatch for locale ${loc}`);
    for (const k of frKeys) {
      const a = COACH_FOODS.fr[k];
      const b = COACH_FOODS[loc][k];
      assert.equal(b.fdc, a.fdc, `${loc}.${k} fdc mismatch`);
      assert.equal(b.k, a.k, `${loc}.${k} kcal mismatch`);
      assert.equal(b.p, a.p, `${loc}.${k} protein mismatch`);
      assert.equal(b.c, a.c, `${loc}.${k} carbs mismatch`);
      assert.equal(b.f, a.f, `${loc}.${k} fat mismatch`);
    }
  }
  console.log('  ✅ 42 USDA food records verified identical numerically across FR/EN/DE/IT.');

  // 2. Calorie calculator & adult guardrails
  assert.equal(estimateCalories(18, 175, 70, 'm', 1.6, 'muscle', 'fr').unavailable, true, 'Under 19 rejected');
  assert.equal(estimateCalories(79, 175, 70, 'm', 1.6, 'muscle', 'en').unavailable, true, 'Over 78 rejected');
  assert.equal(estimateCalories(30, 180, 55, 'm', 1.6, 'weight', 'de').unavailable, true, 'BMI < 18.5 rejected');
  assert.equal(estimateCalories(30, 170, 125, 'm', 1.6, 'weight', 'it').unavailable, true, 'BMI >= 40 rejected');
  assert.equal(estimateCalories(65, 150, 44, 'f', 1.4, 'well', 'fr').unavailable, true, '<1500 kcal rejected');

  const okGain = estimateCalories(30, 175, 75, 'm', 1.8, 'muscle', 'fr');
  assert.equal(okGain.unavailable, false);
  assert.ok(okGain.targetKcal && okGain.targetKcal > 2500, 'Muscle target kcal computed');
  console.log('  ✅ Calculator guardrails & Mifflin-St Jeor verified.');

  // 3. Weekly plans & PDF generation across all 4 languages, 3 goals, 3 diets
  for (const loc of locales) {
    for (const goal of ['muscle', 'weight', 'well'] as const) {
      for (const diet of ['classic', 'veg', 'plant'] as const) {
        const plan = buildWeeklyPlan(goal, diet, okGain.targetKcal, loc);
        assert.equal(plan.days.length, 7, `${loc}/${goal}/${diet} must generate 7 days`);
        assert.ok(plan.shopping.length > 0, `${loc}/${goal}/${diet} shopping list non-empty`);
        for (const d of plan.days) {
          assert.equal(d.meals.length, 4, `${loc} day ${d.name} must have 4 meals`);
          assert.ok(d.total.k > 0, `${loc} day kcal > 0`);
        }
      }
    }

    const samplePlan = buildWeeklyPlan('muscle', 'classic', okGain.targetKcal, loc);
    if (loc === 'en') assert.equal(samplePlan.days[0].name, 'Mon', 'English day name translated');
    if (loc === 'de') assert.equal(samplePlan.days[0].name, 'Mo', 'German day name translated');
    const pdfBytes = await buildFreeCoachPdf(
      {
        goal: trCoach('Prise de muscle', loc),
        diet: trCoach('Classique', loc),
        target: okGain.targetKcal,
        days: samplePlan.days,
        shopping: samplePlan.shopping,
        products: [],
      },
      loc
    );
    const header = Buffer.from(pdfBytes.slice(0, 8)).toString('latin1');
    const tail = Buffer.from(pdfBytes.slice(-16)).toString('latin1');
    assert.ok(header.startsWith('%PDF-1.'), `${loc} PDF header valid`);
    assert.ok(tail.includes('%%EOF'), `${loc} PDF footer valid`);
  }
  console.log('  ✅ 7-day planner + A4 PDF generation verified across all 4 languages, 3 goals, 3 diets.');

  // 4. 30-day Premium generator & HMAC token integrity
  const plan30 = buildExtendedPlan('weight', 'veg', 2400, 'en', 30);
  assert.equal(plan30.days.length, 30, '30-day plan must generate 30 days');
  assert.ok(plan30.days[0].name.includes('Monday'), 'Day 1 heading translated to Monday');
  const premBytes = await buildPremiumCoachPdf(
    {
      goal: trCoach('Perte de poids', 'en'),
      diet: trCoach('Végétarien', 'en'),
      target: 2400,
      days: plan30.days,
      shopping: plan30.shopping,
      products: [],
      isPremium: true,
      customerName: 'Test Client',
      budgetLabel: 'Balanced',
    },
    'en'
  );
  assert.ok(Buffer.from(premBytes.slice(0, 8)).toString('latin1').startsWith('%PDF-1.'), '30-day PDF valid');

  const signed = signCoachToken({ eid: '00000000-0000-0000-0000-000000000001', ord: 'NFC-TEST01', plan: 'premium_30d' });
  assert.equal(verifyCoachToken(signed)?.ord, 'NFC-TEST01', 'Signed Coach token verifies cleanly');
  assert.equal(verifyCoachToken(`${signed}tamper`), null, 'Tampered Coach token rejected');
  console.log('  ✅ 30-day Premium generator & signed entitlement token verified.');

  // 5. Live PostgreSQL Coach catalogue mapping
  if (process.env.DATABASE_URL) {
    const ch = await getCoachLiveCatalogue('CH');
    assert.equal(ch.whey.cartable, true, 'whey live');
    assert.equal(ch.whey.priceChf, 115, 'whey price CHF 115');
    assert.equal(ch.creatine.cartable, true, 'creatine live');
    assert.equal(ch.creatine.priceChf, 35, 'creatine price CHF 35');
    assert.equal(ch.amino.cartable, true, 'amino live');
    assert.equal(ch.amino.priceChf, 27, 'amino live DB price CHF 27');
    assert.equal(ch.mag.cartable, true, 'mag live');
    assert.equal(ch.omega.cartable, true, 'omega live');
    assert.equal(ch.hydra.cartable, true, 'hydra live');
    assert.ok(ch.hydra.variants.every((v) => v.flavor === v.flavor.trim()), 'hydra flavor whitespace trimmed');
    assert.equal(ch.plant.cartable, false, 'plant stays non-cartable until verified ingredients');
    console.log('  ✅ Live DB catalogue resolution verified for all mapped Coach aliases.');
  } else {
    console.log('  ⚠️ DATABASE_URL not set; skipped live DB catalogue check.');
  }

  console.log('🎉 ALL NUTRIFIT COACH TESTS PASSED!');
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
