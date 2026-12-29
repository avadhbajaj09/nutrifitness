import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { z } from 'zod';
import { stripe } from '@/lib/stripe';
import {
  attachStripeSessionToEntitlement,
  createPendingCoachEntitlement,
  type CoachPlanType,
} from '@/lib/coach/entitlements';

export const runtime = 'nodejs';

const CoachCheckoutSchema = z.object({
  planType: z.enum(['premium_30d', 'coaching_monthly']),
  locale: z.enum(['fr', 'en', 'de', 'it']).default('fr'),
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z.string().trim().email().max(180),
  goal: z.enum(['muscle', 'weight', 'well']).default('muscle'),
  diet: z.enum(['classic', 'veg', 'plant']).default('classic'),
  supplements: z.enum(['none', 'more']).default('none'),
  targetKcal: z.number().min(1200).max(5500).nullable().optional(),
  budgetLevel: z.enum(['economique', 'equilibre', 'confort']).default('equilibre'),
  excludedFoods: z.string().trim().max(300).optional(),
  preferredPrep: z.string().trim().max(200).optional(),
  consentAccepted: z.literal(true),
});

function resolveOrigin(req: Request): string {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') || (host?.includes('localhost') || host?.startsWith('127.') ? 'http' : 'https');
  if (host) return `${proto}://${host}`;
  return process.env.NEXT_PUBLIC_SITE_URL || 'https://nutrifitness.ch';
}

export async function POST(req: Request) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: 'Stripe n’est pas configuré sur le serveur.' }, { status: 500 });
    }

    const raw = await req.json();
    const parsed = CoachCheckoutSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Veuillez renseigner votre nom, e-mail et accepter les conditions.' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const planType: CoachPlanType = data.planType;
    const amountChf = planType === 'coaching_monthly' ? 99 : 39;
    const orderNumber = `NFC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    await createPendingCoachEntitlement({
      orderNumber,
      planType,
      locale: data.locale,
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      amountChf,
      preferences: {
        goal: data.goal,
        diet: data.diet,
        supplements: data.supplements,
        targetKcal: data.targetKcal ?? null,
        budgetLevel: data.budgetLevel,
        excludedFoods: data.excludedFoods || '',
        preferredPrep: data.preferredPrep || '',
      },
      consentAccepted: true,
    });

    const baseUrl = resolveOrigin(req);
    const langPath = data.locale === 'fr' ? '' : `${data.locale}/`;
    const successUrl = `${baseUrl}/coach/${langPath}?coach_session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${baseUrl}/coach/${langPath}?coach_canceled=true#offers`;

    const configuredPriceId =
      planType === 'coaching_monthly'
        ? process.env.COACH_STRIPE_SUBSCRIPTION_PRICE_ID
        : process.env.COACH_PREMIUM_PRICE_ID;

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = configuredPriceId
      ? [{ price: configuredPriceId, quantity: 1 }]
      : [
          planType === 'coaching_monthly'
            ? {
                price_data: {
                  currency: 'chf',
                  unit_amount: 9900,
                  recurring: { interval: 'month' },
                  product_data: {
                    name: 'NutriFit Coach — Coaching Individuel',
                    description: 'Programme personnalisé 30 jours + 4 bilans hebdomadaires et ajustements validés',
                  },
                },
                quantity: 1,
              }
            : {
                price_data: {
                  currency: 'chf',
                  unit_amount: 3900,
                  product_data: {
                    name: 'NutriFit Coach — Programme Premium 30 jours (PDF)',
                    description: '30 journées détaillées, macros, liste de courses et préférences alimentaires',
                  },
                },
                quantity: 1,
              },
        ];

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: planType === 'coaching_monthly' ? 'subscription' : 'payment',
      customer_email: data.customerEmail,
      client_reference_id: orderNumber,
      line_items: lineItems,
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        coach_order: 'true',
        coach_plan_type: planType,
        coach_locale: data.locale,
        order_number: orderNumber,
        customer_name: data.customerName,
        customer_email: data.customerEmail,
      },
      // TWINT supported on one-time CHF checkout; subscriptions use Card / Apple Pay / Google Pay
      payment_method_options:
        planType === 'coaching_monthly'
          ? { card: { request_three_d_secure: 'automatic' } }
          : { card: { request_three_d_secure: 'automatic' }, twint: {} },
    };

    const session = await stripe.checkout.sessions.create(sessionParams);
    await attachStripeSessionToEntitlement(orderNumber, session.id);

    return NextResponse.json({
      success: true,
      sessionId: session.id,
      orderNumber,
      url: session.url,
    });
  } catch (err: any) {
    console.error('[Coach Checkout Error]', err?.message);
    return NextResponse.json(
      { error: err?.message || 'Impossible de lancer le paiement Stripe.' },
      { status: 500 }
    );
  }
}
