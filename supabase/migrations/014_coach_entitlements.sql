-- Migration 014: NutriFit Coach Paid Entitlements & Coaching Portal (Steps 4 & 5)
-- Additive-only migration: never alters existing store orders, products, or inventory tables.

CREATE TABLE IF NOT EXISTS public.coach_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL,
  plan_type TEXT NOT NULL CHECK (plan_type IN ('premium_30d', 'coaching_monthly')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'past_due', 'canceled', 'refunded', 'deleted')),
  locale TEXT NOT NULL DEFAULT 'fr' CHECK (locale IN ('fr', 'en', 'de', 'it')),
  customer_name TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  stripe_customer_id TEXT,
  stripe_session_id TEXT UNIQUE,
  stripe_payment_intent_id TEXT,
  stripe_subscription_id TEXT,
  amount_chf NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CHF',
  consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  consent_accepted_at TIMESTAMPTZ,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  review_notes JSONB NOT NULL DEFAULT '{}'::jsonb,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS coach_entitlements_email_idx ON public.coach_entitlements (LOWER(customer_email));
CREATE INDEX IF NOT EXISTS coach_entitlements_sub_idx ON public.coach_entitlements (stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS coach_entitlements_pi_idx ON public.coach_entitlements (stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.coach_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entitlement_id UUID NOT NULL REFERENCES public.coach_entitlements(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL CHECK (week_number BETWEEN 1 AND 52),
  notes TEXT NOT NULL DEFAULT '',
  adherence_score INTEGER CHECK (adherence_score BETWEEN 1 AND 10),
  energy_score INTEGER CHECK (energy_score BETWEEN 1 AND 10),
  coach_draft TEXT NOT NULL DEFAULT '',
  coach_reply TEXT NOT NULL DEFAULT '',
  coach_approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (entitlement_id, week_number)
);

CREATE INDEX IF NOT EXISTS coach_checkins_entitlement_idx ON public.coach_checkins (entitlement_id, week_number);
