import {
  calculateBlackFridayDiscount,
  isBlackFridayActive,
  DEFAULT_BLACK_FRIDAY_CONFIG,
  type BlackFridayConfig
} from '../black-friday';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${msg}`);
    process.exit(1);
  }
}

console.log('========================================================================');
console.log('  BLACK FRIDAY ENGINE VERIFICATION & DEACTIVATION TEST SUITE');
console.log('========================================================================\n');

// -------------------------------------------------------------
// 1. DEACTIVATION VERIFICATION (DEFAULT_BLACK_FRIDAY_CONFIG)
// -------------------------------------------------------------
console.log('--- 1. DEACTIVATED PRODUCTION DEFAULT CONFIG VERIFICATION ---');
assert(DEFAULT_BLACK_FRIDAY_CONFIG.enabled === false, 'DEFAULT_BLACK_FRIDAY_CONFIG.enabled must be false');
assert(isBlackFridayActive(DEFAULT_BLACK_FRIDAY_CONFIG) === false, 'isBlackFridayActive(DEFAULT_BLACK_FRIDAY_CONFIG) must return false');
console.log('✅ PASSED: Default Black Friday configuration is globally disabled.');

const DEACTIVATED_CART_TIERS = [
  { subtotal: 40.00 },
  { subtotal: 50.00 },
  { subtotal: 75.00 },
  { subtotal: 110.00 },
  { subtotal: 180.00 },
  { subtotal: 200.00 },
  { subtotal: 300.00 },
];

for (const tc of DEACTIVATED_CART_TIERS) {
  const result = calculateBlackFridayDiscount(tc.subtotal, DEFAULT_BLACK_FRIDAY_CONFIG);
  assert(result.isActive === false, `Subtotal CHF ${tc.subtotal}: isActive must be false`);
  assert(result.discountPercent === 0, `Subtotal CHF ${tc.subtotal}: discountPercent must be 0`);
  assert(result.discountAmount === 0, `Subtotal CHF ${tc.subtotal}: discountAmount must be 0`);
  assert(result.finalSubtotal === tc.subtotal, `Subtotal CHF ${tc.subtotal}: finalSubtotal must equal originalSubtotal`);
  console.log(`✅ PASSED: Cart CHF ${tc.subtotal.toFixed(2)} -> 0% BF discount -> Final CHF ${result.finalSubtotal.toFixed(2)} (isActive: false)`);
}

// -------------------------------------------------------------
// 2. REUSABLE CAMPAIGN ENGINE (WHEN CONFIGURED ACTIVE)
// -------------------------------------------------------------
console.log('\n--- 2. REUSABLE CAMPAIGN ENGINE MATHEMATICS (SIMULATED ACTIVE) ---');

const activeConfig: BlackFridayConfig = {
  enabled: true,
  startDate: '2026-11-20T00:00:00+01:00',
  endDate: '2026-12-05T23:59:59+01:00',
  tiers: [
    { threshold: 50, discountPercent: 10 },
    { threshold: 110, discountPercent: 15 },
    { threshold: 200, discountPercent: 25 },
  ],
  bannerText: 'BLACK FRIDAY — JUSQU’À −25%',
};

const activeDate = new Date('2026-11-27T12:00:00+01:00');
assert(isBlackFridayActive(activeConfig, activeDate) === true, 'activeConfig must be active within promotional dates');

const activeTestCases = [
  { subtotal: 40.00, expectedPercent: 0, expectedFinal: 40.00, expectedDiscount: 0 },
  { subtotal: 49.99, expectedPercent: 0, expectedFinal: 49.99, expectedDiscount: 0 },
  { subtotal: 50.00, expectedPercent: 10, expectedFinal: 45.00, expectedDiscount: 5.00 },
  { subtotal: 75.00, expectedPercent: 10, expectedFinal: 67.50, expectedDiscount: 7.50 },
  { subtotal: 100.00, expectedPercent: 10, expectedFinal: 90.00, expectedDiscount: 10.00 },
  { subtotal: 110.00, expectedPercent: 15, expectedFinal: 93.50, expectedDiscount: 16.50 },
  { subtotal: 150.00, expectedPercent: 15, expectedFinal: 127.50, expectedDiscount: 22.50 },
  { subtotal: 180.00, expectedPercent: 15, expectedFinal: 153.00, expectedDiscount: 27.00 },
  { subtotal: 200.00, expectedPercent: 25, expectedFinal: 150.00, expectedDiscount: 50.00 },
  { subtotal: 300.00, expectedPercent: 25, expectedFinal: 225.00, expectedDiscount: 75.00 },
];

for (const tc of activeTestCases) {
  const result = calculateBlackFridayDiscount(tc.subtotal, activeConfig, activeDate);
  assert(
    result.discountPercent === tc.expectedPercent,
    `Subtotal CHF ${tc.subtotal}: expected ${tc.expectedPercent}% discount, got ${result.discountPercent}%`
  );
  assert(
    Math.abs(result.finalSubtotal - tc.expectedFinal) < 0.005,
    `Subtotal CHF ${tc.subtotal}: expected final CHF ${tc.expectedFinal}, got CHF ${result.finalSubtotal}`
  );
  assert(
    Math.abs(result.discountAmount - tc.expectedDiscount) < 0.005,
    `Subtotal CHF ${tc.subtotal}: expected discount CHF ${tc.expectedDiscount}, got CHF ${result.discountAmount}`
  );
  console.log(
    `✅ PASSED (Active Campaign): CHF ${tc.subtotal.toFixed(2)} -> ${tc.expectedPercent}% -> Final CHF ${result.finalSubtotal.toFixed(2)} (Remise CHF ${result.discountAmount.toFixed(2)})`
  );
}

// -------------------------------------------------------------
// 3. MILESTONE PROGRESS BAR & NEXT TIER MESSAGING (ACTIVE)
// -------------------------------------------------------------
console.log('\n--- 3. MILESTONE PROGRESS BAR & NEXT TIER MESSAGING TESTS ---');

const under50 = calculateBlackFridayDiscount(30, activeConfig, activeDate);
assert(under50.nextTier?.threshold === 50, 'Next tier should be 50');
assert(under50.nextTier?.discountPercent === 10, 'Next tier discount should be 10%');
assert(under50.nextTier?.remaining === 20, 'Remaining should be 20');
assert(under50.message.includes('Plus que CHF 20.00 pour profiter de 10%'), 'Message matches UX expectation');
console.log(`✅ PASSED: CHF 30 milestone: "${under50.message}"`);

const at50 = calculateBlackFridayDiscount(50, activeConfig, activeDate);
assert(at50.nextTier?.threshold === 110, 'Next tier should be 110');
assert(at50.nextTier?.discountPercent === 15, 'Next tier discount should be 15%');
assert(at50.nextTier?.remaining === 60, 'Remaining should be 60');
console.log(`✅ PASSED: CHF 50 milestone: "${at50.message}"`);

const at180 = calculateBlackFridayDiscount(180, activeConfig, activeDate);
assert(at180.nextTier?.threshold === 200, 'Next tier should be 200');
assert(at180.nextTier?.discountPercent === 25, 'Next tier discount should be 25%');
assert(at180.nextTier?.remaining === 20, 'Remaining should be 20');
assert(at180.message.includes('Plus que CHF 20.00 pour profiter de 25%'), 'Message matches example in prompt');
console.log(`✅ PASSED: CHF 180 milestone: "${at180.message}"`);

const at200 = calculateBlackFridayDiscount(200, activeConfig, activeDate);
assert(at200.nextTier === null, 'Next tier should be null at max');
assert(at200.message.includes('remise maximale'), 'Max tier congratulation message');
console.log(`✅ PASSED: CHF 200 milestone: "${at200.message}"`);

// -------------------------------------------------------------
// 4. ACTIVATION & TIMEZONE WINDOW TESTS
// -------------------------------------------------------------
console.log('\n--- 4. ACTIVATION & TIMEZONE WINDOW TESTS ---');

const beforeDate = new Date('2026-11-15T12:00:00+01:00');
assert(isBlackFridayActive(activeConfig, beforeDate) === false, 'Should be inactive before start date');
const inactiveBefore = calculateBlackFridayDiscount(250, activeConfig, beforeDate);
assert(inactiveBefore.isActive === false, 'Calculation reflects inactive before start date');
assert(inactiveBefore.discountAmount === 0, 'No discount before start date');
console.log('✅ PASSED: Inactive before start date');

const afterDate = new Date('2026-12-10T12:00:00+01:00');
assert(isBlackFridayActive(activeConfig, afterDate) === false, 'Should be inactive after end date');
const inactiveAfter = calculateBlackFridayDiscount(250, activeConfig, afterDate);
assert(inactiveAfter.isActive === false, 'Calculation reflects inactive after end date');
assert(inactiveAfter.discountAmount === 0, 'No discount after end date');
console.log('✅ PASSED: Inactive after end date');

console.log('\n----------------------------------------------');
console.log('✅ ALL Black Friday Engine Unit Tests Passed Successfully!');
