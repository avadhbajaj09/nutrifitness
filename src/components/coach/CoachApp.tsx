'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useStore } from '@/context/StoreContext';
import { trackCoachFunnel } from '@/lib/analytics';
import type { CoachLocale } from '@/lib/coach/foods';
import { trCoach } from '@/lib/coach/i18n';
import {
  buildWeeklyPlan,
  estimateCalories,
  formatMacroNum,
  getTrackerWeekKey,
  type CalorieEstimateResult,
  type CoachDiet,
  type CoachGoal,
  type CoachSex,
  type CoachSupplementPref,
} from '@/lib/coach/calculator';
import { buildFreeCoachPdf } from '@/lib/coach/pdf';
import type { CoachLiveProduct, CoachProductAlias } from '@/lib/coach/catalogue';
import './coach.css';

interface CoachAppProps {
  initialLocale: CoachLocale;
  initialCatalogue: Record<CoachProductAlias, CoachLiveProduct>;
}

interface CartSelectionRow {
  alias: CoachProductAlias;
  variantId?: string;
  quantity: number;
}

const TIMING_FR: Record<CoachProductAlias, string> = {
  hydra: 'Pendant un effort prolongé ou en cas de transpiration importante, dilué dans l’eau selon la notice du pot. Respecte les portions et demande conseil si tu dois limiter les apports en sodium ou potassium.',
  omega: 'Au cours d’un repas, selon la dose indiquée sur le pot. Demander conseil en cas de traitement anticoagulant ou d’allergie au poisson.',
  whey: 'Si besoin, en collation ou après l’entraînement pour compléter les protéines alimentaires. Suivre la portion du pot.',
  creatine: 'Après l’entraînement, avec un repas ou une collation contenant des glucides si souhaité. Les glucides ne sont pas obligatoires. Les jours de repos, avec un repas. Respecter la dose du pot.',
  amino: 'Pendant l’entraînement, dilué dans l’eau selon la portion indiquée sur le pot. Facultatif.',
  mag: 'Le soir, avant le coucher : 3 capsules seulement si la notice du pot le prévoit. Respecter les indications et précautions de l’emballage.',
  ignite: 'Une mesure de 7 g dans 250 à 300 ml d’eau, 30 minutes avant l’entraînement, selon le fabricant. Les jours de repos, la prise le matin doit être confirmée sur la notice du pot.',
  plant: 'Selon les besoins, avec un repas ou en collation ; respecter les indications du produit.',
};

const PROD_COPY_FR: Record<CoachProductAlias, { name: string; brand: string; desc: string; detail: string }> = {
  hydra: {
    name: 'Marvelous HYDRALYTES',
    brand: 'Marvelous Nutrition',
    desc: 'Électrolytes avec eau de coco en poudre : une option pour les efforts prolongés ou une transpiration importante.',
    detail: '30 portions. Contient du sodium, du potassium et du magnésium. Saveurs citron-menthe et coco. Vérifie la composition et les précautions sur le pot.',
  },
  whey: {
    name: 'Marvelous ISO Bulk Whey',
    brand: 'Marvelous Nutrition',
    desc: 'Pour compléter les apports en protéines si l’alimentation ne suffit pas. Contient du lait.',
    detail: 'Format affiché en boutique : 1,8 kg. Contient du lait. Plusieurs saveurs.',
  },
  plant: {
    name: 'Protéines végétales',
    brand: 'Sélection multimarque',
    desc: 'Une option si les apports alimentaires en protéines sont insuffisants. Vérifier les ingrédients.',
    detail: 'Sélection de protéines végétales à définir selon la composition et les disponibilités.',
  },
  creatine: {
    name: 'Créatine monohydrate Marvelous 300 g',
    brand: 'Marvelous Nutrition',
    desc: 'Une option pour les entraînements de force. Vérifie les précautions sur la fiche produit.',
    detail: 'Pot de 300 g. Créatine monohydrate.',
  },
  amino: {
    name: 'AMINO FUEL EAA 300 g',
    brand: 'UFOLABZ',
    desc: 'Acides aminés essentiels, disponibles en mangue et framboise bleue. Facultatif si tes apports en protéines sont déjà suffisants.',
    detail: 'Pot de 300 g, deux saveurs : Mango et Blue Raspberry. 9 acides aminés essentiels.',
  },
  mag: {
    name: 'Magnésium bisglycinate Marvelous',
    brand: 'Marvelous Nutrition',
    desc: '90 gélules. À envisager selon les besoins et les précautions d’emploi.',
    detail: '90 gélules. Magnésium bisglycinate.',
  },
  ignite: {
    name: 'IGNITE – Marvelous Nutrition',
    brand: 'Marvelous Nutrition',
    desc: 'Complément alimentaire en poudre sans stimulant (CLA, L-carnitine, vitamine B6). Aucun complément n’est indispensable pour perdre du poids.',
    detail: 'Contient du lait et du soja. Vérifie les informations et la disponibilité sur la fiche produit.',
  },
  omega: {
    name: 'Oméga-3 Marvelous 120 capsules',
    brand: 'Marvelous Nutrition',
    desc: 'Huile de poisson apportant des EPA et DHA. À envisager selon les apports alimentaires. Contient du poisson.',
    detail: '120 capsules, huile de poisson contenant EPA et DHA. Non adapté aux régimes végétarien et végétalien.',
  },
};

const COACH_LANG_STORAGE_KEY = 'nutrifit-coach-language';
const TRACKER_STORAGE_KEY = 'nfcoach-habits-v1';

function buildAttributedUrl(rawUrl: string): string {
  const sep = rawUrl.includes('?') ? '&' : '?';
  return `${rawUrl}${sep}utm_source=nutrifit_coach&utm_medium=referral&utm_campaign=coach`;
}

export default function CoachApp({ initialLocale, initialCatalogue }: CoachAppProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { cart, addToCart, countryCode, setLocale: setStoreLocale } = useStore();

  const [locale, setLocale] = useState<CoachLocale>(initialLocale);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [goal, setGoal] = useState<CoachGoal>('muscle');
  const [diet, setDiet] = useState<CoachDiet>('classic');
  const [supplementsPref, setSupplementsPref] = useState<CoachSupplementPref>('none');
  const [adultConfirmed, setAdultConfirmed] = useState<boolean>(false);
  const [stepError, setStepError] = useState<string>('');
  const [showResult, setShowResult] = useState<boolean>(false);
  const [activeDay, setActiveDay] = useState<number>(0);

  // Calculator state (browser-only, zero persistence)
  const [calAge, setCalAge] = useState<string>('');
  const [calHeight, setCalHeight] = useState<string>('');
  const [calWeight, setCalWeight] = useState<string>('');
  const [calSex, setCalSex] = useState<CoachSex | ''>('');
  const [calActivity, setCalActivity] = useState<string>('');
  const [calEligible, setCalEligible] = useState<boolean>(false);
  const [calResult, setCalResult] = useState<CalorieEstimateResult | null>(null);

  // Live Catalogue state
  const [catalogue, setCatalogue] = useState<Record<CoachProductAlias, CoachLiveProduct>>(initialCatalogue);
  const [catalogueLoading, setCatalogueLoading] = useState<boolean>(false);

  // Selected Coach products + selected variants
  const [selection, setSelection] = useState<CartSelectionRow[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});

  // Cart transfer & feedback
  const [cartNotice, setCartNotice] = useState<string>('');
  const [cartError, setCartError] = useState<string>('');
  const [isTransferring, setIsTransferring] = useState<boolean>(false);

  // PDF state
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfStatus, setPdfStatus] = useState<string>('');

  // Stripe Paid Plans (Step 4 Premium 39 CHF & Step 5 Coaching 99 CHF/mo) + Client Portal
  const [checkoutPlan, setCheckoutPlan] = useState<'premium_30d' | 'coaching_monthly' | null>(null);
  const [checkoutName, setCheckoutName] = useState<string>('');
  const [checkoutEmail, setCheckoutEmail] = useState<string>('');
  const [checkoutBudget, setCheckoutBudget] = useState<'economique' | 'equilibre' | 'confort'>('equilibre');
  const [checkoutExcluded, setCheckoutExcluded] = useState<string>('');
  const [checkoutConsent, setCheckoutConsent] = useState<boolean>(false);
  const [checkoutLoading, setCheckoutLoading] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string>('');
  const [paidNotice, setPaidNotice] = useState<string>('');
  const [activeEntitlement, setActiveEntitlement] = useState<{
    token: string;
    orderNumber: string;
    planType: 'premium_30d' | 'coaching_monthly';
    customerName: string;
    checkins: Array<{
      week_number: number;
      notes: string;
      adherence_score: number | null;
      energy_score: number | null;
      coach_reply: string;
      coach_approved: boolean;
    }>;
  } | null>(null);
  const [portalWeek, setPortalWeek] = useState<number>(1);
  const [portalNotes, setPortalNotes] = useState<string>('');
  const [portalAdherence, setPortalAdherence] = useState<number>(8);
  const [portalEnergy, setPortalEnergy] = useState<number>(8);
  const [portalSaving, setPortalSaving] = useState<boolean>(false);
  const [portalStatus, setPortalStatus] = useState<string>('');

  // Weekly tracker (opt-in localStorage only)
  const [trackerChecks, setTrackerChecks] = useState<boolean[]>(() => Array(7).fill(false));
  const [trackerRemember, setTrackerRemember] = useState<boolean>(false);
  const [trackerFeedback, setTrackerFeedback] = useState<string>('');

  const resultRef = useRef<HTMLDivElement>(null);
  const openedTrackedRef = useRef<boolean>(false);
  const t = (frText: string) => trCoach(frText, locale);

  // Respect explicit ?lang= query or first-visit browser preference without forcing geo redirect
  useEffect(() => {
    const queryLang = (searchParams?.get('lang') || '').toLowerCase() as CoachLocale;
    if (queryLang && ['fr', 'en', 'de', 'it'].includes(queryLang)) {
      setLocale(queryLang);
      setStoreLocale(queryLang);
      try {
        localStorage.setItem(COACH_LANG_STORAGE_KEY, queryLang);
      } catch {}
      return;
    }

    if (initialLocale !== 'fr') {
      setLocale(initialLocale);
      setStoreLocale(initialLocale);
      return;
    }

    try {
      const saved = localStorage.getItem(COACH_LANG_STORAGE_KEY) as CoachLocale | null;
      const browserLang =
        (typeof navigator !== 'undefined'
          ? (navigator.languages?.[0] || navigator.language || 'fr').toLowerCase().split('-')[0]
          : 'fr') as CoachLocale;
      const preferred = saved && ['fr', 'en', 'de', 'it'].includes(saved)
        ? saved
        : (['fr', 'en', 'de', 'it'].includes(browserLang) ? browserLang : 'fr');
      if (preferred !== 'fr') {
        setLocale(preferred);
        setStoreLocale(preferred);
      }
    } catch {}
  }, [initialLocale, searchParams, setStoreLocale]);

  // Track Coach opened (consent-aware, no health data)
  useEffect(() => {
    if (!openedTrackedRef.current) {
      openedTrackedRef.current = true;
      trackCoachFunnel('coach_opened', { coach_locale: locale });
    }
  }, [locale]);

  // Restore opt-in tracker checks for current ISO week
  useEffect(() => {
    try {
      const raw = localStorage.getItem(TRACKER_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.week === getTrackerWeekKey() && Array.isArray(parsed.checks) && parsed.checks.length === 7) {
        setTrackerChecks(parsed.checks.map(Boolean));
        setTrackerRemember(true);
      }
    } catch {}
  }, []);

  // Refresh live catalogue when visitor country changes
  const refreshLiveCatalogue = async (targetCountry: string) => {
    setCatalogueLoading(true);
    try {
      const res = await fetch(`/api/coach/catalogue?country=${encodeURIComponent(targetCountry || 'CH')}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.products) {
          setCatalogue(data.products);
          return data.products as Record<CoachProductAlias, CoachLiveProduct>;
        }
      }
    } catch (err) {
      console.warn('[CoachApp] Catalogue refresh error:', err);
    } finally {
      setCatalogueLoading(false);
    }
    return null;
  };

  // Verify returned Stripe session or stored Coach access token
  useEffect(() => {
    const sessId = searchParams?.get('coach_session_id')?.trim() || '';
    const urlToken = searchParams?.get('coach_access')?.trim() || '';
    const canceled = searchParams?.get('coach_canceled') === 'true';

    if (canceled) {
      setPaidNotice('Paiement annulé — tu peux finaliser à tout moment.');
    }

    let storedToken = '';
    try {
      storedToken = localStorage.getItem('nutrifit-coach-access-token') || '';
    } catch {}

    const tokenToCheck = urlToken || storedToken;
    if (!sessId && !tokenToCheck) return;

    const query = sessId
      ? `session_id=${encodeURIComponent(sessId)}`
      : `token=${encodeURIComponent(tokenToCheck)}`;

    fetch(`/api/coach/access?${query}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.active && data?.token) {
          try {
            localStorage.setItem('nutrifit-coach-access-token', data.token);
          } catch {}
          setActiveEntitlement({
            token: data.token,
            orderNumber: data.orderNumber,
            planType: data.planType,
            customerName: data.customerName || '',
            checkins: Array.isArray(data.checkins) ? data.checkins : [],
          });
          if (sessId) {
            trackCoachFunnel('coach_purchase_unlocked', {
              coach_locale: locale,
              coach_plan_type: data.planType,
              value: Number(data.amountChf || (data.planType === 'coaching_monthly' ? 99 : 39)),
              currency: 'CHF',
            });
          }
        } else if (!sessId && storedToken) {
          try {
            localStorage.removeItem('nutrifit-coach-access-token');
          } catch {}
        }
      })
      .catch(() => {});
  }, [searchParams, locale]);

  useEffect(() => {
    refreshLiveCatalogue(countryCode || 'CH');
  }, [countryCode]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const handleLanguageSwitch = (target: CoachLocale) => {
    setLocale(target);
    setStoreLocale(target);
    try {
      localStorage.setItem(COACH_LANG_STORAGE_KEY, target);
    } catch {}
    const targetPath = target === 'fr' ? '/coach/' : `/coach/${target}/`;
    router.push(targetPath);
  };

  const weeklyPlan = useMemo(
    () => buildWeeklyPlan(goal, diet, calResult?.targetKcal ?? null, locale),
    [goal, diet, calResult?.targetKcal, locale]
  );

  // Recommended supplement aliases based on goal & diet (strictly excluding omega for veg/plant)
  const visibleAliases = useMemo<CoachProductAlias[]>(() => {
    if (supplementsPref === 'none') return [];
    const ids: CoachProductAlias[] =
      goal === 'muscle'
        ? [diet === 'plant' ? 'plant' : 'whey', 'creatine', 'amino', 'mag']
        : goal === 'weight'
        ? [diet === 'plant' ? 'plant' : 'whey', 'mag', 'ignite']
        : ['mag', diet === 'plant' ? 'plant' : 'whey'];
    ids.push('hydra');
    if (diet === 'classic') ids.push('omega');
    return ids;
  }, [supplementsPref, goal, diet]);

  // Clear invalid/unlisted selections if diet/goal changed (e.g. switched to veg -> drop omega)
  useEffect(() => {
    setSelection((prev) => prev.filter((row) => visibleAliases.includes(row.alias)));
  }, [visibleAliases]);

  const isSwissDest = (countryCode || 'CH').toUpperCase() === 'CH' || (countryCode || 'CH').toUpperCase() === 'LI';

  const getChosenVariant = (prod: CoachLiveProduct) => {
    if (!prod?.variants?.length) return undefined;
    const chosenId = selectedVariants[prod.alias];
    if (chosenId) {
      const found = prod.variants.find((v) => v.id === chosenId);
      if (found) return found;
    }
    return prod.variants.find((v) => v.inStockForCountry) || prod.variants[0];
  };

  const handleToggleProduct = (alias: CoachProductAlias) => {
    setCartError('');
    setCartNotice('');
    const liveProd = catalogue[alias];
    if (!liveProd || !liveProd.cartable) return;

    const already = selection.some((s) => s.alias === alias);
    if (already) return; // Prevent duplicate selection

    const chosenVar = getChosenVariant(liveProd);
    const qty = Math.max(1, selectedQuantities[alias] || 1);

    setSelection((prev) => [
      ...prev,
      {
        alias,
        variantId: chosenVar?.id,
        quantity: qty,
      },
    ]);

    trackCoachFunnel('coach_product_selected', {
      product_alias: alias,
      item_id: chosenVar?.sku || liveProd.slug || alias,
      coach_locale: locale,
    });
  };

  const handleRemoveSelection = (alias: CoachProductAlias) => {
    setSelection((prev) => prev.filter((row) => row.alias !== alias));
    setCartError('');
  };

  const selectionSummary = useMemo(() => {
    let totalChf = 0;
    let countItems = 0;
    const lines = selection.map((row) => {
      const liveProd = catalogue[row.alias];
      const chosenVar = liveProd ? (liveProd.variants.find((v) => v.id === row.variantId) || getChosenVariant(liveProd)) : undefined;
      const unitPrice = chosenVar ? (isSwissDest ? chosenVar.priceChf : chosenVar.priceEur) : (liveProd?.priceChf || 0);
      const qty = Math.max(1, row.quantity);
      totalChf += unitPrice * qty;
      countItems += qty;
      return {
        alias: row.alias,
        name: PROD_COPY_FR[row.alias].name,
        flavor: chosenVar?.flavor || 'Standard',
        format: chosenVar?.format || '',
        unitPrice,
        qty,
        inStock: Boolean(chosenVar?.inStockForCountry),
      };
    });
    return {
      lines,
      totalChf: Math.round(totalChf * 100) / 100,
      countItems,
      currency: isSwissDest ? 'CHF' : 'EUR',
    };
  }, [selection, catalogue, isSwissDest]);

  const handleStepNext = () => {
    if (step < 2) {
      setStep((s) => (s + 1) as 0 | 1 | 2);
      return;
    }
    if (!adultConfirmed) {
      setStepError(t('Confirme cette case pour accéder à la démonstration.'));
      return;
    }
    setStepError('');
    setActiveDay(0);
    setSelection([]);
    setSelectedVariants({});
    setSelectedQuantities({});
    setCalResult(null);
    setCalAge('');
    setCalHeight('');
    setCalWeight('');
    setCalSex('');
    setCalActivity('');
    setCalEligible(false);
    setShowResult(true);
    trackCoachFunnel('coach_plan_generated', {
      coach_locale: locale,
      coach_goal: goal,
      coach_diet: diet,
      coach_supplements: supplementsPref,
    });
    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleCalorieSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calEligible) return;
    const res = estimateCalories(
      Number(calAge),
      Number(calHeight),
      Number(calWeight),
      (calSex || 'u') as CoachSex,
      Number(calActivity),
      goal,
      locale
    );
    setCalResult(res);
  };

  const handleDownloadFreePdf = async () => {
    try {
      setPdfStatus(t('Chargement...'));
      const goalLabel = t(goal === 'muscle' ? 'Prise de muscle' : goal === 'weight' ? 'Perte de poids' : 'Maintien du poids');
      const dietLabel = t(diet === 'classic' ? 'Classique' : diet === 'veg' ? 'Végétarien' : 'Végétal');
      const productsForPdf = selection.map((row) => {
        const liveProd = catalogue[row.alias];
        const chosenVar = liveProd ? (liveProd.variants.find((v) => v.id === row.variantId) || getChosenVariant(liveProd)) : undefined;
        const copy = PROD_COPY_FR[row.alias];
        const flavorTag = chosenVar?.flavor && chosenVar.flavor !== 'Standard' ? ` · ${chosenVar.flavor}` : '';
        return {
          name: `${copy.name}${flavorTag}`,
          desc: `${t(copy.desc)} ${t('Quand le prendre ?')}: ${t(TIMING_FR[row.alias])}`,
          price: chosenVar?.priceChf ?? liveProd?.priceChf ?? undefined,
          url: liveProd?.url ? buildAttributedUrl(liveProd.url) : null,
        };
      });

      const bytes = await buildFreeCoachPdf(
        {
          goal: goalLabel,
          diet: dietLabel,
          target: calResult?.targetKcal ?? null,
          days: weeklyPlan.days,
          shopping: weeklyPlan.shopping,
          products: productsForPdf,
        },
        locale
      );

      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const nextUrl = URL.createObjectURL(blob);
      setPdfUrl(nextUrl);

      const a = document.createElement('a');
      a.href = nextUrl;
      a.download = `NutriFit-Coach-Guide-${locale.toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setPdfStatus(t('Ton guide est prêt. Sur iPhone, ouvre-le ou utilise Partager puis Enregistrer dans Fichiers.'));
      trackCoachFunnel('coach_pdf_downloaded', {
        coach_locale: locale,
        coach_goal: goal,
        coach_diet: diet,
        coach_plan_type: 'free_7d',
      });
    } catch (err) {
      console.error('[Coach PDF Error]', err);
      setPdfStatus(t('Le téléchargement a échoué. Réessaie.'));
    }
  };

  /**
   * Authoritative Cart Transfer:
   * - Re-validates live catalogue, variant stock, price, and country deliverability server-side
   * - Preserves all existing cart items
   * - Prevents duplicate transfers / over-stock additions
   * - Navigates to /panier/ ONLY after confirmed transfer
   */
  const handlePrepareOrder = async () => {
    if (isTransferring) return;
    setCartError('');
    setCartNotice('');

    if (selection.length === 0) {
      setCartError(t('Ta sélection est vide.'));
      return;
    }

    setIsTransferring(true);
    try {
      const freshCat = await refreshLiveCatalogue(countryCode || 'CH');
      const authCat = freshCat || catalogue;

      let transferredCount = 0;
      let transferredValue = 0;
      const skippedReasons: string[] = [];

      for (const row of selection) {
        const liveProd = authCat[row.alias];
        if (!liveProd || !liveProd.storeProduct || !liveProd.cartable) {
          skippedReasons.push(`${PROD_COPY_FR[row.alias].name}: produit indisponible pour ${countryCode || 'CH'}.`);
          continue;
        }

        const chosenVar =
          liveProd.variants.find((v) => v.id === row.variantId) ||
          liveProd.variants.find((v) => v.inStockForCountry) ||
          liveProd.variants[0];

        if (!chosenVar || !chosenVar.inStockForCountry) {
          skippedReasons.push(`${PROD_COPY_FR[row.alias].name}: variante en rupture de stock.`);
          continue;
        }

        const maxStock = isSwissDest
          ? chosenVar.stockGeneva > 0
            ? chosenVar.stockGeneva
            : liveProd.shippingOrigin !== 'switzerland'
            ? chosenVar.stockPortugal
            : 0
          : liveProd.shippingOrigin !== 'switzerland'
          ? chosenVar.stockPortugal
          : 0;

        if (maxStock <= 0) {
          skippedReasons.push(`${PROD_COPY_FR[row.alias].name} (${chosenVar.flavor}): stock insuffisant.`);
          continue;
        }

        // Check if exact SKU/variant already in store cart to prevent duplicate transfer
        const existingItem = cart.find(
          (ci) =>
            (ci.variantId && ci.variantId === chosenVar.id) ||
            (ci.sku && ci.sku === chosenVar.sku)
        );
        const alreadyQty = existingItem?.quantity || 0;
        const allowedAdd = Math.max(0, Math.min(row.quantity, maxStock - alreadyQty));

        if (allowedAdd <= 0) {
          skippedReasons.push(`${PROD_COPY_FR[row.alias].name} (${chosenVar.flavor}): déjà présent au stock maximum dans ton panier.`);
          continue;
        }

        const unitPrice = isSwissDest ? chosenVar.priceChf : chosenVar.priceEur;
        addToCart(liveProd.storeProduct, {
          quantity: allowedAdd,
          variantId: chosenVar.id,
          sku: chosenVar.sku,
          flavor: chosenVar.flavor,
          size: chosenVar.format,
          price: unitPrice,
          image: chosenVar.image,
          stockGeneva: chosenVar.stockGeneva,
          stockPortugal: chosenVar.stockPortugal,
        });

        transferredCount += allowedAdd;
        transferredValue += unitPrice * allowedAdd;
      }

      if (transferredCount === 0) {
        setCartError(skippedReasons.join(' ') || 'Aucun article éligible n’a pu être ajouté au panier.');
        setIsTransferring(false);
        return;
      }

      try {
        sessionStorage.setItem('nf_coach_attribution', 'nutrifit_coach');
      } catch {}

      trackCoachFunnel('coach_cart_transfer', {
        coach_locale: locale,
        item_count: transferredCount,
        value: transferredValue,
        currency: isSwissDest ? 'CHF' : 'EUR',
      });

      if (skippedReasons.length > 0) {
        setCartNotice(skippedReasons.join(' '));
      }

      router.push('/panier/');
    } catch (err: any) {
      console.error('[Coach Cart Transfer Error]', err);
      setCartError(err?.message || 'Erreur lors du transfert vers le panier.');
      setIsTransferring(false);
    }
  };

  const handleTrackerToggle = (dayIdx: number, checked: boolean) => {
    const next = [...trackerChecks];
    next[dayIdx] = checked;
    setTrackerChecks(next);
    if (trackerRemember) {
      try {
        localStorage.setItem(TRACKER_STORAGE_KEY, JSON.stringify({ week: getTrackerWeekKey(), checks: next }));
      } catch {}
    }
  };

  const handleTrackerRememberChange = (checked: boolean) => {
    setTrackerRemember(checked);
    try {
      if (checked) {
        localStorage.setItem(TRACKER_STORAGE_KEY, JSON.stringify({ week: getTrackerWeekKey(), checks: trackerChecks }));
        setTrackerFeedback(t('Suivi mémorisé sur cet appareil uniquement.'));
      } else {
        localStorage.removeItem(TRACKER_STORAGE_KEY);
        setTrackerFeedback(t('Suivi non mémorisé. Aucune donnée envoyée.'));
      }
    } catch {}
  };

  const handleTrackerReset = () => {
    const cleared = Array(7).fill(false);
    setTrackerChecks(cleared);
    setTrackerRemember(false);
    try {
      localStorage.removeItem(TRACKER_STORAGE_KEY);
    } catch {}
    setTrackerFeedback(t('Suivi effacé.'));
  };

  const handleStartStripeCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan) return;
    setCheckoutError('');
    if (!checkoutConsent) {
      setCheckoutError(t('J’accepte les CGV et le traitement de mes préférences pour générer mon programme NutriFit.'));
      return;
    }
    setCheckoutLoading(true);
    try {
      trackCoachFunnel('coach_checkout_started', {
        coach_locale: locale,
        coach_plan_type: checkoutPlan,
        value: checkoutPlan === 'coaching_monthly' ? 99 : 39,
        currency: 'CHF',
      });
      const res = await fetch('/api/coach/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planType: checkoutPlan,
          locale,
          customerName: checkoutName,
          customerEmail: checkoutEmail,
          goal,
          diet,
          supplements: supplementsPref,
          targetKcal: calResult?.targetKcal ? Math.round(calResult.targetKcal) : null,
          budgetLevel: checkoutBudget,
          excludedFoods: checkoutExcluded,
          consentAccepted: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || 'Impossible de créer la session Stripe.');
      }
      window.location.href = data.url;
    } catch (err: any) {
      setCheckoutError(err?.message || 'Erreur Stripe.');
      setCheckoutLoading(false);
    }
  };

  const handleSaveCheckin = async () => {
    if (!activeEntitlement) return;
    setPortalSaving(true);
    setPortalStatus('');
    try {
      const res = await fetch('/api/coach/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: activeEntitlement.token,
          weekNumber: portalWeek,
          notes: portalNotes,
          adherenceScore: portalAdherence,
          energyScore: portalEnergy,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Erreur');
      setActiveEntitlement((prev) => {
        if (!prev) return prev;
        const filtered = prev.checkins.filter((c) => c.week_number !== portalWeek);
        return { ...prev, checkins: [...filtered, data.checkin].sort((a, b) => a.week_number - b.week_number) };
      });
      setPortalStatus('Bilan enregistré.');
    } catch (err: any) {
      setPortalStatus(err?.message || 'Erreur');
    } finally {
      setPortalSaving(false);
    }
  };

  const handleOpenBillingPortal = async () => {
    if (!activeEntitlement) return;
    try {
      const res = await fetch('/api/coach/billing-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: activeEntitlement.token }),
      });
      const data = await res.json();
      if (res.ok && data?.url) window.location.href = data.url;
      else setPortalStatus(data?.error || 'Portail indisponible.');
    } catch {
      setPortalStatus('Portail indisponible.');
    }
  };

  const handleDeletePortalData = async () => {
    if (!activeEntitlement) return;
    const res = await fetch(`/api/coach/portal?token=${encodeURIComponent(activeEntitlement.token)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      try {
        localStorage.removeItem('nutrifit-coach-access-token');
      } catch {}
      setActiveEntitlement(null);
      setPaidNotice('Données coaching supprimées.');
    }
  };

  const dayNamesFr = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const currentDayPlan = weeklyPlan.days[activeDay] || weeklyPlan.days[0];
  const checkedCount = trackerChecks.filter(Boolean).length;

  return (
    <div className="coach-shell notranslate" translate="no" data-coach-locale={locale}>
      <header className="coach-header">
        <div className="bar">
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              setShowResult(false);
              setStep(0);
            }}
            className="logo"
            aria-label={t('NutriFit Coach, retour à l’accueil')}
          >
            <span className="brand-logo">
              <img src="/coach/assets/nutrifit-logo.png" alt="NutriFit" />
            </span>
            <small>COACH</small>
          </a>
          <div className="header-tools">
            <span className="badge">{t('Guide nutrition')}</span>
            <nav className="language-switch" id="languageSwitch" aria-label={t('Choisir la langue')}>
              {(['fr', 'en', 'de', 'it'] as CoachLocale[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  lang={code}
                  aria-current={locale === code ? 'page' : undefined}
                  onClick={() => handleLanguageSwitch(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <main className="coach-main">
        {paidNotice && (
          <div className="panel" style={{ marginBottom: 16, borderColor: '#27e5a7', background: '#11221d' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <p className="small" style={{ color: '#e6f6f0', margin: 0 }}>{paidNotice}</p>
              <button type="button" className="secondary" style={{ minHeight: 34, padding: '6px 12px' }} onClick={() => setPaidNotice('')}>×</button>
            </div>
          </div>
        )}

        {activeEntitlement && (
          <section className="panel" id="paidAccessPanel" style={{ marginBottom: 20, borderColor: '#27e5a7', background: 'linear-gradient(135deg,#122922,#101416)' }}>
            <div className="eyebrow">
              {activeEntitlement.planType === 'coaching_monthly'
                ? t('Coaching Individuel actif')
                : t('Accès Premium 30 jours activé')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
              <div>
                <h2 style={{ margin: '4px 0' }}>
                  {activeEntitlement.customerName} · #{activeEntitlement.orderNumber}
                </h2>
                <p className="small" style={{ margin: 0, color: '#bfe6d7' }}>
                  {t('Programme nutrition adapté à ton objectif, à tes préférences et à ton budget.')}
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <a
                  className="primary"
                  href={`/api/coach/pdf/premium?token=${encodeURIComponent(activeEntitlement.token)}`}
                  download
                >
                  {t('Télécharger mon PDF 30 jours ↓')}
                </a>
                {activeEntitlement.planType === 'coaching_monthly' && (
                  <button type="button" className="secondary" onClick={handleOpenBillingPortal}>
                    {t('Gérer / résilier mon abonnement')}
                  </button>
                )}
              </div>
            </div>

            {activeEntitlement.planType === 'coaching_monthly' && (
              <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid #26483d' }}>
                <h3 style={{ marginTop: 0 }}>{t('Mes bilans hebdomadaires')}</h3>
                <div className="tabs" role="tablist">
                  {[1, 2, 3, 4].map((w) => (
                    <button
                      key={w}
                      type="button"
                      className="tab"
                      role="tab"
                      aria-selected={portalWeek === w}
                      onClick={() => {
                        setPortalWeek(w);
                        const existing = activeEntitlement.checkins.find((c) => c.week_number === w);
                        setPortalNotes(existing?.notes || '');
                        setPortalAdherence(existing?.adherence_score ?? 8);
                        setPortalEnergy(existing?.energy_score ?? 8);
                      }}
                    >
                      S{w}
                    </button>
                  ))}
                </div>
                <div className="coach-form-grid" style={{ marginTop: 12 }}>
                  <label>
                    Adhésion (1–10)
                    <input type="number" min={1} max={10} value={portalAdherence} onChange={(e) => setPortalAdherence(Number(e.target.value))} />
                  </label>
                  <label>
                    Énergie (1–10)
                    <input type="number" min={1} max={10} value={portalEnergy} onChange={(e) => setPortalEnergy(Number(e.target.value))} />
                  </label>
                </div>
                <label className="coach-field" style={{ marginTop: 14 }}>
                  Notes hebdomadaires
                  <textarea
                    rows={3}
                    value={portalNotes}
                    onChange={(e) => setPortalNotes(e.target.value)}
                    placeholder="Comment s'est passée ta semaine (sommeil, faim, séances, énergie) ?"
                  />
                </label>
                {(() => {
                  const found = activeEntitlement.checkins.find((c) => c.week_number === portalWeek);
                  return found?.coach_approved && found?.coach_reply ? (
                    <div className="panel" style={{ marginTop: 10, background: '#162f27', borderColor: '#27e5a7' }}>
                      <strong style={{ color: '#27e5a7' }}>Retour validé — Marco :</strong>
                      <p style={{ margin: '6px 0 0' }}>{found.coach_reply}</p>
                    </div>
                  ) : null;
                })()}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
                  <button type="button" className="primary" disabled={portalSaving} onClick={handleSaveCheckin}>
                    {t('Enregistrer ce bilan')}
                  </button>
                  <a
                    className="secondary"
                    href={`/api/coach/portal?token=${encodeURIComponent(activeEntitlement.token)}&export=json`}
                    download
                  >
                    {t('Exporter mes données (JSON)')}
                  </a>
                  <button type="button" className="secondary" onClick={handleDeletePortalData}>
                    {t('Supprimer mes données')}
                  </button>
                </div>
                {portalStatus && <p className="small" style={{ marginTop: 8, color: '#27e5a7' }}>{portalStatus}</p>}
              </div>
            )}
          </section>
        )}

        {!showResult && (
          <>
            <section className="hero" id="hero">
              <div>
                <div className="eyebrow">{t('Nutrition • Compléments • Bien-être')}</div>
                <h1>
                  {t('Ton objectif.')}
                  <br />
                  <em>{t('Ton programme.')}</em>
                </h1>
                <p className="muted">
                  {t('Découvre ton guide nutrition gratuit :')}{' '}
                  <strong>{t('7 jours d’idées repas, grammages, calories et macronutriments.')}</strong>{' '}
                  {t('Une sélection facultative de compléments, pour t’aider à faire des choix adaptés à ton objectif.')}
                </p>
                <div className="hero-cta">
                  <a className="primary" href="#quiz">
                    {t('Créer mon programme gratuit →')}
                  </a>
                  <a className="secondary" href="#offers">
                    {t('Découvrir les programmes personnalisés →')}
                  </a>
                  <span className="small">{t('Sans compte · Sans obligation d’achat')}</span>
                </div>
                <div className="hero-proof">
                  <div className="proof-card">
                    <strong>{t('Depuis 2015')}</strong>
                    {t('NutriFit Genève')}
                  </div>
                  <div className="proof-card">
                    <strong>{t('3 objectifs')}</strong>
                    {t('Prise de muscle, perte de poids, maintien du poids')}
                  </div>
                  <div className="proof-card">
                    <strong>{t('100% gratuit')}</strong>
                    {t('Guide nutrition')}
                  </div>
                </div>
              </div>

              <figure className="coach-portrait">
                <img src="/coach/assets/marco-sourire-original.png" alt={t('Marco devant sa boutique NutriFit')} />
                <figcaption>
                  <strong>Marco</strong>
                  <span>{t('Fondateur de NutriFit · Depuis 2015')}</span>
                  <a className="hero-story-link" href="#marcoStory">
                    <b>{t('+30 kg en 15 ans')}</b>
                    <span>{t('Découvrir mon parcours personnel')}</span>
                  </a>
                </figcaption>
              </figure>
            </section>

            <section className="how-it-works" id="howItWorks" aria-label={t('Comment ça marche')}>
              <div>
                <b>01</b>
                <strong>{t('Ton objectif')}</strong>
                <span>{t('Choisis ton parcours.')}</span>
              </div>
              <div>
                <b>02</b>
                <strong>{t('Tes préférences')}</strong>
                <span>{t('Adapte les repas et les compléments.')}</span>
              </div>
              <div>
                <b>03</b>
                <strong>{t('Ton guide')}</strong>
                <span>{t('Découvre tes menus et tes repères.')}</span>
              </div>
            </section>

            <section className="panel" id="ebookIntro" style={{ marginBottom: 24 }} aria-label={t('Le guide de Marco')}>
              <div className="eyebrow">{t('L’approche NutriFit')}</div>
              <h2>{t('L’alimentation d’abord. Les compléments ensuite.')}</h2>
              <p className="muted">
                {t(
                  'Découvre le Guide Ultime des Compléments Alimentaires, l’ebook de Marco, pour mieux comprendre les principales familles de compléments. Vendu séparément du guide nutrition gratuit.'
                )}
              </p>
              <Link className="secondary" style={{ marginTop: 12 }} href="/guide-des-complements-alimentaires/">
                {t('Découvrir mon ebook →')}
              </Link>
            </section>
          </>
        )}

        {/* Offers Comparison (Free active; Premium CHF 39 & Coaching CHF 99/mo remain preview-only until separately approved) */}
        {!showResult && (
          <section className="panel offer-comparison" id="offers" aria-label={t('Nos offres nutrition')}>
            <div className="eyebrow">{t('À chacun son accompagnement')}</div>
            <h2>{t('Choisis la formule qui te correspond.')}</h2>
            <div className="offer-grid">
              <article className="offer-card">
                <h3>{t('Découverte')}</h3>
                <div className="premium-price">0 CHF</div>
                <p className="small">{t('7 jours · gratuit')}</p>
                <p>{t('Ton guide nutrition et tes repères pour commencer.')}</p>
                <a className="secondary" href="#quiz" style={{ marginTop: 'auto' }}>
                  {t('Créer mon guide gratuit')}
                </a>
              </article>

              <article className="offer-card">
                <h3>Premium</h3>
                <div className="premium-price">39 CHF</div>
                <p className="small">{t('30 jours · paiement unique')}</p>
                <p>{t('Programme nutrition adapté à ton objectif, à tes préférences et à ton budget.')}</p>
                <ul className="small" style={{ paddingLeft: 18, margin: '8px 0' }}>
                  <li>{t('Menus, portions, calories et macros')}</li>
                  <li>{t('Liste de courses et PDF 30 jours')}</li>
                  <li>{t('Compléments facultatifs')}</li>
                </ul>
                <button
                  type="button"
                  className="primary"
                  style={{ marginTop: 'auto', width: '100%' }}
                  onClick={() => {
                    setCheckoutPlan('premium_30d');
                    setCheckoutError('');
                    setTimeout(() => document.getElementById('coachCheckoutForm')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
                  }}
                >
                  {t('Payer 39 CHF · Carte / TWINT →')}
                </button>
              </article>

              <article className="offer-card follow-up">
                <h3>{t('Coaching individuel')}</h3>
                <div className="premium-price">
                  99 CHF <span className="small">/ {locale === 'en' ? 'month' : locale === 'de' ? 'Monat' : locale === 'it' ? 'mese' : 'mois'}</span>
                </div>
                <p className="small">{t('Accompagnement de A à Z')}</p>
                <p>{t('Un accompagnement individuel avec suivi hebdomadaire et ajustements validés.')}</p>
                <ul className="small" style={{ paddingLeft: 18, margin: '8px 0' }}>
                  <li>{t('Bilan initial : objectif, habitudes et contraintes')}</li>
                  <li>{t('Plan nutrition personnalisé sur 30 jours')}</li>
                  <li>{t('4 bilans hebdomadaires et ajustements proposés')}</li>
                  <li>{t('Relecture et validation avant chaque nouvelle version')}</li>
                </ul>
                <button
                  type="button"
                  className="secondary"
                  style={{ marginTop: 'auto', width: '100%', borderColor: '#27e5a7', color: '#27e5a7' }}
                  onClick={() => {
                    setCheckoutPlan('coaching_monthly');
                    setCheckoutError('');
                    setTimeout(() => document.getElementById('coachCheckoutForm')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
                  }}
                >
                  {t('S’abonner 99 CHF / mois · Carte →')}
                </button>
              </article>
            </div>

            {checkoutPlan && (
              <form
                id="coachCheckoutForm"
                onSubmit={handleStartStripeCheckout}
                className="coach-form-card"
              >
                <div className="coach-form-header">
                  <div>
                    <div className="eyebrow">{t('Paiement sécurisé Stripe')}</div>
                    <h3 style={{ margin: '4px 0 0', fontSize: 22, color: '#fff' }}>
                      {checkoutPlan === 'coaching_monthly'
                        ? `${t('Coaching individuel')} · 99 CHF / ${locale === 'en' ? 'month' : locale === 'de' ? 'Monat' : locale === 'it' ? 'mese' : 'mois'}`
                        : `Premium · 39 CHF`}
                    </h3>
                    <div className="coach-form-badges">
                      <span>{t(goal === 'muscle' ? 'Prise de muscle' : goal === 'weight' ? 'Perte de poids' : 'Maintien du poids')}</span>
                      <span>{t(diet === 'classic' ? 'Classique' : diet === 'veg' ? 'Végétarien' : 'Végétal')}</span>
                      <span>
                        {checkoutPlan === 'coaching_monthly'
                          ? t('Sans engagement · Résiliable à tout moment')
                          : t('Accès instantané · PDF 30 jours')}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    aria-label="Fermer"
                    style={{ minHeight: 38, minWidth: 38, padding: '6px 12px' }}
                    onClick={() => setCheckoutPlan(null)}
                  >
                    ×
                  </button>
                </div>

                <div className="coach-form-grid">
                  <label>
                    {t('Nom complet')} *
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={checkoutName}
                      onChange={(e) => setCheckoutName(e.target.value)}
                      placeholder="Marc Dupont"
                    />
                  </label>
                  <label>
                    {t('E-mail pour recevoir ton accès')} *
                    <input
                      type="email"
                      required
                      value={checkoutEmail}
                      onChange={(e) => setCheckoutEmail(e.target.value)}
                      placeholder="nom@exemple.ch"
                    />
                  </label>
                  <label>
                    {t('Budget courses')}
                    <select value={checkoutBudget} onChange={(e) => setCheckoutBudget(e.target.value as any)}>
                      <option value="economique">{t('Économique')}</option>
                      <option value="equilibre">{t('Équilibré')}</option>
                      <option value="confort">{t('Confort')}</option>
                    </select>
                  </label>
                  <label>
                    {t('Préférences ou aliments à éviter (facultatif)')}
                    <input
                      type="text"
                      maxLength={300}
                      value={checkoutExcluded}
                      onChange={(e) => setCheckoutExcluded(e.target.value)}
                      placeholder="Ex : sans arachides, sans lactose"
                    />
                  </label>
                </div>

                <label className="coach-consent-box">
                  <input
                    type="checkbox"
                    checked={checkoutConsent}
                    onChange={(e) => setCheckoutConsent(e.target.checked)}
                  />
                  <span>{t('J’accepte les CGV et le traitement de mes préférences pour générer mon programme NutriFit.')}</span>
                </label>

                {checkoutError && <p className="error" role="alert" style={{ marginBottom: 10 }}>{checkoutError}</p>}

                <button type="submit" className="primary" disabled={checkoutLoading} style={{ width: '100%' }}>
                  {checkoutLoading
                    ? t('Redirection vers Stripe...')
                    : checkoutPlan === 'coaching_monthly'
                    ? t('S’abonner 99 CHF / mois · Carte →')
                    : t('Payer 39 CHF · Carte / TWINT →')}
                </button>

                <div className="coach-trust-bar">
                  <span>🔒 SSL · {t('Paiement sécurisé Stripe')}</span>
                  <span>
                    {checkoutPlan === 'coaching_monthly'
                      ? t('Carte · Apple Pay · Google Pay')
                      : t('Carte · Apple Pay · TWINT')}
                  </span>
                </div>
              </form>
            )}
          </section>
        )}

        {/* 3-Step Questionnaire */}
        {!showResult && (
          <section className="panel" id="quiz" aria-label={t('Questionnaire')}>
            <div className="progress" aria-hidden="true">
              <div className={step >= 0 ? 'active' : ''} />
              <div className={step >= 1 ? 'active' : ''} />
              <div className={step >= 2 ? 'active' : ''} />
            </div>
            <div className="small" id="counter">
              {t(`Étape ${step + 1} sur 3`)}
            </div>

            {step === 0 && (
              <div>
                <h2 style={{ marginTop: 8 }}>{t('Quel est ton objectif ?')}</h2>
                <p className="muted">{t('Choisis le parcours qui te correspond.')}</p>
                <div className="choices" id="goals">
                  {[
                    { val: 'muscle' as const, icon: '💪', title: 'Prise de muscle', desc: 'Manger suffisamment et varier les protéines.' },
                    { val: 'weight' as const, icon: '🌿', title: 'Perte de poids', desc: 'Avancer progressivement, sans restriction extrême.' },
                    { val: 'well' as const, icon: '☀️', title: 'Maintien du poids', desc: 'Maintenir ton poids et une alimentation équilibrée.' },
                  ].map((item) => (
                    <button
                      key={item.val}
                      type="button"
                      className="choice"
                      aria-pressed={goal === item.val}
                      onClick={() => setGoal(item.val)}
                    >
                      <span className="icon">{item.icon}</span>
                      <span>{t(item.title)}</span>
                      <small>{t(item.desc)}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h2 style={{ marginTop: 8 }}>{t('Comment préfères-tu manger ?')}</h2>
                <p className="muted">{t('Nous adaptons les exemples de repas à ton choix.')}</p>
                <div className="choices">
                  {[
                    { val: 'classic' as const, icon: '🍽️', title: 'Classique', desc: 'Alimentation variée.' },
                    { val: 'veg' as const, icon: '🥦', title: 'Végétarien', desc: 'Sans viande ni poisson.' },
                    { val: 'plant' as const, icon: '🌱', title: 'Végétal', desc: 'Sans produits animaux.' },
                  ].map((item) => (
                    <button
                      key={item.val}
                      type="button"
                      className="choice"
                      aria-pressed={diet === item.val}
                      onClick={() => setDiet(item.val)}
                    >
                      <span className="icon">{item.icon}</span>
                      <span>{t(item.title)}</span>
                      <small>{t(item.desc)}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h2 style={{ marginTop: 8 }}>{t('Quelle place pour les compléments ?')}</h2>
                <p className="muted">{t('Le programme fonctionne aussi sans complément.')}</p>
                <div className="choices supplement-choices">
                  {[
                    { val: 'none' as const, icon: '🥗', title: 'Aucun complément', desc: 'Programme alimentaire uniquement.' },
                    { val: 'more' as const, icon: '🛍️', title: 'Avec compléments', desc: 'Une sélection adaptée à ton objectif.' },
                  ].map((item) => (
                    <button
                      key={item.val}
                      type="button"
                      className="choice"
                      aria-pressed={supplementsPref === item.val}
                      onClick={() => setSupplementsPref(item.val)}
                    >
                      <span className="icon">{item.icon}</span>
                      <span>{t(item.title)}</span>
                      <small>{t(item.desc)}</small>
                    </button>
                  ))}
                </div>
                <label className="check">
                  <input
                    id="adult"
                    type="checkbox"
                    checked={adultConfirmed}
                    onChange={(e) => setAdultConfirmed(e.target.checked)}
                  />
                  <span>{t('J’ai 18 ans ou plus. Ce guide m’aide à organiser mes repas, sans remplacer un suivi médical.')}</span>
                </label>
                {stepError && (
                  <p className="error" id="error" role="alert">
                    {stepError}
                  </p>
                )}
              </div>
            )}

            <div className="actions">
              {step > 0 ? (
                <button type="button" className="secondary" id="prev" onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2)}>
                  {t('Retour')}
                </button>
              ) : (
                <span className="small" id="time">
                  {t('3 questions · gratuit')}
                </span>
              )}
              <button type="button" className="primary" id="next" onClick={handleStepNext}>
                {step === 2 ? t('Voir mon programme') : t('Continuer')}
              </button>
            </div>
          </section>
        )}

        {/* Active Plan Result */}
        {showResult && (
          <section id="result" ref={resultRef}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <div>
                <div className="eyebrow">{t('Ton parcours')}</div>
                <h2 id="resultTitle">
                  {t(goal === 'muscle' ? 'Prise de muscle' : goal === 'weight' ? 'Perte de poids' : 'Maintien du poids')}
                </h2>
              </div>
              <button type="button" className="secondary" id="edit" onClick={() => setShowResult(false)}>
                {t('Modifier mes choix')}
              </button>
            </div>

            {/* Optional Adult Calorie Calculator */}
            <section className="panel" style={{ marginBottom: 20 }} aria-label={t('Estimer mes besoins caloriques')}>
              <div className="eyebrow">{t('Repère personnalisé facultatif')}</div>
              <h3>{t('Combien de calories par jour ?')}</h3>
              <p className="muted">
                {t('Renseigne quelques informations pour estimer tes besoins. Les données restent dans ton navigateur et ne sont pas enregistrées.')}
              </p>
              <form id="calorieForm" onSubmit={handleCalorieSubmit}>
                <div className="cal-fields">
                  <label>
                    {t('Âge (ans)')}
                    <input
                      id="calAge"
                      type="number"
                      inputMode="numeric"
                      min={19}
                      max={78}
                      placeholder="30"
                      value={calAge}
                      onChange={(e) => {
                        setCalAge(e.target.value);
                        setCalResult(null);
                      }}
                      required
                    />
                  </label>
                  <label>
                    {t('Taille (cm)')}
                    <input
                      id="calHeight"
                      type="number"
                      inputMode="decimal"
                      min={120}
                      max={230}
                      placeholder="175"
                      value={calHeight}
                      onChange={(e) => {
                        setCalHeight(e.target.value);
                        setCalResult(null);
                      }}
                      required
                    />
                  </label>
                  <label>
                    {t('Poids (kg)')}
                    <input
                      id="calWeight"
                      type="number"
                      inputMode="decimal"
                      min={35}
                      max={250}
                      step="0.1"
                      placeholder="75"
                      value={calWeight}
                      onChange={(e) => {
                        setCalWeight(e.target.value);
                        setCalResult(null);
                      }}
                      required
                    />
                  </label>
                  <label>
                    {t('Sexe pour le calcul')}
                    <select
                      id="calSex"
                      value={calSex}
                      onChange={(e) => {
                        setCalSex(e.target.value as CoachSex);
                        setCalResult(null);
                      }}
                      required
                    >
                      <option value="">{t('Choisir')}</option>
                      <option value="m">{t('Homme')}</option>
                      <option value="f">{t('Femme')}</option>
                      <option value="u">{t('Sans précision (fourchette élargie)')}</option>
                    </select>
                  </label>
                  <label className="cal-activity">
                    {t('Niveau d’activité quotidienne')}
                    <select
                      id="calActivity"
                      value={calActivity}
                      onChange={(e) => {
                        setCalActivity(e.target.value);
                        setCalResult(null);
                      }}
                      required
                    >
                      <option value="">{t('Choisir')}</option>
                      <option value="1.4">{t('Peu actif : surtout assis')}</option>
                      <option value="1.6">{t('Légèrement actif : marche et activité régulière')}</option>
                      <option value="1.8">{t('Actif : sport régulier et journée mobile')}</option>
                      <option value="2">{t('Très actif : activité physique importante')}</option>
                    </select>
                  </label>
                </div>

                <label className="check">
                  <input
                    id="calEligible"
                    type="checkbox"
                    checked={calEligible}
                    onChange={(e) => setCalEligible(e.target.checked)}
                    required
                  />
                  <span>
                    {t(
                      'Je suis adulte et je n’ai pas de situation nécessitant un suivi nutritionnel médical (grossesse, allaitement, maladie ou trouble alimentaire).'
                    )}
                  </span>
                </label>
                <button className="primary" type="submit">
                  {t('Estimer mes calories')}
                </button>
              </form>

              {calResult && (
                <div id="calOutput" aria-live="polite" style={{ marginTop: 14 }}>
                  {calResult.maintain && (
                    <div className="cal-result">
                      <div className="cal-stat">
                        <span>{t('Besoins d’entretien estimés')}</span>
                        <strong>{calResult.maintain}</strong>
                        <span>kcal / {locale === 'en' ? 'day' : locale === 'de' ? 'Tag' : locale === 'it' ? 'giorno' : 'jour'}</span>
                      </div>
                      {calResult.target && (
                        <div className="cal-stat">
                          <span>{t('Repère selon ton objectif')}</span>
                          <strong>{calResult.target}</strong>
                          <span>kcal / {locale === 'en' ? 'day' : locale === 'de' ? 'Tag' : locale === 'it' ? 'giorno' : 'jour'}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="notice">
                    {calResult.message} {t('Les menus ci-dessous restent des exemples indicatifs.')}
                  </div>
                </div>
              )}

              <details className="small" style={{ marginTop: 12 }}>
                <summary style={{ cursor: 'pointer' }}>{t('Comment est calculée cette estimation ?')}</summary>
                <p style={{ marginTop: 8 }}>
                  {t(
                    'Cette estimation est disponible pour les adultes de 19 à 78 ans, tranche d’âge étudiée. Métabolisme de repos : équation Mifflin–St Jeor (1990), multipliée par un niveau d\'activité indicatif.'
                  )}{' '}
                  <a
                    href="https://pubmed.ncbi.nlm.nih.gov/2305711/"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#27e5a7', textDecoration: 'underline' }}
                  >
                    PubMed 2305711
                  </a>
                </p>
              </details>
            </section>

            <div className="grid">
              <div>
                {/* 7-Day Meal Plan */}
                <div className="panel">
                  <h3>{t("Une semaine d'idées repas")}</h3>
                  <p className="muted">
                    {t(
                      goal === 'muscle'
                        ? 'Privilégie des repas réguliers, des féculents et des sources variées de protéines, en complément de ton entraînement.'
                        : goal === 'weight'
                        ? 'Mise sur la régularité, les légumes, les fibres et des repas rassasiants. Pas de restriction extrême.'
                        : 'Varie les fruits, légumes, sources de protéines, féculents et bonnes matières grasses.'
                    )}
                  </p>

                  <div className="tabs" role="tablist" aria-label={t('Jour de la semaine')} id="tabs">
                    {dayNamesFr.map((dFr, idx) => (
                      <button
                        key={dFr}
                        type="button"
                        role="tab"
                        className="tab"
                        aria-selected={activeDay === idx}
                        onClick={() => setActiveDay(idx)}
                      >
                        {t(dFr)}
                      </button>
                    ))}
                  </div>

                  <div className="daily-macro-card">
                    <div className="eyebrow">{t('Total estimé de la journée')}</div>
                    <div className="macro-badges">
                      <span>
                        <strong>{formatMacroNum(currentDayPlan.total.k, locale)}</strong> kcal
                      </span>
                      <span>
                        <strong>{formatMacroNum(currentDayPlan.total.p, locale)}</strong> g {t('protéines')}
                      </span>
                      <span>
                        <strong>{formatMacroNum(currentDayPlan.total.c, locale)}</strong> g {t('glucides')}
                      </span>
                      <span>
                        <strong>{formatMacroNum(currentDayPlan.total.f, locale)}</strong> g {t('lipides')}
                      </span>
                    </div>
                  </div>

                  <div id="meals">
                    {currentDayPlan.meals.map((meal) => (
                      <article key={meal.name} className="meal-detail">
                        <h4>{meal.name}</h4>
                        <table className="meal-table">
                          <thead>
                            <tr>
                              <th scope="col">{t('Aliment / préparation')}</th>
                              <th scope="col">{t('Poids')}</th>
                              <th scope="col">P (g)</th>
                              <th scope="col">G (g)</th>
                              <th scope="col">L (g)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {meal.rows.map((row) => (
                              <tr key={`${meal.name}-${row.key}`}>
                                <td>
                                  {row.name}
                                  <small>{row.prep}</small>
                                </td>
                                <td>{row.grams} g</td>
                                <td>{formatMacroNum(row.p, locale)}</td>
                                <td>{formatMacroNum(row.c, locale)}</td>
                                <td>{formatMacroNum(row.f, locale)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <div className="macro-badges">
                          <span>
                            <strong>{formatMacroNum(meal.total.k, locale)}</strong> kcal
                          </span>
                          <span>
                            <strong>{formatMacroNum(meal.total.p, locale)}</strong> g
                          </span>
                          <span>
                            <strong>{formatMacroNum(meal.total.c, locale)}</strong> g
                          </span>
                          <span>
                            <strong>{formatMacroNum(meal.total.f, locale)}</strong> g
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>

                  <p className="small" style={{ marginTop: 12 }}>
                    {t(
                      'Apports nutritionnels estimés à partir de USDA FoodData Central, SR Legacy (avril 2018). Glucides disponibles approximés (glucides totaux moins fibres) ; énergie issue de la base. Les valeurs varient selon la marque, la cuisson et la préparation. Les compléments éventuels ne sont pas compris dans les totaux.'
                    )}{' '}
                    <a
                      href="https://fdc.nal.usda.gov/"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: '#27e5a7', textDecoration: 'underline' }}
                    >
                      fdc.nal.usda.gov
                    </a>
                  </p>
                  <div className="notice">
                    {t(
                      'Ces menus sont des idées pour t’aider à manger selon ton objectif. Adapte les portions à tes besoins. En cas d’allergie, de maladie, de grossesse ou de traitement, demande conseil à un professionnel de santé.'
                    )}
                  </div>
                </div>

                {/* Shopping List */}
                <div className="panel" style={{ marginTop: 16 }}>
                  <h3>{t('Liste de courses indicative')}</h3>
                  <p className="muted">
                    {t('Tes courses pour la semaine : les poids correspondent à la préparation indiquée. Coche les aliments au fur et à mesure.')}
                  </p>
                  <ul className="list" id="shopping">
                    {weeklyPlan.shopping.map((item) => (
                      <li key={item.key}>
                        <label>
                          <input type="checkbox" style={{ accentColor: '#27e5a7' }} />
                          <span>
                            {item.name} · {formatMacroNum(item.grams, locale)} g <small>({item.prep})</small>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right Column: Live Supplements Selection + PDF + Real Store Cart Transfer */}
              <aside className="panel">
                <div className="eyebrow">{t('Sélection NutriFit')}</div>
                <h3>{t('Les compléments, en option')}</h3>
                <p className="small">
                  {t(
                    'Compose librement ta sélection NutriFit. Prix et stocks vérifiés en direct depuis NutriFitness.ch. Les compléments restent facultatifs.'
                  )}
                </p>

                {supplementsPref === 'none' ? (
                  <div className="notice">
                    {t('Aucun complément sélectionné. Ton programme alimentaire reste accessible.')}
                  </div>
                ) : (
                  <div id="products">
                    {visibleAliases.map((alias) => {
                      const live = catalogue[alias];
                      const copy = PROD_COPY_FR[alias];
                      const chosenVar = live ? getChosenVariant(live) : undefined;
                      const isAdded = selection.some((s) => s.alias === alias);
                      const unitPrice = chosenVar ? (isSwissDest ? chosenVar.priceChf : chosenVar.priceEur) : live?.priceChf;
                      const curr = isSwissDest ? 'CHF' : 'EUR';
                      const qty = selectedQuantities[alias] || 1;
                      const maxAvail = chosenVar
                        ? isSwissDest
                          ? chosenVar.stockGeneva > 0
                            ? chosenVar.stockGeneva
                            : live.shippingOrigin !== 'switzerland'
                            ? chosenVar.stockPortugal
                            : 0
                          : live.shippingOrigin !== 'switzerland'
                          ? chosenVar.stockPortugal
                          : 0
                        : 0;

                      return (
                        <article key={alias} className="product">
                          {live?.packImages?.length ? (
                            <div className={`product-photo ${live.packImages.length > 1 ? 'duo' : ''}`}>
                              {live.packImages.map((src, idx) => (
                                <img key={src} src={src} alt={`${t(copy.name)} #${idx + 1}`} />
                              ))}
                            </div>
                          ) : (
                            <div className="pack" aria-hidden="true">
                              {copy.brand.slice(0, 6).toUpperCase()}
                            </div>
                          )}

                          <div>
                            <h3 style={{ fontSize: 16 }}>{t(copy.name)}</h3>
                            <span className="small">{copy.brand}</span>
                            <p className="small" style={{ margin: '5px 0 8px' }}>
                              {t(copy.desc)}
                            </p>

                            {unitPrice !== null && unitPrice !== undefined ? (
                              <p style={{ color: '#27e5a7', fontWeight: 750, margin: '4px 0' }}>
                                {curr} {Number(unitPrice).toFixed(2)}{' '}
                                <small style={{ color: '#aebabc', fontWeight: 500 }}>
                                  {chosenVar?.inStockForCountry
                                    ? chosenVar.stockGeneva > 0 && isSwissDest
                                      ? '🇨🇭 Stock Genève'
                                      : '🇵🇹 Hub Europe'
                                    : '(Indisponible)'}
                                </small>
                              </p>
                            ) : (
                              <p className="small">{t('À vérifier en boutique')}</p>
                            )}

                            <div
                              style={{
                                background: '#132824',
                                borderLeft: '3px solid #27e5a7',
                                padding: 8,
                                borderRadius: 7,
                                fontSize: 13,
                                margin: '8px 0',
                              }}
                            >
                              <b>{t('Quand le prendre ?')}</b>
                              <br />
                              {t(TIMING_FR[alias])}
                            </div>

                            {/* Live Variant + Quantity Controls */}
                            {live?.cartable && live.variants.length > 0 && (
                              <div style={{ display: 'grid', gap: 6, marginBottom: 8 }}>
                                {live.variants.length > 1 && (
                                  <label className="variant-select">
                                    <span>{t('Saveur souhaitée')}</span>
                                    <select
                                      value={chosenVar?.id || ''}
                                      onChange={(e) => {
                                        const nextVarId = e.target.value;
                                        setSelectedVariants((prev) => ({ ...prev, [alias]: nextVarId }));
                                        setSelection((prev) =>
                                          prev.map((row) => (row.alias === alias ? { ...row, variantId: nextVarId } : row))
                                        );
                                      }}
                                    >
                                      {live.variants.map((v) => (
                                        <option key={v.id} value={v.id} disabled={!v.inStockForCountry}>
                                          {v.flavor}
                                          {v.format && v.format !== '1 unité' ? ` (${v.format})` : ''} — {curr}{' '}
                                          {(isSwissDest ? v.priceChf : v.priceEur).toFixed(2)}
                                          {!v.inStockForCountry ? ' (Épuisé)' : ''}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                )}

                                <label className="variant-select" style={{ gridTemplateColumns: 'auto 80px', alignItems: 'center' }}>
                                  <span>{locale === 'en' ? 'Qty:' : 'Quantité :'}</span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={Math.max(1, Math.min(10, maxAvail))}
                                    value={qty}
                                    onChange={(e) => {
                                      const val = Math.max(1, Math.min(10, Math.min(maxAvail || 1, Number(e.target.value) || 1)));
                                      setSelectedQuantities((prev) => ({ ...prev, [alias]: val }));
                                      setSelection((prev) =>
                                        prev.map((row) => (row.alias === alias ? { ...row, quantity: val } : row))
                                      );
                                    }}
                                    style={{
                                      background: '#101719',
                                      border: '1px solid #526763',
                                      borderRadius: 8,
                                      padding: '6px 8px',
                                      color: '#fff',
                                    }}
                                  />
                                </label>
                              </div>
                            )}

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                              {live?.cartable ? (
                                <button
                                  type="button"
                                  className="secondary"
                                  disabled={isAdded}
                                  data-add={alias}
                                  onClick={() => handleToggleProduct(alias)}
                                  style={{ minHeight: 40, padding: '8px 12px', fontSize: 13 }}
                                >
                                  {isAdded ? t('✓ Ajouté') : t('Ajouter à ma sélection')}
                                </button>
                              ) : (
                                <a
                                  className="secondary"
                                  href={buildAttributedUrl(live?.url || 'https://nutrifitness.ch/contact/')}
                                  style={{ minHeight: 40, padding: '8px 12px', fontSize: 13 }}
                                >
                                  {t('Voir en boutique')}
                                </a>
                              )}

                              {live?.url && (
                                <a
                                  href={buildAttributedUrl(live.url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ color: '#27e5a7', fontSize: 13, textDecoration: 'underline' }}
                                >
                                  {t('Fiche produit ↗')}
                                </a>
                              )}
                            </div>

                            <details style={{ marginTop: 8, fontSize: 12, color: '#aebabc' }}>
                              <summary style={{ cursor: 'pointer', color: '#27e5a7', fontWeight: 700 }}>
                                {t('Détails et disponibilité')}
                              </summary>
                              <p style={{ marginTop: 6 }}>{t(copy.detail)}</p>
                            </details>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Free 7-day PDF Panel */}
                <div
                  className="download-card"
                  id="downloadPanel"
                  style={{
                    margin: '18px 0',
                    padding: 16,
                    border: '1px solid #39705e',
                    borderRadius: 14,
                    background: '#142b26',
                  }}
                >
                  <div className="eyebrow">{t('À emporter partout')}</div>
                  <h3>{t('Ton programme est prêt !')}</h3>
                  <p className="muted" style={{ fontSize: 14 }}>
                    {t(
                      'Télécharge ton guide PDF avec les 7 jours de repas, les macros, la liste de courses et les compléments que tu as ajoutés à ta sélection. Aucun e-mail nécessaire.'
                    )}
                  </p>
                  <button className="primary" id="downloadGuide" type="button" onClick={handleDownloadFreePdf} style={{ marginTop: 10 }}>
                    {t('Télécharger mon guide PDF ↓')}
                  </button>
                  {pdfUrl && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                      <a className="secondary" href={pdfUrl} target="_blank" rel="noopener noreferrer" style={{ minHeight: 40, padding: '8px 12px' }}>
                        {t('Ouvrir le PDF ↗')}
                      </a>
                    </div>
                  )}
                  {pdfStatus && (
                    <p className="small" aria-live="polite" style={{ marginTop: 8 }}>
                      {pdfStatus}
                    </p>
                  )}
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #2b4d42' }}>
                    {activeEntitlement ? (
                      <a
                        className="secondary"
                        style={{ width: '100%', textAlign: 'center', borderColor: '#27e5a7', color: '#27e5a7' }}
                        href={`/api/coach/pdf/premium?token=${encodeURIComponent(activeEntitlement.token)}`}
                        download
                      >
                        {t('Télécharger mon PDF 30 jours ↓')}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="secondary"
                        style={{ width: '100%', borderColor: '#27e5a7', color: '#27e5a7' }}
                        onClick={() => {
                          setShowResult(false);
                          setCheckoutPlan('premium_30d');
                          setTimeout(() => document.getElementById('offers')?.scrollIntoView({ behavior: 'smooth' }), 60);
                        }}
                      >
                        {t('Payer 39 CHF · Carte / TWINT →')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Selection Cart & Store Cart Transfer */}
                <div className="cart" id="selectionCart">
                  <h3>
                    {t('Ma sélection de produits')} <span id="count">({selectionSummary.countItems})</span>
                  </h3>
                  <div id="cartItems">
                    {selectionSummary.lines.length === 0 ? (
                      <p className="muted">{t('Ta sélection est vide.')}</p>
                    ) : (
                      selectionSummary.lines.map((line) => (
                        <div key={line.alias} className="cart-line">
                          <span style={{ fontSize: 13 }}>
                            {t(line.name)}
                            {line.flavor && line.flavor !== 'Standard' ? ` · ${line.flavor}` : ''} × {line.qty} — {selectionSummary.currency}{' '}
                            {(line.unitPrice * line.qty).toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSelection(line.alias)}
                            aria-label={`${t('Retirer')} ${line.name}`}
                            style={{ background: 'none', border: 0, color: '#aebabc', fontSize: 20, cursor: 'pointer' }}
                          >
                            ×
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {selectionSummary.lines.length > 0 && (
                    <>
                      <p style={{ color: '#27e5a7', fontWeight: 750, margin: '10px 0 6px' }}>
                        Total : {selectionSummary.currency} {selectionSummary.totalChf.toFixed(2)}
                      </p>
                      <button
                        className="primary"
                        id="prepareOrder"
                        type="button"
                        disabled={isTransferring || catalogueLoading}
                        onClick={handlePrepareOrder}
                        style={{ width: '100%', marginTop: 8 }}
                      >
                        {isTransferring ? t('Ajout au panier...') : t('Préparer ma commande →')}
                      </button>
                    </>
                  )}

                  {cartError && (
                    <p className="error" role="alert" style={{ marginTop: 8 }}>
                      {cartError}
                    </p>
                  )}
                  {cartNotice && (
                    <p className="small" style={{ color: '#27e5a7', marginTop: 8 }}>
                      {cartNotice}
                    </p>
                  )}
                </div>
              </aside>
            </div>

            {/* Weekly Habit Tracker */}
            <section className="panel" id="weeklyTracker" style={{ marginTop: 20 }}>
              <div className="eyebrow">{t('Mon suivi hebdomadaire')}</div>
              <h3>{t('Une petite action chaque jour')}</h3>
              <p className="muted">
                {t('Coche les jours où tu as pris un moment pour organiser tes repas ou ton activité, à ton rythme. Pas de pesée obligatoire.')}
              </p>
              <div className="tracker-count" id="trackerCount">
                {checkedCount} / 7 {locale === 'en' ? 'days' : locale === 'de' ? 'Tage' : locale === 'it' ? 'giorni' : 'jours'}
              </div>
              <div id="trackerDays" className="tracker-days">
                {dayNamesFr.map((dFr, idx) => (
                  <label key={dFr}>
                    {t(dFr)}
                    <input
                      type="checkbox"
                      aria-label={`${t(dFr)} suivi`}
                      checked={trackerChecks[idx]}
                      onChange={(e) => handleTrackerToggle(idx, e.target.checked)}
                      style={{ accentColor: '#27e5a7', width: 20, height: 20 }}
                    />
                  </label>
                ))}
              </div>
              <label className="check">
                <input
                  id="trackerRemember"
                  type="checkbox"
                  checked={trackerRemember}
                  onChange={(e) => handleTrackerRememberChange(e.target.checked)}
                />
                <span>{t('Conserver mes coches dans ce navigateur uniquement (facultatif).')}</span>
              </label>
              <button className="secondary" id="trackerClear" type="button" onClick={handleTrackerReset}>
                {t('Réinitialiser mon suivi')}
              </button>
              <p className="small" id="trackerFeedback" aria-live="polite" style={{ marginTop: 8 }}>
                {trackerFeedback || t('Aucune donnée envoyée à NutriFit.')}
              </p>
            </section>
          </section>
        )}

        {/* Founder Story */}
        <section
          className="panel"
          id="marcoStory"
          aria-label={t('Le parcours de Marco')}
          style={{ marginTop: 24, borderColor: '#427967', background: 'linear-gradient(135deg,#152b23,#121819)' }}
        >
          <div style={{ textAlign: 'center', maxWidth: 720, margin: 'auto' }}>
            <div className="eyebrow">{t('Le parcours de Marco')}</div>
            <h2>{t('15 ans d’évolution personnelle')}</h2>
            <div className="story-metric">+30 kg</div>
            <p className="muted">{t('Un parcours construit au fil des années, entre entraînement, régularité et alimentation.')}</p>
          </div>
          <div className="story-grid">
            <figure>
              <img src="/coach/assets/parcours/avant.png" width={430} height={540} alt={t('Photo personnelle de Marco avant son évolution physique')} loading="lazy" />
              <figcaption>
                {t('AVANT')}
                <br />
                <span className="story-weight">54 kg</span>
                <br />
                <span className="small">1,97 m</span>
              </figcaption>
            </figure>
            <figure>
              <img src="/coach/assets/parcours/apres.png" width={430} height={540} alt={t('Photo personnelle de Marco après son évolution physique')} loading="lazy" />
              <figcaption>
                {t('AUJOURD’HUI')}
                <br />
                <span className="story-weight">84 kg</span>
                <br />
                <span className="small">1,97 m</span>
              </figcaption>
            </figure>
          </div>
          <p className="small" style={{ textAlign: 'center' }}>
            {t('Mon parcours personnel sur 15 ans. Chaque parcours est différent.')}
          </p>
        </section>

        {/* Video Gallery */}
        <section className="panel" id="marcoReels" aria-label={t('Les conseils de Marco')} style={{ marginTop: 24 }}>
          <div>
            <div className="eyebrow">{t('L’expérience NutriFit')}</div>
            <h2>{t('Les conseils de Marco')}</h2>
            <p className="muted">{t('Nutrition, compléments et entraînement : retrouve Marco en vidéo sur Instagram.')}</p>
          </div>
          <div className="reel-grid">
            <figure className="reel-card">
              <img src="/coach/assets/reels/cafe-full.jpg" alt="Marco — Café et nutrition" loading="lazy" width={340} height={455} />
              <figcaption>{t('Café et nutrition')}</figcaption>
            </figure>
            <figure className="reel-card">
              <img src="/coach/assets/reels/conseils-full.jpg" alt="Marco — Les erreurs fréquentes" loading="lazy" width={340} height={455} />
              <figcaption>{t('Les erreurs fréquentes')}</figcaption>
            </figure>
            <figure className="reel-card">
              <img src="/coach/assets/reels/calories-full.jpg" alt="Marco — Repères alimentaires" loading="lazy" width={340} height={455} />
              <figcaption>{t('Repères alimentaires')}</figcaption>
            </figure>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <a className="secondary" href="https://www.instagram.com/reel/DM0iKcook3a/" target="_blank" rel="noopener noreferrer">
              {t('vidéo : bcaa / eaa')}
            </a>
            <a className="secondary" href="https://www.instagram.com/reel/DPWANxzAq66/" target="_blank" rel="noopener noreferrer">
              {t('vidéo : créatine')}
            </a>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0 14px' }}>
            <a className="instagram-button" href="https://www.instagram.com/nutrifitness.ch/" target="_blank" rel="noopener noreferrer">
              @nutrifitness.ch
            </a>
          </div>
          <p className="small">{t('Aperçus de véritables vidéos NutriFit en français. Les vidéos sont disponibles sur le compte Instagram.')}</p>
        </section>

        {/* Store Showcase */}
        <section className="panel" aria-label={t('La boutique NutriFit')} id="boutique" style={{ marginTop: 24, display: 'grid', gap: 20 }}>
          <div>
            <div className="eyebrow">{t('Une vraie boutique depuis 2015')}</div>
            <h2>{t('Viens découvrir NutriFit à Genève.')}</h2>
            <p className="muted">
              {t('Compléments alimentaires, nutrition et conseils en magasin. Retrouve les produits de plusieurs marques et l’univers UFOLABZ 🛸.')}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', margin: '14px 0' }}>
              <a className="instagram-button" href="https://www.instagram.com/ufolabz_official/" target="_blank" rel="noopener noreferrer">
                @ufolabz_official
              </a>
            </div>
            <p>
              <b>34 rue des Pâquis</b>
              <br />
              1201 {t('Genève')}, {t('Suisse')}
            </p>
            <div className="boutique-site-links" style={{ marginTop: 12 }}>
              <Link className="primary" href="/">
                {t('Visiter nutrifitness.ch')}
              </Link>
              <a className="primary" href="https://ufolabz.com/" target="_blank" rel="noopener noreferrer">
                {t('Visiter ufolabz.com 🛸')}
              </a>
            </div>
          </div>
          <div className="boutique-gallery">
            <figure>
              <div className="frame">
                <img loading="lazy" src="/coach/assets/boutique-rayons-lumineux.jpg" alt={t('Vue d’ensemble des rayons')} />
              </div>
              <figcaption className="small" style={{ marginTop: 6 }}>{t('Vue d’ensemble des rayons')}</figcaption>
            </figure>
            <figure>
              <div className="frame">
                <img loading="lazy" src="/coach/assets/boutique-rayon-nutrition-retouche.jpg" alt={t('Nutrition et protéines')} />
              </div>
              <figcaption className="small" style={{ marginTop: 6 }}>{t('Nutrition et protéines')}</figcaption>
            </figure>
            <figure>
              <div className="frame">
                <img loading="lazy" src="/coach/assets/boutique-rayon-complements.jpg" alt={t('Compléments et accessoires')} />
              </div>
              <figcaption className="small" style={{ marginTop: 6 }}>{t('Compléments et accessoires')}</figcaption>
            </figure>
            <figure>
              <div className="frame">
                <img loading="lazy" src="/coach/assets/boutique-ufolabz.jpg" alt={t('UFOLABZ chez NutriFit')} />
              </div>
              <figcaption className="small" style={{ marginTop: 6 }}>{t('UFOLABZ chez NutriFit')}</figcaption>
            </figure>
          </div>
        </section>

        {/* FAQ */}
        <section className="panel faq" aria-label={t('Questions fréquentes')} style={{ marginTop: 24 }}>
          <div className="eyebrow">{t('Avant de commencer')}</div>
          <h2>{t('Questions fréquentes')}</h2>
          <details>
            <summary>{t('Le guide est-il gratuit ?')}</summary>
            <p className="muted" style={{ marginTop: 8 }}>{t('Oui. Tu peux consulter les menus, les grammages et les estimations de calories sans compte ni achat.')}</p>
          </details>
          <details>
            <summary>{t('Dois-je acheter des compléments ?')}</summary>
            <p className="muted" style={{ marginTop: 8 }}>{t('Non. Tu peux suivre le parcours alimentation uniquement. Les produits proposés sont des options, pas des obligations.')}</p>
          </details>
          <details>
            <summary>{t('Le guide convient-il à mes besoins médicaux ?')}</summary>
            <p className="muted" style={{ marginTop: 8 }}>{t('Les menus sont des repères pour adultes. Pour des besoins médicaux ou nutritionnels spécifiques, demande conseil à un professionnel qualifié.')}</p>
          </details>
          <details>
            <summary>{t('Où acheter les produits ?')}</summary>
            <p className="muted" style={{ marginTop: 8 }}>
              <Link href="/boutique/" style={{ color: '#27e5a7', textDecoration: 'underline' }}>
                NutriFitness.ch
              </Link>{' '}
              — 34 rue des Pâquis, 1201 Genève.
            </p>
          </details>
        </section>
      </main>
    </div>
  );
}
