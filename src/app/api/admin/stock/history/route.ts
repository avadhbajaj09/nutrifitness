import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const origin = searchParams.get('origin'); // 'GENEVA' | 'PORTUGAL' | 'all'
    const reason = searchParams.get('reason'); // 'ONLINE_SALE' | 'POS_SALE' | 'ORDER_CANCELLED' | 'MANUAL_ADJUSTMENT' | 'all'
    const search = (searchParams.get('search') || '').trim().toLowerCase();
    const limit = Math.max(1, Math.min(500, parseInt(searchParams.get('limit') || '100', 10)));
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const offset = (page - 1) * limit;

    const supabase = getAdminSupabase();

    // 1. Fetch entries from inventory_ledger (or fallback to stock_change_log)
    let query = supabase
      .from('inventory_ledger')
      .select(`
        id, transaction_id, product_id, variant_id, origin_id, delta,
        previous_quantity, new_quantity, reason, reference_type, reference_id,
        actor, created_at,
        products (id, name, sku, slug),
        product_variants (id, sku, attribute_name, attribute_value)
      `, { count: 'exact' });

    if (origin && origin !== 'all') {
      query = query.eq('origin_id', origin);
    }
    if (reason && reason !== 'all') {
      query = query.eq('reason', reason);
    }

    query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);

    let { data: ledgerEntries, count, error } = await query;

    // Fallback: If inventory_ledger has 0 records or is not yet populated, read stock_change_log
    if (error || !ledgerEntries || ledgerEntries.length === 0) {
      let logQuery = supabase
        .from('stock_change_log')
        .select(`
          id, product_id, variant_id, origin_id, old_quantity, new_quantity,
          actor, source, changed_at, transaction_id,
          products (id, name, sku, slug),
          product_variants (id, sku, attribute_name, attribute_value)
        `, { count: 'exact' })
        .order('changed_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (origin && origin !== 'all') {
        logQuery = logQuery.eq('origin_id', origin);
      }

      const { data: logs, count: logCount } = await logQuery;
      count = logCount || 0;
      ledgerEntries = (logs || []).map((l: any) => ({
        id: l.id,
        transaction_id: `LOG-${l.transaction_id || l.id.slice(0, 8)}`,
        product_id: l.product_id,
        variant_id: l.variant_id,
        origin_id: l.origin_id,
        delta: (l.new_quantity ?? 0) - (l.old_quantity ?? 0),
        previous_quantity: l.old_quantity ?? 0,
        new_quantity: l.new_quantity ?? 0,
        reason: l.source === 'admin_patch' ? 'POS_SALE' : (l.source?.toUpperCase() || 'MANUAL_ADJUSTMENT'),
        reference_type: 'MANUAL',
        reference_id: l.transaction_id ? `TX-${l.transaction_id}` : 'DB_LOG',
        actor: l.actor || 'system',
        created_at: l.changed_at,
        products: l.products,
        product_variants: l.product_variants,
      }));
    }

    // Client-side text filter if search provided
    let filtered = ledgerEntries || [];
    if (search) {
      filtered = filtered.filter((row: any) => {
        const pName = (row.products?.name || '').toLowerCase();
        const pSku = (row.products?.sku || '').toLowerCase();
        const vVal = (row.product_variants?.attribute_value || '').toLowerCase();
        const vSku = (row.product_variants?.sku || '').toLowerCase();
        const refId = (row.reference_id || '').toLowerCase();
        return pName.includes(search) || pSku.includes(search) || vVal.includes(search) || vSku.includes(search) || refId.includes(search);
      });
    }

    // 2. Discrepancy Health Check Alert Summary
    let discrepanciesCount = 0;
    try {
      const { data: discProds } = await supabase
        .from('products')
        .select(`
          id, name, sku, stock_geneva, stock_portugal,
          product_stock (quantity, origin_id, variant_id, is_active)
        `)
        .is('deleted_at', null)
        .limit(200);

      if (discProds) {
        for (const p of discProds) {
          const stocks = p.product_stock || [];
          const genStock = stocks.filter((s: any) => s.origin_id === 'GENEVA' && s.is_active);
          const genSum = genStock.reduce((acc: number, s: any) => acc + (Number(s.quantity) || 0), 0);
          if (Math.abs(Number(p.stock_geneva || 0) - genSum) > 0) {
            discrepanciesCount++;
          }
        }
      }
    } catch {}

    return NextResponse.json({
      success: true,
      count: count || filtered.length,
      page,
      limit,
      discrepanciesCount,
      history: filtered.map((row: any) => ({
        id: row.id,
        transactionId: row.transaction_id,
        productId: row.product_id,
        productName: row.products?.name || 'Produit',
        productSku: row.products?.sku || '',
        variantId: row.variant_id,
        variantName: row.product_variants?.attribute_value || '',
        variantSku: row.product_variants?.sku || '',
        origin: row.origin_id,
        delta: row.delta,
        previousQuantity: row.previous_quantity,
        newQuantity: row.new_quantity,
        reason: row.reason,
        referenceType: row.reference_type,
        referenceId: row.reference_id,
        actor: row.actor,
        createdAt: row.created_at,
      })),
    });
  } catch (err: any) {
    console.error('[Stock History API error]:', err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
