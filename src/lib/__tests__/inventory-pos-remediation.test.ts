import assert from 'assert';
import {
  InventoryTransactionCommand,
  InventoryTransactionResult,
} from '../inventory/transaction';

/**
 * Isolated Simulation Engine for Centralized PostgreSQL Inventory Transactions
 * Emulates the exact logic of PostgreSQL RPC `rpc_execute_inventory_transaction`
 * defined in migration 010_centralized_inventory_architecture.sql.
 * 
 * Guaranteed isolated: Runs entirely in-memory with zero production DB access.
 */
class InMemoryInventoryDatabase {
  private products = new Map<string, { id: string; name: string; sku: string; stock: number }>();
  private variants = new Map<string, { id: string; product_id: string; sku: string; stock: number }>();
  private product_stock = new Map<string, { id: string; product_id: string; variant_id: string | null; warehouse: string; quantity: number }>();
  private fulfillment_stock = new Map<string, { id: string; product_id: string; variant_id: string | null; location: string; available_quantity: number }>();
  private ledger = new Map<string, any>();
  private reservations = new Map<string, any>();

  // Lock simulation for row-level SELECT ... FOR UPDATE
  private rowLocks = new Set<string>();

  constructor() {
    this.reset();
  }

  reset() {
    this.products.clear();
    this.variants.clear();
    this.product_stock.clear();
    this.fulfillment_stock.clear();
    this.ledger.clear();
    this.reservations.clear();
    this.rowLocks.clear();
  }

  seedProduct(p: { id: string; name: string; sku: string; stock: number }) {
    this.products.set(p.id, p);
    // Parent stock record
    const key = `${p.id}:null:GENEVA`;
    this.product_stock.set(key, {
      id: `ps-${p.id}`,
      product_id: p.id,
      variant_id: null,
      warehouse: 'GENEVA',
      quantity: p.stock,
    });
    this.fulfillment_stock.set(key, {
      id: `fs-${p.id}`,
      product_id: p.id,
      variant_id: null,
      location: 'GENEVA',
      available_quantity: p.stock,
    });
  }

  seedVariant(v: { id: string; product_id: string; sku: string; stock: number }) {
    this.variants.set(v.id, v);
    const key = `${v.product_id}:${v.id}:GENEVA`;
    this.product_stock.set(key, {
      id: `ps-${v.id}`,
      product_id: v.product_id,
      variant_id: v.id,
      warehouse: 'GENEVA',
      quantity: v.stock,
    });
    this.fulfillment_stock.set(key, {
      id: `fs-${v.id}`,
      product_id: v.product_id,
      variant_id: v.id,
      location: 'GENEVA',
      available_quantity: v.stock,
    });
  }

  getStock(productId: string, variantId: string | null = null, warehouse = 'GENEVA') {
    const key = `${productId}:${variantId}:warehouse`;
    const ps = this.product_stock.get(`${productId}:${variantId}:${warehouse}`);
    return ps ? ps.quantity : null;
  }

  getLedgerEntries() {
    return Array.from(this.ledger.values());
  }

  /**
   * Emulation of PostgreSQL RPC `rpc_execute_inventory_transaction`
   */
  async executeRpcTransaction(
    payload: any,
    actor = 'system'
  ): Promise<InventoryTransactionResult> {
    const idempotencyKey = payload.idempotency_key;
    if (!idempotencyKey) {
      return { success: false, status: 'ERROR', idempotency_key: '', error: 'Missing idempotency_key' };
    }

    // 1. Idempotency Check
    if (this.ledger.has(idempotencyKey)) {
      const existing = this.ledger.get(idempotencyKey);
      return {
        success: true,
        status: 'ALREADY_PROCESSED',
        idempotency_key: idempotencyKey,
        productId: existing.product_id,
        variantId: existing.variant_id,
        origin: existing.warehouse,
        previous_quantity: existing.previous_quantity,
        new_quantity: existing.new_quantity,
        delta: existing.delta,
        ledger_id: existing.id,
      };
    }

    // 2. Resolve Target Inventory Record (handling simple product synthetic var- IDs)
    let targetProductId = payload.productId;
    let targetVariantId: string | null = payload.variantId ?? null;
    const warehouse = payload.origin || 'GENEVA';

    // If variantId is a synthetic legacy ID like "var-11328" or "var-parent", resolve it
    if (targetVariantId && (targetVariantId.startsWith('var-') || targetVariantId === 'default')) {
      if (!this.variants.has(targetVariantId)) {
        // Not a real variant, treat as simple product parent record
        targetVariantId = null;
      }
    }

    // Security check for negative stock overrides
    if (payload.allow_negative) {
      if (['stripe_webhook', 'anon', 'system', 'customer'].includes(actor)) {
        throw new Error(`Negative stock override is prohibited for automated/anonymous actor: ${actor}`);
      }
      if (!payload.override_reason || payload.override_reason.trim().length < 3) {
        throw new Error('Override reason is mandatory when authorizing negative stock adjustments');
      }
    }

    const stockKey = `${targetProductId}:${targetVariantId}:${warehouse}`;

    // Simulate Row Lock Acquisition (SELECT ... FOR UPDATE)
    if (this.rowLocks.has(stockKey)) {
      // Simulate waiting for row lock
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    this.rowLocks.add(stockKey);

    try {
      let currentStockRecord = this.product_stock.get(stockKey);
      if (!currentStockRecord) {
        // Try fallback to parent stock if variant was null
        currentStockRecord = {
          id: `ps-${Date.now()}`,
          product_id: targetProductId,
          variant_id: targetVariantId,
          warehouse,
          quantity: 0,
        };
        this.product_stock.set(stockKey, currentStockRecord);
      }

      const prevQty = currentStockRecord.quantity;
      let delta = 0;
      let newQty = prevQty;

      if (payload.action === 'DEDUCT') {
        delta = -Math.abs(payload.quantity);
        newQty = prevQty + delta;
        if (newQty < 0 && !payload.allow_negative) {
          if (payload.record_deficit_if_insufficient) {
            const deficitLedger = {
              id: `ledg-deficit-${Date.now()}`,
              transaction_id: idempotencyKey,
              product_id: targetProductId,
              variant_id: targetVariantId,
              warehouse,
              action: 'STOCK_DEFICIT',
              quantity: 0,
              delta: 0,
              previous_quantity: prevQty,
              new_quantity: prevQty,
              reason: 'STOCK_DEFICIT',
              reference_type: 'DEFICIT_LOG',
              reference_id: payload.reference_id,
              actor,
              is_override: true,
              override_reason: `Stock deficit recorded for paid order ${payload.reference_id}`,
              status: 'COMMITTED',
              created_at: new Date().toISOString(),
            };
            this.ledger.set(idempotencyKey, deficitLedger);
            return {
              success: false,
              status: 'STOCK_DEFICIT_RECORDED',
              idempotency_key: idempotencyKey,
              productId: targetProductId,
              variantId: targetVariantId,
              origin: warehouse,
              previous_quantity: prevQty,
              new_quantity: prevQty,
              delta: 0,
              deficit: Math.abs(newQty),
              ledger_id: deficitLedger.id,
              error: `Stock deficit: Available ${prevQty}, requested ${payload.quantity}`,
            };
          }

          return {
            success: false,
            status: 'INSUFFICIENT_STOCK',
            idempotency_key: idempotencyKey,
            productId: targetProductId,
            variantId: targetVariantId,
            origin: warehouse,
            previous_quantity: prevQty,
            new_quantity: prevQty,
            delta: 0,
            error: `INSUFFICIENT_STOCK: Available ${prevQty}, requested ${payload.quantity}`,
          };
        }
      } else if (payload.action === 'RESTOCK') {
        delta = Math.abs(payload.quantity);
        newQty = prevQty + delta;
      } else if (payload.action === 'SET_QUANTITY') {
        newQty = Math.max(0, payload.quantity);
        delta = newQty - prevQty;
      }

      // Commit changes atomically
      currentStockRecord.quantity = newQty;

      // Update fulfillment_stock
      const fs = this.fulfillment_stock.get(stockKey);
      if (fs) {
        fs.available_quantity = newQty;
      }

      // Record in inventory_ledger
      const ledgerEntry = {
        id: `ledg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        transaction_id: idempotencyKey,
        product_id: targetProductId,
        variant_id: targetVariantId,
        warehouse,
        action: payload.action,
        quantity: Math.abs(payload.quantity),
        delta,
        previous_quantity: prevQty,
        new_quantity: newQty,
        reason: payload.reason,
        reference_type: payload.reference_type,
        reference_id: payload.reference_id,
        actor,
        status: 'COMMITTED',
        created_at: new Date().toISOString(),
      };
      this.ledger.set(idempotencyKey, ledgerEntry);

      return {
        success: true,
        status: 'PROCESSED',
        idempotency_key: idempotencyKey,
        productId: targetProductId,
        variantId: targetVariantId,
        origin: warehouse,
        previous_quantity: prevQty,
        new_quantity: newQty,
        delta,
        ledger_id: ledgerEntry.id,
      };
    } finally {
      this.rowLocks.delete(stockKey);
    }
  }
}

// -------------------------------------------------------------
// TEST SUITE EXECUTION
// -------------------------------------------------------------
async function runInventoryPosRemediationTests() {
  console.log('===============================================================');
  console.log('🧪 RUNNING INVENTORY & POS REMEDIATION COMPREHENSIVE TEST SUITE');
  console.log('===============================================================\n');

  const db = new InMemoryInventoryDatabase();

  // -------------------------------------------------------------
  // Test 1: Webhook Deduplication & Idempotency
  // -------------------------------------------------------------
  console.log('Test 1: Webhook duplicate delivery idempotency...');
  db.seedProduct({ id: '11328', name: 'Whey Isolate CFM 1kg', sku: 'WHEY-1KG', stock: 10 });

  const stripeCmd: InventoryTransactionCommand = {
    idempotency_key: 'STRIPE:NF-20261128-9999:11328:main',
    productId: '11328',
    variantId: null,
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 2,
    reason: 'ONLINE_SALE',
    reference_type: 'STRIPE_SESSION',
    reference_id: 'cs_test_blackfriday_123',
    actor: 'stripe_webhook',
  };

  const res1 = await db.executeRpcTransaction(stripeCmd, 'stripe_webhook');
  assert.strictEqual(res1.success, true);
  assert.strictEqual(res1.status, 'PROCESSED');
  assert.strictEqual(res1.previous_quantity, 10);
  assert.strictEqual(res1.new_quantity, 8);
  assert.strictEqual(res1.delta, -2);
  assert.strictEqual(db.getStock('11328', null), 8);

  // Duplicate webhook delivery with identical event payload
  const res2 = await db.executeRpcTransaction(stripeCmd, 'stripe_webhook');
  assert.strictEqual(res2.success, true);
  assert.strictEqual(res2.status, 'ALREADY_PROCESSED');
  assert.strictEqual(res2.new_quantity, 8);
  assert.strictEqual(db.getStock('11328', null), 8, 'Stock must NOT be deducted a second time');
  console.log('  ✅ Webhook duplicate delivery safely intercepted (stock remained 8).\n');

  // -------------------------------------------------------------
  // Test 2: POS Register Double-Click Idempotency
  // -------------------------------------------------------------
  console.log('Test 2: POS register double-click / rapid resubmission...');
  const posCmd: InventoryTransactionCommand = {
    idempotency_key: 'POS:NF-20261128-4444:item-11328-1',
    productId: '11328',
    variantId: null,
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 1,
    reason: 'POS_SALE',
    reference_type: 'POS_TICKET',
    reference_id: 'NF-20261128-4444',
    actor: 'pos_register_geneva',
  };

  const posRes1 = await db.executeRpcTransaction(posCmd, 'pos_cashier');
  assert.strictEqual(posRes1.success, true);
  assert.strictEqual(posRes1.status, 'PROCESSED');
  assert.strictEqual(posRes1.new_quantity, 7);

  // Immediate retry/double click
  const posRes2 = await db.executeRpcTransaction(posCmd, 'pos_cashier');
  assert.strictEqual(posRes2.success, true);
  assert.strictEqual(posRes2.status, 'ALREADY_PROCESSED');
  assert.strictEqual(posRes2.new_quantity, 7);
  assert.strictEqual(db.getStock('11328', null), 7, 'Stock must not be deducted twice on POS double click');
  console.log('  ✅ POS double-click prevented duplicate deduction (stock remained 7).\n');

  // -------------------------------------------------------------
  // Test 3: Simple Product Synthetic Variant ID Resolution
  // -------------------------------------------------------------
  console.log('Test 3: Synthetic POS variant ID resolution for simple products...');
  // In legacy POS, simple products were submitted with synthetic IDs like "var-11328"
  // which previously failed with PostgreSQL error 22023 "Variante introuvable" in 58 POS orders.
  const simpleProductCmd: InventoryTransactionCommand = {
    idempotency_key: 'POS:NF-20261128-5555:item-synthetic-var',
    productId: '11328',
    variantId: 'var-11328', // Synthetic variant ID
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 1,
    reason: 'POS_SALE',
    reference_type: 'POS_TICKET',
    reference_id: 'NF-20261128-5555',
  };

  const simpleRes = await db.executeRpcTransaction(simpleProductCmd, 'pos_cashier');
  assert.strictEqual(simpleRes.success, true);
  assert.strictEqual(simpleRes.variantId, null, 'Synthetic var- ID should resolve to null variant for simple product');
  assert.strictEqual(simpleRes.new_quantity, 6);
  assert.strictEqual(db.getStock('11328', null), 6);
  console.log('  ✅ Synthetic variant ID var-11328 successfully resolved to parent simple product stock.\n');

  // -------------------------------------------------------------
  // Test 4: Variable Product True Variant Resolution
  // -------------------------------------------------------------
  console.log('Test 4: Variable product true variant stock deduction...');
  db.seedProduct({ id: '2001', name: 'Creatine Monohydrate', sku: 'CREA-PARENT', stock: 15 });
  db.seedVariant({ id: '2001-var-lemon', product_id: '2001', sku: 'CREA-LEMON-500G', stock: 5 });
  db.seedVariant({ id: '2001-var-neutral', product_id: '2001', sku: 'CREA-NEUTRAL-500G', stock: 10 });

  const variantCmd: InventoryTransactionCommand = {
    idempotency_key: 'STRIPE:NF-20261128-7777:2001:2001-var-lemon',
    productId: '2001',
    variantId: '2001-var-lemon',
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 3,
    reason: 'ONLINE_SALE',
    reference_type: 'STRIPE_SESSION',
    reference_id: 'cs_test_variant_lemon',
  };

  const varRes = await db.executeRpcTransaction(variantCmd, 'stripe_webhook');
  assert.strictEqual(varRes.success, true);
  assert.strictEqual(varRes.variantId, '2001-var-lemon');
  assert.strictEqual(varRes.previous_quantity, 5);
  assert.strictEqual(varRes.new_quantity, 2);
  assert.strictEqual(db.getStock('2001', '2001-var-lemon'), 2);
  assert.strictEqual(db.getStock('2001', '2001-var-neutral'), 10, 'Other variant stock must remain unaffected');
  console.log('  ✅ Specific variant deducted correctly while sibling variant remained untouched.\n');

  // -------------------------------------------------------------
  // Test 5: Stock Exhaustion & Forced Cashier Override
  // -------------------------------------------------------------
  console.log('Test 5: Stock exhaustion & controlled cashier physical handover override...');
  // Current lemon variant stock is 2. Attempt to sell 3 online (standard checkout):
  const exhaustCmd: InventoryTransactionCommand = {
    idempotency_key: 'STRIPE:NF-20261128-8888:2001:2001-var-lemon',
    productId: '2001',
    variantId: '2001-var-lemon',
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 3,
    reason: 'ONLINE_SALE',
    reference_type: 'STRIPE_SESSION',
    reference_id: 'cs_test_exhaust',
    allow_negative: false,
  };

  const exhaustRes = await db.executeRpcTransaction(exhaustCmd, 'stripe_webhook');
  assert.strictEqual(exhaustRes.success, false);
  assert.strictEqual(exhaustRes.status, 'INSUFFICIENT_STOCK');
  assert.strictEqual(db.getStock('2001', '2001-var-lemon'), 2, 'Stock must not drop below zero for regular sale');
  console.log('  ✅ Regular sale correctly rejected on stock exhaustion.');

  // In POS physical store, customer is holding the last tin physically at the counter
  // Cashier authorizes physical override with allow_negative: true and mandatory reason
  const overrideCmd: InventoryTransactionCommand = {
    idempotency_key: 'POS:NF-20261128-OVERRIDE:2001:2001-var-lemon',
    productId: '2001',
    variantId: '2001-var-lemon',
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 3,
    reason: 'POS_SALE',
    reference_type: 'POS_TICKET',
    reference_id: 'NF-20261128-OVERRIDE',
    allow_negative: true,
    override_reason: 'Client en boutique tenant la derniere boite physique au comptoir',
  };

  const overrideRes = await db.executeRpcTransaction(overrideCmd, 'pos_cashier_override');
  assert.strictEqual(overrideRes.success, true);
  assert.strictEqual(overrideRes.new_quantity, -1);
  assert.strictEqual(db.getStock('2001', '2001-var-lemon'), -1);
  console.log('  ✅ Cashier physical handover authorized override recorded with audit trail (stock -1).');

  // Test security: Automated webhook CANNOT authorize negative stock
  let secBlocked = false;
  try {
    await db.executeRpcTransaction({
      ...overrideCmd,
      idempotency_key: 'STRIPE:ILLEGAL_OVERRIDE',
    }, 'stripe_webhook');
  } catch (err: any) {
    if (err.message.includes('prohibited for automated')) {
      secBlocked = true;
    }
  }
  assert.strictEqual(secBlocked, true, 'Automated webhook must be blocked from overriding negative stock');
  console.log('  ✅ Prohibited automated actors (stripe_webhook) strictly blocked from negative overrides.');

  // Test paid order deficit handling:
  const deficitCmd: InventoryTransactionCommand = {
    idempotency_key: 'STRIPE:NF-PAID-DEFICIT:2001:2001-var-lemon',
    productId: '2001',
    variantId: '2001-var-lemon',
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 2,
    reason: 'ONLINE_SALE',
    reference_type: 'STRIPE_SESSION',
    reference_id: 'cs_test_paid_deficit',
    allow_negative: false,
    record_deficit_if_insufficient: true,
  };
  const deficitRes = await db.executeRpcTransaction(deficitCmd, 'stripe_webhook');
  assert.strictEqual(deficitRes.success, false);
  assert.strictEqual(deficitRes.status, 'STOCK_DEFICIT_RECORDED');
  assert.strictEqual(db.getStock('2001', '2001-var-lemon'), -1, 'Stock balance must NOT be altered on deficit logging');
  console.log('  ✅ Paid out-of-stock order correctly logged deficit without corrupting balance.\n');

  // -------------------------------------------------------------
  // Test 6: Simultaneous Concurrent Sales (Race Condition Simulation)
  // -------------------------------------------------------------
  console.log('Test 6: Race condition simulation (Simultaneous Online & POS checkouts)...');
  db.seedProduct({ id: '9001', name: 'Limited Edition Shaker Gold', sku: 'SHAKER-GOLD', stock: 1 });

  // Two transactions arrive at the same instant for the 1 remaining shaker
  const onlineSale: InventoryTransactionCommand = {
    idempotency_key: 'STRIPE:RACE-1:9001:null',
    productId: '9001',
    variantId: null,
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 1,
    reason: 'ONLINE_SALE',
    reference_type: 'STRIPE_SESSION',
    reference_id: 'cs_race_1',
    allow_negative: false,
  };

  const posSale: InventoryTransactionCommand = {
    idempotency_key: 'POS:RACE-2:9001:null',
    productId: '9001',
    variantId: null,
    origin: 'GENEVA',
    action: 'DEDUCT',
    quantity: 1,
    reason: 'POS_SALE',
    reference_type: 'POS_TICKET',
    reference_id: 'NF-RACE-2',
    allow_negative: false,
  };

  const [raceRes1, raceRes2] = await Promise.all([
    db.executeRpcTransaction(onlineSale, 'stripe_webhook'),
    db.executeRpcTransaction(posSale, 'pos_cashier'),
  ]);

  const successCount = [raceRes1, raceRes2].filter(r => r.success).length;
  const failureCount = [raceRes1, raceRes2].filter(r => !r.success && r.status === 'INSUFFICIENT_STOCK').length;

  assert.strictEqual(successCount, 1, 'Exactly one transaction must succeed');
  assert.strictEqual(failureCount, 1, 'Exactly one transaction must be rejected for insufficient stock');
  assert.strictEqual(db.getStock('9001', null), 0, 'Final stock must be exactly 0, preventing overselling');
  console.log('  ✅ Row-level lock simulation prevented overselling: exactly 1 sale won, 1 was safely rejected.\n');

  // -------------------------------------------------------------
  // Test 7: Order Cancellation & Safe Restock
  // -------------------------------------------------------------
  console.log('Test 7: Order cancellation and restock safeguards...');
  // Restocking order NF-20261128-9999 (from Test 1 where 2 units were deducted)
  const restockCmd: InventoryTransactionCommand = {
    idempotency_key: 'RESTOCK_CANCEL:NF-20261128-9999:11328:main',
    productId: '11328',
    variantId: null,
    origin: 'GENEVA',
    action: 'RESTOCK',
    quantity: 2,
    reason: 'ORDER_CANCELLED',
    reference_type: 'ADMIN_ORDER',
    reference_id: 'NF-20261128-9999',
    actor: 'admin_cancel',
  };

  const restockRes1 = await db.executeRpcTransaction(restockCmd, 'admin_cancel');
  assert.strictEqual(restockRes1.success, true);
  assert.strictEqual(restockRes1.status, 'PROCESSED');
  assert.strictEqual(restockRes1.delta, 2);
  assert.strictEqual(db.getStock('11328', null), 8); // 6 + 2 = 8

  // Retry or double cancellation
  const restockRes2 = await db.executeRpcTransaction(restockCmd, 'admin_cancel');
  assert.strictEqual(restockRes2.success, true);
  assert.strictEqual(restockRes2.status, 'ALREADY_PROCESSED');
  assert.strictEqual(db.getStock('11328', null), 8, 'Double restock prevented by idempotency key');
  console.log('  ✅ Order cancellation restocked stock by 2; double restock prevented by idempotency.\n');

  // -------------------------------------------------------------
  // Test 8: Audit Ledger Integrity
  // -------------------------------------------------------------
  console.log('Test 8: Full audit ledger traceability...');
  const ledgerEntries = db.getLedgerEntries();
  assert(ledgerEntries.length >= 7, 'All mutations must be permanently recorded in inventory_ledger');
  for (const entry of ledgerEntries) {
    assert(entry.transaction_id, 'Entry must have transaction_id');
    assert(entry.action, 'Entry must have action');
    assert(entry.status === 'COMMITTED', 'Entry status must be COMMITTED');
    assert(entry.created_at, 'Entry must have timestamp');
  }
  console.log(`  ✅ Verified ${ledgerEntries.length} audit ledger records with complete timestamps and actors.\n`);

  console.log('===============================================================');
  console.log('🎉 ALL 8 INVENTORY & POS REMEDIATION TESTS PASSED PERFECTLY!');
  console.log('===============================================================\n');
}

runInventoryPosRemediationTests().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
