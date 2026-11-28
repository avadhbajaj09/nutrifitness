import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { executeInventoryTransaction } from '@/lib/inventory/transaction';
import { sendOrderNotificationToAdmin, sendOrderConfirmationToCustomer } from '@/lib/email/resend';
import fs from 'fs';
import path from 'path';

// Local cache / fallback store for resilience
declare global {
  // eslint-disable-next-line no-var
  var __nutrifitness_orders__: any[] | undefined;
}

const TMP_FILE = path.join('/tmp', 'nutrifitness_orders.json');

function loadLocalOrders(): any[] {
  try {
    if (fs.existsSync(TMP_FILE)) {
      const data = fs.readFileSync(TMP_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalOrders(orders: any[]) {
  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(orders), 'utf-8');
  } catch {
    // ignore
  }
}

// Convert Supabase database row to PosSaleRecord format
function supabaseRowToSaleRecord(row: any): any {
  const addr = (row.shipping_address && typeof row.shipping_address === 'object') ? row.shipping_address : {};
  const isPos = (row.order_number || '').startsWith('TKT-') || (row.order_number || '').startsWith('POS-');
  const total = Number(row.total_amount) || 0;
  const vatEst = addr.vatAmount !== undefined ? Number(addr.vatAmount) : (total * 0.026) / 1.026;

  const rawPayment = (row.payment_method || 'twint').toLowerCase();
  const paymentMethod = rawPayment === 'twint' ? 'twint'
    : (rawPayment === 'cash' || rawPayment === 'cash_chf') ? 'cash_chf'
    : rawPayment === 'cash_eur' ? 'cash_eur'
    : rawPayment === 'invoice' ? 'invoice'
    : 'card';

  const fulfilledBy = row.fulfilled_by || addr.fulfilled_by || undefined;
  const fulfillmentOrigin = row.fulfillment_origin || addr.fulfillment_origin || undefined;

  return {
    id: row.id,
    ticketNumber: row.order_number || `NF-${row.id.slice(0, 8)}`,
    timestamp: row.created_at || new Date().toISOString(),
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: addr.subtotal !== undefined ? Number(addr.subtotal) : total,
    discountPercent: Number(addr.discountPercent) || 0,
    discountAmount: Number(addr.discountAmount) || 0,
    vatAmount: vatEst,
    total: total,
    amountReceived: total,
    paymentMethod,
    paymentDetails: {
      reference: addr.reference || `${row.payment_method?.toUpperCase() || 'PAY'}-${row.order_number}`,
      cardType: addr.cardType,
      cashReceived: addr.cashReceived,
      changeGiven: addr.changeGiven,
      notes: addr.notes || `Commande synchronisée via Supabase (${row.currency || 'CHF'})`
    },
    seller: addr.seller || (isPos ? 'Boutique Genève (Caisse POS)' : 'Site Web Public (nutrifitness.ch)'),
    client: {
      name: row.customer_name || addr.name || 'Client',
      phone: row.customer_phone || addr.phone || '',
      email: row.customer_email || addr.email || '',
      address: addr.address || addr.street || '',
      street: addr.street || addr.address || '',
      city: addr.city || '',
      postalCode: addr.postalCode || addr.postal_code || addr.zip || '',
      country: addr.country || 'Suisse'
    },
    shipping: {
      method: addr.shippingMethod || (isPos ? 'store_pickup' : 'post_priority'),
      label: addr.shippingLabel || (isPos ? 'Retrait Boutique Genève' : 'PostPac Priority (La Poste Suisse 1-2 jours)'),
      cost: Number(addr.shippingCost) || 0,
      trackingNumber: row.tracking_number || addr.trackingNumber || undefined,
      carrier: addr.carrier || 'La Poste Suisse',
      fulfilled_by: fulfilledBy,
      fulfillment_origin: fulfillmentOrigin,
    },
    fulfilled_by: fulfilledBy,
    fulfillment_origin: fulfillmentOrigin,
    status: (['pending', 'in_processing', 'packed', 'shipped', 'delivered', 'cancelled'].includes(row.status))
      ? row.status
      : 'in_processing',
    clientName: row.customer_name || 'Client'
  };
}

// Convert PosSaleRecord or checkout payload to Supabase row format
function saleRecordToSupabaseRow(payload: any): any {
  const clientObj = payload.client || {};
  const clientName = clientObj.name || payload.clientName || 'Client';
  const clientPhone = clientObj.phone || payload.customerPhone || '';
  const clientEmail = clientObj.email || payload.customerEmail || '';

  const shippingObj = payload.shipping || {};
  const paymentDetails = payload.paymentDetails || {};

  return {
    order_number: payload.ticketNumber || `WEB-${Math.floor(100000 + Math.random() * 900000)}`,
    customer_name: clientName,
    customer_email: clientEmail,
    customer_phone: clientPhone,
    shipping_address: {
      address: clientObj.address || 'Rue des Pâquis 34',
      city: clientObj.city || 'Genève',
      postalCode: clientObj.postalCode || '1201',
      country: 'Suisse',
      shippingMethod: shippingObj.method || 'post_priority',
      shippingLabel: shippingObj.label || 'PostPac Priority (La Poste Suisse 1-2 jours)',
      shippingCost: Number(shippingObj.cost) || 0,
      notes: paymentDetails.notes || '',
      reference: paymentDetails.reference || '',
      cardType: paymentDetails.cardType || '',
      cashReceived: paymentDetails.cashReceived || 0,
      changeGiven: paymentDetails.changeGiven || 0,
      discountPercent: payload.discountPercent || 0,
      discountAmount: payload.discountAmount || 0,
      vatAmount: payload.vatAmount || 0,
      subtotal: payload.subtotal || 0,
      seller: payload.seller || 'Site Web Public (nutrifitness.ch)'
    },
    items: Array.isArray(payload.items) ? payload.items : [],
    total_amount: Number(payload.total) || 0,
    currency: 'CHF',
    payment_method: (payload.paymentMethod || 'TWINT').toUpperCase(),
    status: payload.status || 'in_processing'
  };
}

export async function GET(req: Request) {
  try {
    const supabase = getAdminSupabase();
    const { searchParams } = new URL(req.url);
    const includeAll = searchParams.get('include_all') === 'true' || searchParams.get('all') === 'true';

    let query = supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    // Exclude abandoned carts, payment failures, cancelled and unpaid pending carts from sales journal
    if (!includeAll) {
      query = query.not('status', 'in', '("abandoned","payment_failed","cancelled","pending")');
    }

    const { data, error } = await query;

    if (!error && Array.isArray(data)) {
      const mappedOrders = data.map(supabaseRowToSaleRecord);
      // Update local cache
      saveLocalOrders(mappedOrders);
      return NextResponse.json({
        orders: mappedOrders,
        supabaseConnected: true,
        count: mappedOrders.length
      });
    }

    console.warn('[Orders API] Supabase query returned error:', error);
  } catch (err: any) {
    console.error('[Orders API] Error fetching from Supabase:', err);
  }

  // Graceful fallback to local cache
  const localOrders = loadLocalOrders();
  return NextResponse.json({
    orders: localOrders,
    supabaseConnected: false,
    count: localOrders.length
  });
}

export async function POST(req: Request) {
  try {
    const newOrder = await req.json();
    if (!newOrder) {
      return NextResponse.json({ error: 'Commande invalide' }, { status: 400 });
    }

    const rowToInsert = saleRecordToSupabaseRow(newOrder);
    let insertedRecord = null;
    let isSupabaseOk = false;

    try {
      const supabase = getAdminSupabase();
      const { data, error } = await supabase
        .from('orders')
        .insert(rowToInsert)
        .select()
        .single();

      if (error) {
        console.error('[Orders API] Supabase insert failed:', error);
        return NextResponse.json({ error: 'Erreur lors de l’enregistrement de la commande en base: ' + error.message }, { status: 500 });
      }

      if (data) {
        insertedRecord = supabaseRowToSaleRecord(data);
        isSupabaseOk = true;
      }
    } catch (sbErr: any) {
      console.error('[Orders API] Supabase insert exception:', sbErr);
      return NextResponse.json({ error: 'Erreur serveur lors de l’enregistrement: ' + (sbErr?.message || '') }, { status: 500 });
    }

    // Save also locally for instant local availability
    const finalRecord = insertedRecord || {
      ...newOrder,
      id: newOrder.id || `order-${Date.now()}`
    };

    const currentOrders = loadLocalOrders();
    const exists = currentOrders.some((o: any) => o.ticketNumber === finalRecord.ticketNumber);
    if (!exists) {
      currentOrders.unshift(finalRecord);
      saveLocalOrders(currentOrders);
    }

    // Trigger transactional email notifications (Admin alert to Marco & Customer confirmation)
    try {
      const alreadySent = finalRecord?.shipping_address?.emails_sent || finalRecord?.shipping_address?.emails_sent_at;
      if (!alreadySent) {
        const mailResults = await Promise.allSettled([
          sendOrderNotificationToAdmin(finalRecord),
          sendOrderConfirmationToCustomer(finalRecord),
        ]);
        const adminSent = mailResults[0].status === 'fulfilled' && !!(mailResults[0].value as any)?.success;
        const customerSent = mailResults[1].status === 'fulfilled' && !!(mailResults[1].value as any)?.success;

        if (isSupabaseOk && finalRecord.ticketNumber) {
          try {
            const supabase = getAdminSupabase();
            const currentAddr = (finalRecord.shipping_address && typeof finalRecord.shipping_address === 'object') ? finalRecord.shipping_address : {};
            await supabase
              .from('orders')
              .update({
                shipping_address: {
                  ...currentAddr,
                  emails_sent: adminSent || customerSent,
                  emails_sent_at: new Date().toISOString(),
                  email_admin_status: adminSent ? 'sent' : (mailResults[0] as any)?.value?.error || 'failed',
                  email_customer_status: customerSent ? 'sent' : (mailResults[1] as any)?.value?.error || 'failed',
                }
              })
              .eq('order_number', finalRecord.ticketNumber);
          } catch {}
        }
      }
    } catch (emailErr) {
      console.error('[Orders API] Failed to dispatch email notifications:', emailErr);
    }

    return NextResponse.json({
      success: true,
      order: finalRecord,
      supabaseConnected: isSupabaseOk
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Erreur serveur' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, status, caller } = body;
    if (!id || !status) {
      return NextResponse.json({ error: 'Données manquantes' }, { status: 400 });
    }

    const supabase = getAdminSupabase();

    let existingOrder: any = null;
    try {
      let checkRes = await supabase.from('orders').select('id, order_number, status, items, currency, fulfilled_by, shipping_address').eq('order_number', id);
      existingOrder = checkRes.data?.[0];
      if (!existingOrder && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        const byId = await supabase.from('orders').select('id, order_number, status, items, currency, fulfilled_by, shipping_address').eq('id', id);
        existingOrder = byId.data?.[0];
      }

      if (existingOrder) {
        const addr = (existingOrder.shipping_address && typeof existingOrder.shipping_address === 'object') ? existingOrder.shipping_address : {};
        const isOmarOrder = existingOrder.fulfilled_by === 'omar' || addr.fulfilled_by === 'omar';
        if (isOmarOrder && caller !== 'omar') {
          return NextResponse.json({
            error: "This order is fulfilled by Omar's Portugal team. Marco's team cannot modify its status.",
            isOmarOrder: true,
          }, { status: 403 });
        }
      }
    } catch (checkErr) {
      console.warn('[Orders API] Omar fulfillment check notice:', checkErr);
    }

    // SAFE RESTOCK ON CANCELLATION & RETURN:
    // 1. Unshipped orders ('in_processing', 'packed'): Goods are still physically in warehouse. Automatic restock is safe.
    // 2. Dispatched orders ('shipped', 'delivered'): Financial refund / cancellation MUST NEVER automatically restock.
    //    Strictly requires verified physical goods return confirmation (body.physical_return_confirmed === true).
    const isUnshipped = existingOrder && ['in_processing', 'packed'].includes(existingOrder.status);
    const isDispatched = existingOrder && ['shipped', 'delivered'].includes(existingOrder.status);
    const hasPhysicalConfirmation = Boolean(body.physical_return_confirmed);

    const shouldRestock = existingOrder && (
      (status === 'cancelled' && isUnshipped && existingOrder.status !== 'cancelled') ||
      (hasPhysicalConfirmation && (status === 'cancelled' || isDispatched))
    );

    if (shouldRestock && Array.isArray(existingOrder.items) && existingOrder.items.length > 0) {
      const isSwiss = existingOrder.currency === 'CHF';
      const restockReason = hasPhysicalConfirmation ? 'REFUND_RESTOCK' : 'ORDER_CANCELLED';
      const keyPrefix = hasPhysicalConfirmation ? 'RESTOCK_RETURN' : 'RESTOCK_CANCEL';

      for (const it of existingOrder.items) {
        try {
          const rawId = String(it.id || it.productId || '').trim();
          const origin = it.shippingOrigin === 'portugal' ? 'PORTUGAL' : it.shippingOrigin === 'switzerland' ? 'GENEVA' : isSwiss ? 'GENEVA' : 'PORTUGAL';
          const cleanVariantId = (it.variantId && !String(it.variantId).startsWith('var-') && it.variantId !== it.productId)
            ? String(it.variantId)
            : undefined;

          await executeInventoryTransaction({
            idempotency_key: `${keyPrefix}:${existingOrder.order_number}:${rawId}:${cleanVariantId || it.sku || 'base'}`,
            productId: rawId,
            variantId: cleanVariantId,
            variantSku: it.sku || undefined,
            origin,
            action: 'RESTOCK',
            quantity: Math.max(1, Number(it.quantity || 1)),
            reason: restockReason,
            reference_type: hasPhysicalConfirmation ? 'RETURN' : 'ADMIN_ORDER',
            reference_id: existingOrder.order_number,
            actor: caller || (hasPhysicalConfirmation ? 'staff_physical_return' : 'staff_cancellation'),
          }, caller || (hasPhysicalConfirmation ? 'staff_physical_return' : 'staff_cancellation'));
        } catch (restockErr) {
          console.warn('[Orders API] Cancellation restock error for item:', it, restockErr);
        }
      }
    } else if (status === 'cancelled' && isDispatched && !hasPhysicalConfirmation) {
      console.log(`[Orders API] Order #${existingOrder?.order_number} cancelled post-dispatch. Inventory was NOT restocked because physical return was not confirmed.`);
    }

    let isSupabaseOk = false;
    try {
      // Try updating by order_number first (e.g. WEB-882049, TKT-1001)
      const resByNum = await supabase
        .from('orders')
        .update({ status })
        .eq('order_number', id)
        .select();

      if (resByNum.data && resByNum.data.length > 0) {
        isSupabaseOk = true;
      } else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        // If id is UUID
        const resById = await supabase
          .from('orders')
          .update({ status })
          .eq('id', id)
          .select();
        if (resById.data && resById.data.length > 0) {
          isSupabaseOk = true;
        }
      }
    } catch (sbErr) {
      console.error('[Orders API] Supabase update status failed:', sbErr);
    }

    // Also update local cache
    const currentOrders = loadLocalOrders();
    const idx = currentOrders.findIndex((o: any) => o.id === id || o.ticketNumber === id);
    if (idx >= 0) {
      currentOrders[idx].status = status;
      saveLocalOrders(currentOrders);
    }

    return NextResponse.json({ success: true, supabaseConnected: isSupabaseOk });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Erreur serveur' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const all = searchParams.get('all');

    const supabase = getAdminSupabase();

    if (all === 'true') {
      try {
        await supabase.from('orders').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      } catch (err) {
        console.error('Supabase bulk delete error:', err);
      }
      saveLocalOrders([]);
      return NextResponse.json({ success: true, message: 'All orders cleared.' });
    }

    if (!id) {
      return NextResponse.json({ error: 'Missing order id parameter' }, { status: 400 });
    }

    try {
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        await supabase.from('orders').delete().eq('id', id);
      } else {
        await supabase.from('orders').delete().eq('order_number', id);
      }
    } catch (err) {
      console.error('Supabase delete error:', err);
    }

    const current = loadLocalOrders();
    const filtered = current.filter((o: any) => o.id !== id && o.ticketNumber !== id);
    saveLocalOrders(filtered);

    return NextResponse.json({ success: true, message: `Order ${id} deleted.` });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Erreur serveur' }, { status: 500 });
  }
}

