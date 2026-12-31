import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SELECTION_LANDING_PAGES, getSelectionLandingBySlug } from '@/lib/landingPages';
import { PRODUCTS } from '@/lib/catalog';
import { getHiddenProductSlugs } from '@/lib/hiddenProducts';
import { formatMetaTitle, formatMetaDescription } from '@/lib/seo';
import BrandProductsClient from '@/app/marque/[slug]/BrandProductsClient';
import LandingPageTracker from '@/components/LandingPageTracker';
import {
  Award,
  ShieldCheck,
  Truck,
  Globe,
  CheckCircle2,
  Scale,
  HelpCircle,
  ChevronRight,
  ArrowRight
} from 'lucide-react';

export const revalidate = 60;
export const dynamicParams = false;

interface SelectionPageProps {
  params: { slug: string };
}

export async function generateStaticParams() {
  return SELECTION_LANDING_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: SelectionPageProps): Promise<Metadata> {
  const landing = getSelectionLandingBySlug(params.slug);
  if (!landing) {
    return { title: 'Sélection introuvable | NutriFitness.ch' };
  }

  const title = formatMetaTitle(landing.metaTitle);
  const description = formatMetaDescription(landing.metaDescription);
  const canonicalPath = `/selection/${landing.slug}/`;

  return {
    title,
    description,
    keywords: landing.targetKeywords,
    alternates: {
      canonical: canonicalPath,
      languages: {
        'fr-CH': canonicalPath,
        'fr-FR': canonicalPath,
        'fr-BE': canonicalPath,
        'fr-LU': canonicalPath,
        'x-default': canonicalPath,
      },
    },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      siteName: 'NutriFitness.ch',
      locale: 'fr_CH',
      alternateLocale: ['fr_FR', 'fr_BE'],
      type: 'website',
      images: ['/images/brand/logo.png'],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/images/brand/logo.png'],
    },
  };
}

export default async function SelectionLandingRoute({ params }: SelectionPageProps) {
  const landing = getSelectionLandingBySlug(params.slug);
  if (!landing) {
    notFound();
  }

  const hiddenSlugs = await getHiddenProductSlugs();
  const slugSet = new Set(landing.productSlugs.map((s) => s.toLowerCase()));
  const matchedProducts = PRODUCTS.filter((p) => {
    const slug = (p.slug?.fr || '').toLowerCase().trim();
    const id = (p.id || '').toLowerCase().trim();
    const cleanId = id.replace(/^prod-/, '');
    if (hiddenSlugs.has(slug) || hiddenSlugs.has(id) || hiddenSlugs.has(cleanId) || hiddenSlugs.has(`prod-${cleanId}`)) {
      return false;
    }
    return slugSet.has(slug);
  }).sort((a, b) => {
    const ai = landing.productSlugs.indexOf((a.slug?.fr || '').toLowerCase());
    const bi = landing.productSlugs.indexOf((b.slug?.fr || '').toLowerCase());
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: landing.h1,
    description: landing.metaDescription,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: matchedProducts.length,
      itemListElement: matchedProducts.map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: p.name.fr,
      })),
    },
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: landing.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <LandingPageTracker
        listId={`selection_${landing.slug}`}
        listName={landing.h1}
        products={matchedProducts}
        campaignType="seo_selection"
      />

      {/* Breadcrumb */}
      <nav aria-label="Fil d'Ariane" className="flex items-center gap-2 text-xs text-white/50">
        <Link href="/" className="hover:text-white transition-colors">Accueil</Link>
        <ChevronRight className="w-3 h-3 text-white/30" />
        <Link href="/boutique/" className="hover:text-white transition-colors">Boutique</Link>
        <ChevronRight className="w-3 h-3 text-white/30" />
        <span className="text-[#F80404] font-bold">{landing.badge}</span>
      </nav>

      {/* Hero */}
      <header className="p-6 sm:p-10 rounded-3xl bg-gradient-to-r from-black via-[#141414] to-black border border-white/10 shadow-2xl space-y-4">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F80404]/15 border border-[#F80404]/30 text-[#F80404] text-[11px] font-black uppercase tracking-wider font-heading">
            <Award className="w-3.5 h-3.5" /> {landing.badge}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#95d600]/10 border border-[#95d600]/25 text-[#95d600] text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" /> 0 Frais de Douane (CH &amp; UE)
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/80 text-[11px]">
            <Truck className="w-3.5 h-3.5" /> Suisse 1–2j · Europe 2–4j
          </span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-black uppercase text-white font-heading tracking-tight leading-tight">
          {landing.h1}
        </h1>

        <p className="text-xs sm:text-sm font-semibold text-[#95d600]">{landing.tagline}</p>
        <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-3xl">{landing.intro}</p>
      </header>

      {/* Highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {landing.highlights.map((h, idx) => (
          <div key={idx} className="p-5 rounded-2xl bg-[#141414] border border-white/10">
            <div className="flex items-center gap-2 mb-2 text-[#95d600]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <h2 className="text-xs font-black uppercase text-white font-heading">{h.title}</h2>
            </div>
            <p className="text-xs text-white/70 leading-relaxed">{h.detail}</p>
          </div>
        ))}
      </section>

      {/* Live Product Grid */}
      <section id="selection-produits">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/10">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-[#F80404] font-heading block">
              En Stock · Ajout Rapide
            </span>
            <h2 className="text-xl sm:text-2xl font-black uppercase text-white font-heading">
              Produits Recommandés
            </h2>
          </div>
          <span className="text-xs text-white/60 hidden sm:inline">Livraison offerte dès 75 CHF (CH)</span>
        </div>
        <BrandProductsClient products={matchedProducts} brandName={landing.badge} />
      </section>

      {/* Comparison Matrix */}
      <section>
        <div className="flex items-center gap-2.5 mb-5">
          <Scale className="w-5 h-5 text-[#F80404]" />
          <h2 className="text-xl sm:text-2xl font-black uppercase text-white font-heading">
            Tableau Comparatif Rapide
          </h2>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#141414]">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-black/50 text-[11px] uppercase tracking-wider text-white/60 font-heading">
                <th className="py-3.5 px-4">Produit</th>
                <th className="py-3.5 px-4">Objectif</th>
                <th className="py-3.5 px-4">Point Fort</th>
                <th className="py-3.5 px-4">Idéal Pour</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {landing.comparisonRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-white/[0.03]">
                  <td className="py-3.5 px-4 font-bold text-white">{row.product}</td>
                  <td className="py-3.5 px-4 text-[#95d600] font-semibold">{row.goal}</td>
                  <td className="py-3.5 px-4 text-white/80">{row.keySpec}</td>
                  <td className="py-3.5 px-4 text-white/70">{row.bestFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dual Logistics */}
      <section className="p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10">
        <div className="flex items-center gap-2 text-[#95d600] mb-3">
          <Globe className="w-5 h-5" />
          <span className="text-[11px] font-black uppercase tracking-widest font-heading">
            Expédition Double Hub : Suisse &amp; Union Européenne
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-white/75">
          <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
            <p className="font-bold text-white mb-1">🇨🇭 Suisse &amp; Liechtenstein (Stock Genève)</p>
            <p>Départ jour même avant 14h via PostPac Priority (1–2 jours), gratuit dès 75 CHF ou Click &amp; Collect 2h au 34 Rue des Pâquis.</p>
          </div>
          <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
            <p className="font-bold text-white mb-1">🇪🇺 France, Belgique &amp; Europe (Stock Portugal UE)</p>
            <p>Livraison européenne directe en 2–4 jours ouvrables sans passage en douane suisse ni TVA supplémentaire.</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto space-y-4">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-white/80 uppercase font-heading mb-2">
            <HelpCircle className="w-3.5 h-3.5 text-[#F80404]" /> Questions Fréquentes
          </div>
          <h2 className="text-2xl font-black uppercase text-white font-heading">Bien choisir vos compléments</h2>
        </div>
        <div className="space-y-3">
          {landing.faqs.map((faq, idx) => (
            <details key={idx} className="group bg-[#141414] rounded-2xl border border-white/10 p-5 cursor-pointer">
              <summary className="flex justify-between items-center text-xs sm:text-sm font-bold text-white group-open:text-[#F80404]">
                <span>{faq.q}</span>
                <span className="text-lg transition-transform group-open:rotate-45 ml-3">+</span>
              </summary>
              <p className="mt-3 text-xs sm:text-sm text-white/70 leading-relaxed border-t border-white/5 pt-3">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Related Links */}
      <div className="pt-6 border-t border-white/10 flex flex-wrap gap-3 justify-between items-center">
        <div className="flex flex-wrap gap-2">
          {landing.relatedLinks.map((lnk, i) => (
            <Link
              key={i}
              href={lnk.href}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-[#F80404] hover:text-black border border-white/10 text-xs font-bold text-white transition-all inline-flex items-center gap-1"
            >
              {lnk.label} <ArrowRight className="w-3 h-3" />
            </Link>
          ))}
        </div>
        <Link href="/boutique/" className="text-xs font-bold text-[#F80404] hover:underline">
          Tout le catalogue →
        </Link>
      </div>
    </div>
  );
}
