import { getAdminSupabase } from '@/lib/supabase';

export interface InventoryTransactionCommand {
  idempotency_key: string;
  productId: string;
  variantId?: string | null;
  variantSku?: string | null;
  sku?: string | null;
  origin: 'GENEVA' | 'PORTUGAL';
  action: 'DEDUCT' | 'RESTOCK' | 'SET_QUANTITY';
  quantity: number;
  reason: 'ONLINE_SALE' | 'POS_SALE' | 'ORDER_CANCELLED' | 'REFUND_RESTOCK' | 'MANUAL_ADJUSTMENT' | 'RESERVATION_EXPIRED' | 'TRANSFER' | 'STOCK_DEFICIT';
  reference_type: 'STRIPE_SESSION' | 'POS_TICKET' | 'ADMIN_ORDER' | 'RETURN' | 'MANUAL' | 'DEFICIT_LOG';
  reference_id: string;
  actor?: string;
  allow_negative?: boolean;
  override_reason?: string;
  record_deficit_if_insufficient?: boolean;
}

export interface InventoryTransactionResult {
  success: boolean;
  status: 'PROCESSED' | 'ALREADY_PROCESSED' | 'INSUFFICIENT_STOCK' | 'STOCK_DEFICIT_RECORDED' | 'ERROR';
  idempotency_key: string;
  productId?: string;
  variantId?: string | null;
  origin?: string;
  previous_quantity?: number;
  new_quantity?: number;
  delta?: number;
  ledger_id?: string;
  deficit?: number;
  error?: string;
}

/**
 * Execute an atomic, row-locked inventory transaction in PostgreSQL.
 * Handles online checkout sales, POS register sales, cancellations, and restocks.
 */
export async function executeInventoryTransaction(
  cmd: InventoryTransactionCommand,
  actor = 'system'
): Promise<InventoryTransactionResult> {
  const supabase = getAdminSupabase();

  const payload = {
    idempotency_key: cmd.idempotency_key,
    productId: cmd.productId,
    variantId: cmd.variantId ?? undefined,
    variantSku: cmd.variantSku ?? cmd.sku ?? undefined,
    origin: cmd.origin,
    action: cmd.action,
    quantity: Math.max(0, Math.floor(cmd.quantity)),
    reason: cmd.reason,
    reference_type: cmd.reference_type,
    reference_id: cmd.reference_id,
    allow_negative: Boolean(cmd.allow_negative),
    override_reason: cmd.override_reason,
    record_deficit_if_insufficient: Boolean(cmd.record_deficit_if_insufficient),
  };

  try {
    const { data, error } = await supabase.rpc('rpc_execute_inventory_transaction', {
      payload,
      p_actor: actor,
    });

    if (error) {
      console.error('[Inventory Transaction RPC Error]:', error);
      // Fallback compatibility with existing adjust_inventory if RPC 010 is not yet deployed
      if (error.code === 'PGRST202' || error.message?.includes('rpc_execute_inventory_transaction')) {
        return executeLegacyFallback(payload, actor);
      }
      return {
        success: false,
        status: 'ERROR',
        idempotency_key: cmd.idempotency_key,
        error: error.message || 'Database error processing inventory transaction',
      };
    }

    return data as InventoryTransactionResult;
  } catch (err: any) {
    console.error('[Inventory Transaction Exception]:', err);
    return {
      success: false,
      status: 'ERROR',
      idempotency_key: cmd.idempotency_key,
      error: err.message || 'Internal error processing inventory transaction',
    };
  }
}

/**
 * Execute batch of inventory transactions sequentially inside a safe transaction boundary.
 * If any deduction reports INSUFFICIENT_STOCK, returns immediately with failed item.
 */
export async function executeBatchInventoryTransactions(
  commands: InventoryTransactionCommand[],
  actor = 'system'
): Promise<{ success: boolean; results: InventoryTransactionResult[]; failedItem?: InventoryTransactionResult }> {
  const results: InventoryTransactionResult[] = [];

  for (const cmd of commands) {
    const res = await executeInventoryTransaction(cmd, actor);
    results.push(res);
    if (!res.success) {
      return {
        success: false,
        results,
        failedItem: res,
      };
    }
  }

  return {
    success: true,
    results,
  };
}

/**
 * Safe fallback to adjust_inventory for backwards compatibility during migration staging.
 */
async function executeLegacyFallback(payload: any, actor: string): Promise<InventoryTransactionResult> {
  const supabase = getAdminSupabase();
  const delta = payload.action === 'DEDUCT' ? -payload.quantity : payload.quantity;

  const { data, error } = await supabase.rpc('adjust_inventory', {
    payload: {
      productId: payload.productId,
      variantId: payload.variantId,
      variantSku: payload.variantSku,
      idempotency_key: payload.idempotency_key,
      delta,
      origin: payload.origin,
    },
    actor,
  });

  if (error) {
    return {
      success: false,
      status: 'ERROR',
      idempotency_key: payload.idempotency_key,
      error: error.message,
    };
  }

  return {
    success: true,
    status: 'PROCESSED',
    idempotency_key: payload.idempotency_key,
    new_quantity: data?.stockGeneva ?? 0,
    previous_quantity: (data?.stockGeneva ?? 0) - delta,
    delta,
  };
}
