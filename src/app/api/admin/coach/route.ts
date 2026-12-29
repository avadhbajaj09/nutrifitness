import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPgPool } from '@/lib/pg-pool';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorizedAdmin(req: Request): boolean {
  const configured = process.env.ADMIN_REVALIDATE_SECRET?.trim();
  if (!configured) return false;
  const provided =
    req.headers.get('x-admin-secret')?.trim() ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
    '';
  if (!provided || provided.length !== configured.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(configured));
  } catch {
    return false;
  }
}

const ApproveSchema = z.object({
  entitlementId: z.string().uuid(),
  weekNumber: z.number().int().min(1).max(4),
  coachDraft: z.string().trim().max(3000).optional(),
  coachReply: z.string().trim().max(3000),
  approve: z.boolean().default(true),
});

export async function GET(req: Request) {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json({ error: 'Accès admin refusé.' }, { status: 401 });
  }
  const pool = getPgPool();
  const { rows: entitlements } = await pool.query(
    `SELECT id, order_number, plan_type, status, locale, customer_name, customer_email, amount_chf, preferences, current_period_end, created_at
     FROM public.coach_entitlements ORDER BY created_at DESC LIMIT 100`
  );
  const { rows: checkins } = await pool.query(
    `SELECT entitlement_id, week_number, notes, adherence_score, energy_score, coach_draft, coach_reply, coach_approved, approved_at, updated_at
     FROM public.coach_checkins ORDER BY updated_at DESC LIMIT 200`
  );
  return NextResponse.json({ entitlements, checkins }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json({ error: 'Accès admin refusé.' }, { status: 401 });
  }
  const parsed = ApproveSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Charge utile invalide.' }, { status: 400 });
  }
  const { entitlementId, weekNumber, coachDraft, coachReply, approve } = parsed.data;
  const pool = getPgPool();
  const { rows } = await pool.query(
    `INSERT INTO public.coach_checkins (entitlement_id, week_number, coach_draft, coach_reply, coach_approved, approved_at)
     VALUES ($1, $2, $3, $4, $5, CASE WHEN $5 THEN NOW() ELSE NULL END)
     ON CONFLICT (entitlement_id, week_number)
     DO UPDATE SET coach_draft = COALESCE(NULLIF($3, ''), public.coach_checkins.coach_draft),
                   coach_reply = $4,
                   coach_approved = $5,
                   approved_at = CASE WHEN $5 THEN NOW() ELSE public.coach_checkins.approved_at END,
                   updated_at = NOW()
     RETURNING *`,
    [entitlementId, weekNumber, coachDraft || '', coachReply, approve]
  );
  return NextResponse.json({ success: true, checkin: rows[0] });
}
