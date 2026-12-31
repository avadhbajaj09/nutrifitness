import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RETARGETING_LANDING_PAGES, getRetargetingLandingBySlug } from '@/lib/landingPages';
import { PRODUCTS } from '@/lib/catalog';
import { getHiddenProductSlugs } from '@/lib/hiddenProducts';
import BrandProductsClient from '@/app/marque/[slug]/BrandProductsClient';
import LandingPageTracker from '@/components/LandingPageTracker';
import { ShieldCheck, ArrowRight, CheckCircle2, HelpCircle, Zap } from 'lucide-react';

export const revalidate = 60;
export const dynamicParams = false;

interface OfferPageProps {
  params: { slug: string };
}

export async function generateStaticParams() {
  return RETARGETING_LANDING_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: OfferPageProps): Promise<Metadata> {
  const offer = getRetargetingLandingBySlug(params.slug);
  if (!offer) {
    return {
      title: 'Offre introuvable | NutriFitness.ch',
      robots: { index: false, follow: false },
    };
  }

  return {
    title: offer.metaTitle,
    description: offer.metaDescription,
    // Strictly noindex so paid retargeting landing pages never compete with organic SEO pages
    robots: { index: false, follow: false },
  };
}

export default async function RetargetingOfferPage({ params }: OfferPageProps) {
  const offer = getRetargetingLandingBySlug(params.slug);
  if (!offer) {
    notFound();
  }

  const hiddenSlugs = await getHiddenProductSlugs();
  const slugSet = new Set(offer.productSlugs.map((s) => s.toLowerCase()));
  const matchedProducts = PRODUCTS.filter((p) => {
    const slug = (p.slug?.fr || '').toLowerCase().trim();
    const id = (p.id || '').toLowerCase().trim();
    const cleanId = id.replace(/^prod-/, '');
    if (hiddenSlugs.has(slug) || hiddenSlugs.has(id) || hiddenSlugs.has(cleanId) || hiddenSlugs.has(`prod-${cleanId}`)) {
      return false;
    }
    return slugSet.has(slug);
  }).sort((a, b) => {
    const ai = offer.productSlugs.indexOf((a.slug?.fr || '').toLowerCase());
    const bi = offer.productSlugs.indexOf((b.slug?.fr || '').toLowerCase());
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6 space-y-10">
      <LandingPageTracker
        listId={`retargeting_${offer.slug}`}
        listName={offer.headline}
        products={matchedProducts}
        campaignType="retargeting_offer"
      />

      {/* Urgency / Proof Strip */}
      <div className="px-4 py-2.5 rounded-2xl bg-[#95d600]/10 border border-[#95d600]/30 text-center text-xs sm:text-sm font-bold text-[#95d600]">
        {offer.promoBanner}
      </div>

      {/* Conversion Hero */}
      <header className="p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-black via-[#141414] to-black border border-white/15 shadow-2xl text-center space-y-5">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#F80404]/15 border border-[#F80404]/30 text-[#F80404] text-[11px] font-black uppercase tracking-wider font-heading">
          <Zap className="w-3.5 h-3.5" /> {offer.audienceTag}
        </span>

        <h1 className="text-2xl sm:text-4xl font-black uppercase text-white font-heading tracking-tight leading-tight max-w-3xl mx-auto">
          {offer.headline}
        </h1>

        <p className="text-xs sm:text-base text-white/80 max-w-2xl mx-auto leading-relaxed">
          {offer.subheadline}
        </p>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href={offer.primaryCtaHref}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#F80404] hover:bg-red-600 text-black font-black text-xs sm:text-sm uppercase tracking-wider font-heading transition-colors shadow-lg"
          >
            {offer.primaryCtaLabel} <ArrowRight className="w-4 h-4" />
          </Link>
          {offer.secondaryCtaLabel && offer.secondaryCtaHref && (
            <Link
              href={offer.secondaryCtaHref}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs sm:text-sm transition-colors"
            >
              {offer.secondaryCtaLabel}
            </Link>
          )}
        </div>
      </header>

      {/* Objection Busters */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {offer.objectionBusters.map((item, idx) => (
          <div key={idx} className="p-5 rounded-2xl bg-[#141414] border border-white/10 space-y-2">
            <div className="flex items-center gap-2 text-[#95d600]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <h2 className="text-xs font-black uppercase text-white font-heading">{item.title}</h2>
            </div>
            <p className="text-xs text-white/75 leading-relaxed">{item.text}</p>
          </div>
        ))}
      </section>

      {/* Instant-Buy Product Grid */}
      <section id="offre-produits">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/10">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-[#F80404] font-heading block">
              Stock Immédiat · Ajout 1 Clic
            </span>
            <h2 className="text-xl sm:text-2xl font-black uppercase text-white font-heading">
              Sélection Recommandée Pour Vous
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-[#95d600] font-bold">
            <CheckCircle2 className="w-4 h-4" /> En stock CH &amp; UE
          </span>
        </div>

        <BrandProductsClient products={matchedProducts} brandName="NutriFitness" />
      </section>

      {/* Quick Objection FAQ */}
      <section className="max-w-3xl mx-auto space-y-3">
        <div className="flex items-center justify-center gap-2 text-xs font-bold text-white/80 uppercase font-heading mb-3">
          <HelpCircle className="w-4 h-4 text-[#F80404]" /> Questions Rapides
        </div>
        {offer.faqs.map((faq, idx) => (
          <details key={idx} className="group bg-[#141414] rounded-2xl border border-white/10 p-5 cursor-pointer">
            <summary className="flex justify-between items-center text-xs sm:text-sm font-bold text-white group-open:text-[#F80404]">
              <span>{faq.q}</span>
              <span className="text-lg transition-transform group-open:rotate-45 ml-3">+</span>
            </summary>
            <p className="mt-3 text-xs sm:text-sm text-white/70 leading-relaxed border-t border-white/5 pt-3">{faq.a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
