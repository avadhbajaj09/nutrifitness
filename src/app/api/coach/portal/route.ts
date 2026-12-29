import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPgPool } from '@/lib/pg-pool';
import { getCoachEntitlementByToken } from '@/lib/coach/entitlements';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CheckinSchema = z.object({
  token: z.string().min(10),
  weekNumber: z.number().int().min(1).max(4),
  notes: z.string().trim().max(2000).default(''),
  adherenceScore: z.number().int().min(1).max(10).nullable().optional(),
  energyScore: z.number().int().min(1).max(10).nullable().optional(),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token')?.trim() || '';
    const entitlement = await getCoachEntitlementByToken(token);
    if (!entitlement) {
      return NextResponse.json({ error: 'Accès non autorisé.' }, { status: 401 });
    }

    const pool = getPgPool();
    const { rows: checkins } = await pool.query(
      `SELECT week_number, notes, adherence_score, energy_score, coach_reply, coach_approved, approved_at, created_at, updated_at
       FROM public.coach_checkins WHERE entitlement_id = $1 ORDER BY week_number ASC`,
      [entitlement.id]
    );

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      orderNumber: entitlement.order_number,
      planType: entitlement.plan_type,
      status: entitlement.status,
      locale: entitlement.locale,
      customerName: entitlement.customer_name,
      customerEmail: entitlement.customer_email,
      preferences: entitlement.preferences,
      checkins,
    };

    if (searchParams.get('export') === 'json') {
      return new NextResponse(JSON.stringify(exportPayload, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="nutrifit-coach-data-${entitlement.order_number}.json"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    return NextResponse.json(exportPayload, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    console.error('[Coach Portal GET Error]', err?.message);
    return NextResponse.json({ error: 'Erreur portail coaching.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CheckinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Données de bilan invalides.' }, { status: 400 });
    }

    const { token, weekNumber, notes, adherenceScore, energyScore } = parsed.data;
    const entitlement = await getCoachEntitlementByToken(token);
    if (!entitlement || entitlement.plan_type !== 'coaching_monthly') {
      return NextResponse.json({ error: 'Abonnement Coaching actif requis.' }, { status: 403 });
    }

    const pool = getPgPool();
    const { rows } = await pool.query(
      `INSERT INTO public.coach_checkins (entitlement_id, week_number, notes, adherence_score, energy_score)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (entitlement_id, week_number)
       DO UPDATE SET notes = EXCLUDED.notes,
                     adherence_score = EXCLUDED.adherence_score,
                     energy_score = EXCLUDED.energy_score,
                     updated_at = NOW()
       RETURNING week_number, notes, adherence_score, energy_score, coach_reply, coach_approved, approved_at, updated_at`,
      [entitlement.id, weekNumber, notes, adherenceScore ?? null, energyScore ?? null]
    );

    return NextResponse.json({ success: true, checkin: rows[0] });
  } catch (err: any) {
    console.error('[Coach Portal POST Error]', err?.message);
    return NextResponse.json({ error: 'Erreur lors de l’enregistrement.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token')?.trim() || '';
    const entitlement = await getCoachEntitlementByToken(token);
    if (!entitlement) {
      return NextResponse.json({ error: 'Accès non autorisé.' }, { status: 401 });
    }

    const pool = getPgPool();
    await pool.query(`DELETE FROM public.coach_checkins WHERE entitlement_id = $1`, [entitlement.id]);
    await pool.query(
      `UPDATE public.coach_entitlements
       SET status = 'deleted',
           customer_name = '[Supprimé]',
           customer_email = '',
           preferences = '{}'::jsonb,
           review_notes = '{}'::jsonb,
           updated_at = NOW()
       WHERE id = $1`,
      [entitlement.id]
    );

    return NextResponse.json({ success: true, deleted: true });
  } catch (err: any) {
    console.error('[Coach Portal DELETE Error]', err?.message);
    return NextResponse.json({ error: 'Erreur lors de la suppression.' }, { status: 500 });
  }
}
