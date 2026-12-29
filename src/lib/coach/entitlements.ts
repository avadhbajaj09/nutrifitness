import crypto from 'node:crypto';
import type Stripe from 'stripe';
import { getPgPool } from '@/lib/pg-pool';
import { sendResendEmail } from '@/lib/email/resend';
import type { CoachLocale } from './foods';
import type { CoachDiet, CoachGoal, CoachSupplementPref } from './calculator';

export type CoachPlanType = 'premium_30d' | 'coaching_monthly';
export type CoachEntitlementStatus = 'pending' | 'active' | 'past_due' | 'canceled' | 'refunded' | 'deleted';

export interface CoachPreferencesPayload {
  goal: CoachGoal;
  diet: CoachDiet;
  supplements: CoachSupplementPref;
  targetKcal: number | null;
  budgetLevel?: 'economique' | 'equilibre' | 'confort';
  excludedFoods?: string;
  preferredPrep?: string;
}

export interface CoachEntitlementRecord {
  id: string;
  order_number: string;
  plan_type: CoachPlanType;
  status: CoachEntitlementStatus;
  locale: CoachLocale;
  customer_name: string;
  customer_email: string;
  stripe_customer_id: string | null;
  stripe_session_id: string | null;
  stripe_payment_intent_id: string | null;
  stripe_subscription_id: string | null;
  amount_chf: number;
  currency: string;
  consent_accepted: boolean;
  preferences: CoachPreferencesPayload;
  review_notes: Record<string, unknown>;
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
}

export interface SignedCoachTokenPayload {
  eid: string;
  ord: string;
  plan: CoachPlanType;
  exp: number;
}

function getSigningSecret(): string {
  if (process.env.COACH_ACCESS_TOKEN_SECRET?.trim()) {
    return process.env.COACH_ACCESS_TOKEN_SECRET.trim();
  }
  const fallbackSeed = process.env.STRIPE_WEBHOOK_SECRET || process.env.STRIPE_SECRET_KEY || 'nutrifit-coach-dev-secret';
  return crypto.createHash('sha256').update(`coach-hmac:${fallbackSeed}`).digest('hex');
}

export function signCoachToken(payload: Omit<SignedCoachTokenPayload, 'exp'>, ttlDays = 400): string {
  const full: SignedCoachTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlDays * 86400,
  };
  const bodyB64 = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(bodyB64).digest('base64url');
  return `${bodyB64}.${sig}`;
}

export function verifyCoachToken(token: string): SignedCoachTokenPayload | null {
  try {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [bodyB64, sig] = token.split('.');
    if (!bodyB64 || !sig) return null;
    const expected = crypto.createHmac('sha256', getSigningSecret()).update(bodyB64).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8')) as SignedCoachTokenPayload;
    if (!parsed.eid || !parsed.ord || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getCoachEntitlementByToken(token: string): Promise<CoachEntitlementRecord | null> {
  const payload = verifyCoachToken(token);
  if (!payload) return null;
  const pool = getPgPool();
  const { rows } = await pool.query(
    `SELECT * FROM public.coach_entitlements WHERE id = $1 AND order_number = $2 LIMIT 1`,
    [payload.eid, payload.ord]
  );
  const rec = rows[0] as CoachEntitlementRecord | undefined;
  if (!rec || rec.status !== 'active') return null;
  return rec;
}

export async function getCoachEntitlementBySessionOrOrder(
  sessionId: string | null,
  orderNumber: string | null
): Promise<CoachEntitlementRecord | null> {
  const pool = getPgPool();
  if (sessionId) {
    const { rows } = await pool.query(
      `SELECT * FROM public.coach_entitlements WHERE stripe_session_id = $1 LIMIT 1`,
      [sessionId]
    );
    if (rows[0]) return rows[0] as CoachEntitlementRecord;
  }
  if (orderNumber) {
    const { rows } = await pool.query(
      `SELECT * FROM public.coach_entitlements WHERE order_number = $1 LIMIT 1`,
      [orderNumber]
    );
    if (rows[0]) return rows[0] as CoachEntitlementRecord;
  }
  return null;
}

export async function createPendingCoachEntitlement(input: {
  orderNumber: string;
  planType: CoachPlanType;
  locale: CoachLocale;
  customerName: string;
  customerEmail: string;
  amountChf: number;
  preferences: CoachPreferencesPayload;
  consentAccepted: boolean;
}): Promise<CoachEntitlementRecord> {
  const pool = getPgPool();
  const { rows } = await pool.query(
    `INSERT INTO public.coach_entitlements (
      order_number, plan_type, status, locale, customer_name, customer_email,
      amount_chf, currency, consent_accepted, consent_accepted_at, preferences
    ) VALUES ($1, $2, 'pending', $3, $4, $5, $6, 'CHF', $7, NOW(), $8::jsonb)
    RETURNING *`,
    [
      input.orderNumber,
      input.planType,
      input.locale,
      input.customerName,
      input.customerEmail,
      input.amountChf,
      input.consentAccepted,
      JSON.stringify(input.preferences),
    ]
  );
  return rows[0] as CoachEntitlementRecord;
}

export async function attachStripeSessionToEntitlement(orderNumber: string, sessionId: string): Promise<void> {
  const pool = getPgPool();
  await pool.query(
    `UPDATE public.coach_entitlements SET stripe_session_id = $2, updated_at = NOW() WHERE order_number = $1`,
    [orderNumber, sessionId]
  );
}

export async function activateCoachEntitlementFromSession(
  session: Stripe.Checkout.Session,
  originBaseUrl?: string
): Promise<{ entitlement: CoachEntitlementRecord | null; accessToken: string | null; justActivated: boolean }> {
  const meta = session.metadata || {};
  if (meta.coach_order !== 'true') {
    return { entitlement: null, accessToken: null, justActivated: false };
  }

  const orderNum = String(meta.order_number || session.client_reference_id || session.id);
  const planType = (meta.coach_plan_type === 'coaching_monthly' ? 'coaching_monthly' : 'premium_30d') as CoachPlanType;
  const localeRaw = String(meta.coach_locale || 'fr').toLowerCase();
  const locale = (['fr', 'en', 'de', 'it'].includes(localeRaw) ? localeRaw : 'fr') as CoachLocale;
  const email = session.customer_details?.email || session.customer_email || meta.customer_email || '';
  const name = session.customer_details?.name || meta.customer_name || 'Client NutriFit';
  const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id || null;
  const piId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || null;
  const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id || null;
  const amountChf = session.amount_total ? Math.round(session.amount_total) / 100 : planType === 'coaching_monthly' ? 99 : 39;

  // Server-side CHF & price enforcement safeguard
  if ((session.currency || 'chf').toLowerCase() !== 'chf') {
    throw new Error(`Invalid Coach currency: ${session.currency}`);
  }
  const expectedMin = planType === 'coaching_monthly' ? 99 : 39;
  if (amountChf + 0.01 < expectedMin) {
    throw new Error(`Underpaid Coach amount: CHF ${amountChf} < CHF ${expectedMin}`);
  }

  const pool = getPgPool();
  const existingRes = await pool.query(
    `SELECT * FROM public.coach_entitlements WHERE order_number = $1 OR stripe_session_id = $2 LIMIT 1`,
    [orderNum, session.id]
  );
  const existing = existingRes.rows[0] as CoachEntitlementRecord | undefined;

  // Never reactivate a refunded or user-deleted entitlement
  if (existing && (existing.status === 'refunded' || existing.status === 'deleted')) {
    return { entitlement: existing, accessToken: null, justActivated: false };
  }

  let entitlement: CoachEntitlementRecord;
  let justActivated = false;

  if (existing) {
    justActivated = existing.status !== 'active';
    const upd = await pool.query(
      `UPDATE public.coach_entitlements
       SET status = CASE WHEN status IN ('refunded', 'deleted') THEN status ELSE 'active' END,
           customer_name = COALESCE(NULLIF($2, ''), customer_name),
           customer_email = COALESCE(NULLIF($3, ''), customer_email),
           stripe_customer_id = COALESCE($4, stripe_customer_id),
           stripe_session_id = COALESCE($5, stripe_session_id),
           stripe_payment_intent_id = COALESCE($6, stripe_payment_intent_id),
           stripe_subscription_id = COALESCE($7, stripe_subscription_id),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [existing.id, name, email, customerId, session.id, piId, subId]
    );
    entitlement = upd.rows[0] as CoachEntitlementRecord;
  } else {
    justActivated = true;
    const ins = await pool.query(
      `INSERT INTO public.coach_entitlements (
        order_number, plan_type, status, locale, customer_name, customer_email,
        stripe_customer_id, stripe_session_id, stripe_payment_intent_id, stripe_subscription_id,
        amount_chf, currency, consent_accepted, consent_accepted_at, preferences
      ) VALUES ($1, $2, 'active', $3, $4, $5, $6, $7, $8, $9, $10, 'CHF', true, NOW(), $11::jsonb)
      RETURNING *`,
      [
        orderNum,
        planType,
        locale,
        name,
        email,
        customerId,
        session.id,
        piId,
        subId,
        amountChf,
        JSON.stringify({ goal: 'muscle', diet: 'classic', supplements: 'none', targetKcal: null }),
      ]
    );
    entitlement = ins.rows[0] as CoachEntitlementRecord;
  }

  const accessToken = signCoachToken({
    eid: entitlement.id,
    ord: entitlement.order_number,
    plan: entitlement.plan_type,
  });

  if (justActivated && email) {
    const base = originBaseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://nutrifitness.ch';
    const langPrefix = locale === 'fr' ? '' : `${locale}/`;
    const accessUrl = `${base}/coach/${langPrefix}?coach_access=${encodeURIComponent(accessToken)}`;
    const planLabel = planType === 'coaching_monthly' ? 'Coaching Individuel (CHF 99/mois)' : 'Guide Premium 30 jours (CHF 39)';
    sendResendEmail({
      to: email,
      subject: `NutriFit Coach — Votre accès ${planLabel} (#${entitlement.order_number})`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:auto;padding:24px;background:#101416;color:#f3f5f6;border-radius:12px;">
          <h2 style="color:#27e5a7;margin-top:0;">Merci ${name} !</h2>
          <p>Votre paiement pour <strong>${planLabel}</strong> (${entitlement.currency} ${Number(entitlement.amount_chf).toFixed(2)}) est confirmé.</p>
          <p style="margin:24px 0;">
            <a href="${accessUrl}" style="background:#27e5a7;color:#081c16;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700;display:inline-block;">
              Ouvrir mon espace NutriFit Coach →
            </a>
          </p>
          <p style="font-size:13px;color:#aebabc;">Référence : ${entitlement.order_number}</p>
          <hr style="border:0;border-top:1px solid #263134;margin:20px 0;"/>
          <p style="font-size:12px;color:#aebabc;">NutriFit • 34 rue des Pâquis, 1201 Genève • nutrifitness.ch</p>
        </div>
      `,
    }).catch((err) => console.warn('[Coach Email] Failed to dispatch access email:', err));
  }

  return { entitlement, accessToken, justActivated };
}

export async function revokeCoachEntitlementByPaymentIntent(piId: string, newStatus: 'refunded' | 'canceled' = 'refunded'): Promise<void> {
  if (!piId) return;
  const pool = getPgPool();
  await pool.query(
    `UPDATE public.coach_entitlements SET status = $2, updated_at = NOW() WHERE stripe_payment_intent_id = $1 AND status <> 'deleted'`,
    [piId, newStatus]
  );
}

export async function syncCoachSubscriptionStatus(
  subscriptionId: string,
  stripeStatus: string,
  periodEndUnix?: number | null
): Promise<void> {
  if (!subscriptionId) return;
  const pool = getPgPool();
  let mapped: CoachEntitlementStatus = 'active';
  if (['canceled', 'unpaid', 'incomplete_expired'].includes(stripeStatus)) mapped = 'canceled';
  else if (['past_due', 'incomplete'].includes(stripeStatus)) mapped = 'past_due';

  const periodEndIso = periodEndUnix ? new Date(periodEndUnix * 1000).toISOString() : null;
  await pool.query(
    `UPDATE public.coach_entitlements
     SET status = CASE WHEN status IN ('refunded', 'deleted') THEN status ELSE $2 END,
         current_period_end = COALESCE($3::timestamptz, current_period_end),
         updated_at = NOW()
     WHERE stripe_subscription_id = $1`,
    [subscriptionId, mapped, periodEndIso]
  );
}
