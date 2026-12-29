import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getCoachEntitlementByToken } from '@/lib/coach/entitlements';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const { token } = await req.json();
    const entitlement = await getCoachEntitlementByToken(String(token || '').trim());
    if (!entitlement || !entitlement.stripe_customer_id) {
      return NextResponse.json(
        { error: 'Aucun portail Stripe client associé à cet accès.' },
        { status: 404 }
      );
    }

    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    const proto = req.headers.get('x-forwarded-proto') || (host?.includes('localhost') ? 'http' : 'https');
    const base = host ? `${proto}://${host}` : process.env.NEXT_PUBLIC_SITE_URL || 'https://nutrifitness.ch';
    const langPrefix = entitlement.locale === 'fr' ? '' : `${entitlement.locale}/`;

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: entitlement.stripe_customer_id,
      return_url: `${base}/coach/${langPrefix}?coach_access=${encodeURIComponent(token)}`,
    });

    return NextResponse.json({ success: true, url: portalSession.url });
  } catch (err: any) {
    console.error('[Coach Billing Portal Error]', err?.message);
    return NextResponse.json(
      { error: err?.message || 'Impossible d’ouvrir le portail de facturation.' },
      { status: 500 }
    );
  }
}
