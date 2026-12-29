import { NextResponse } from 'next/server';
import { buildExtendedPlan, type CoachDiet, type CoachGoal } from '@/lib/coach/calculator';
import { getCoachLiveCatalogue } from '@/lib/coach/catalogue';
import { getCoachEntitlementByToken } from '@/lib/coach/entitlements';
import { trCoach } from '@/lib/coach/i18n';
import { buildPremiumCoachPdf } from '@/lib/coach/pdf';
import { getPgPool } from '@/lib/pg-pool';
import type { CoachLocale } from '@/lib/coach/foods';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token')?.trim() || '';
    if (!token) {
      return NextResponse.json({ error: 'Accès refusé : jeton manquant.' }, { status: 401 });
    }

    const entitlement = await getCoachEntitlementByToken(token);
    if (!entitlement || entitlement.status !== 'active') {
      return NextResponse.json({ error: 'Accès invalide, expiré ou remboursé.' }, { status: 403 });
    }

    const locale = (['fr', 'en', 'de', 'it'].includes(entitlement.locale) ? entitlement.locale : 'fr') as CoachLocale;
    const prefs = entitlement.preferences || ({} as any);
    const goal: CoachGoal = ['muscle', 'weight', 'well'].includes(prefs.goal) ? prefs.goal : 'muscle';
    const diet: CoachDiet = ['classic', 'veg', 'plant'].includes(prefs.diet) ? prefs.diet : 'classic';
    const targetKcal = typeof prefs.targetKcal === 'number' ? prefs.targetKcal : null;

    const plan = buildExtendedPlan(goal, diet, targetKcal, locale, 30);

    let coachNote: string | undefined;
    if (entitlement.plan_type === 'coaching_monthly') {
      const pool = getPgPool();
      const { rows } = await pool.query(
        `SELECT week_number, coach_reply FROM public.coach_checkins WHERE entitlement_id = $1 AND coach_approved = true ORDER BY week_number DESC LIMIT 1`,
        [entitlement.id]
      );
      if (rows[0]?.coach_reply) {
        coachNote = `Semaine ${rows[0].week_number} : ${rows[0].coach_reply}`;
      }
    }

    const catalogue = await getCoachLiveCatalogue('CH');
    const selectedProducts =
      prefs.supplements === 'more'
        ? (['whey', 'creatine', 'mag', 'omega'] as const)
            .filter((k) => k !== 'omega' || diet === 'classic')
            .map((alias) => {
              const item = catalogue[alias];
              return {
                name: item?.label || alias.toUpperCase(),
                desc: item?.cartable ? `${item.variants[0]?.flavor || 'Standard'} — NutriFitness.ch` : trCoach('À vérifier en boutique', locale),
                price: item?.priceChf ?? undefined,
                url: item?.url || null,
              };
            })
        : [];

    const budgetMap: Record<string, string> = {
      economique: trCoach('Économique', locale),
      equilibre: trCoach('Équilibré', locale),
      confort: trCoach('Confort', locale),
    };

    const prefParts: string[] = [];
    if (prefs.excludedFoods) prefParts.push(`${trCoach('Préférences ou aliments à éviter (facultatif)', locale)}: ${prefs.excludedFoods}`);
    if (prefs.preferredPrep) prefParts.push(prefs.preferredPrep);

    const bytes = await buildPremiumCoachPdf(
      {
        goal: trCoach(goal === 'muscle' ? 'Prise de muscle' : goal === 'weight' ? 'Perte de poids' : 'Maintien du poids', locale),
        diet: trCoach(diet === 'classic' ? 'Classique' : diet === 'veg' ? 'Végétarien' : 'Végétal', locale),
        target: targetKcal,
        days: plan.days,
        shopping: plan.shopping,
        products: selectedProducts,
        isPremium: true,
        customerName: entitlement.customer_name,
        budgetLabel: budgetMap[prefs.budgetLevel || 'equilibre'] || trCoach('Équilibré', locale),
        preferencesNote: prefParts.join(' · ') || undefined,
        coachNote,
      },
      locale
    );

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="NutriFit-Coach-Premium-30J-${entitlement.order_number}.pdf"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      },
    });
  } catch (err: any) {
    console.error('[Coach Premium PDF Error]', err);
    return NextResponse.json({ error: 'Erreur génération PDF Premium.' }, { status: 500 });
  }
}
