import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getPgPool } from '@/lib/pg-pool';
import {
  activateCoachEntitlementFromSession,
  getCoachEntitlementByToken,
  signCoachToken,
} from '@/lib/coach/entitlements';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('session_id')?.trim() || '';
    const token = searchParams.get('token')?.trim() || '';

    let entitlement = token ? await getCoachEntitlementByToken(token) : null;
    let activeToken: string | null = entitlement ? token : null;

    if (!entitlement && sessionId) {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session && session.metadata?.coach_order === 'true' && session.payment_status === 'paid') {
        const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
        const proto = req.headers.get('x-forwarded-proto') || (host?.includes('localhost') ? 'http' : 'https');
        const base = host ? `${proto}://${host}` : undefined;
        const activated = await activateCoachEntitlementFromSession(session, base);
        entitlement = activated.entitlement;
        activeToken = activated.accessToken;
      }
    }

    if (!entitlement || entitlement.status !== 'active' || !activeToken) {
      return NextResponse.json({ active: false }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    }

    const pool = getPgPool();
    const { rows: checkins } =
      entitlement.plan_type === 'coaching_monthly'
        ? await pool.query(
            `SELECT week_number, notes, adherence_score, energy_score, coach_reply, coach_approved, approved_at, updated_at
             FROM public.coach_checkins WHERE entitlement_id = $1 ORDER BY week_number ASC`,
            [entitlement.id]
          )
        : { rows: [] };

    const freshToken =
      activeToken ||
      signCoachToken({
        eid: entitlement.id,
        ord: entitlement.order_number,
        plan: entitlement.plan_type,
      });

    return NextResponse.json(
      {
        active: true,
        token: freshToken,
        orderNumber: entitlement.order_number,
        planType: entitlement.plan_type,
        locale: entitlement.locale,
        customerName: entitlement.customer_name,
        amountChf: Number(entitlement.amount_chf),
        preferences: entitlement.preferences,
        currentPeriodEnd: entitlement.current_period_end,
        checkins,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    console.error('[Coach Access Error]', err?.message);
    return NextResponse.json({ error: 'Accès non vérifié' }, { status: 500 });
  }
}
