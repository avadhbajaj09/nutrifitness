import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ALL_BRANDS } from '@/lib/brands';
import { ShieldCheck, Truck, Globe, Award, ArrowRight, CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Sportnahrung, Whey Isolat & Creapure® Kreatin kaufen | Schweiz & Europa — NutriFitness.ch',
  description: 'Hochwertige Sportnahrung für die Schweiz, Deutschland & Österreich: CFM Whey Isolat laktosefrei, Creapure® Kreatin, ABE & Ghost Pre-Workout, Keto Snacks & Vitamine. Zollfreier Versand CH & EU.',
  keywords: [
    'supplements schweiz',
    'whey isolate laktosefrei kaufen',
    'creapure kreatin kaufen',
    'sportnahrung schweiz europa',
    'applied nutrition abe kaufen',
    'ghost pre workout kaufen',
    'bigman nutrition kaufen'
  ],
  alternates: {
    canonical: '/de/',
    languages: {
      'de': '/de/',
      'de-CH': '/de/',
      'de-DE': '/de/',
      'de-AT': '/de/',
      'en': '/en/',
      'fr-CH': '/',
      'x-default': '/',
    },
  },
  openGraph: {
    title: 'NutriFitness.ch — Sportnahrung, Whey Isolat & Creapure® für Schweiz & Europa',
    description: 'CFM Whey Isolat, Creapure® 99.99%, ABE & Ghost Pre-Workouts. Schneller, zollfreier Versand aus Genf (CH) & Portugal (EU).',
    url: '/de/',
    siteName: 'NutriFitness.ch',
    locale: 'de_CH',
    alternateLocale: ['de_DE', 'de_AT'],
    type: 'website',
    images: ['/images/brand/logo.png'],
  },
};

const TOP_BRAND_SLUGS = ['marvelous', 'pronutrition', 'dirty-squads', 'bigman', 'applied-nutrition', 'ghost'];

const CATEGORIES_DE = [
  { name: 'Whey Isolat & Proteinpulver', desc: 'CFM 90% laktosefreies Whey Isolat, Grass-Fed Whey, Beef- & vegane Proteine.', href: '/categorie/proteines/' },
  { name: 'Kreatin Monohydrat & Creapure®', desc: 'Deutsches Creapure® (99.99% Reinheit) & 200 Mesh Kreatin ab 9.90 CHF.', href: '/categorie/creatine/' },
  { name: 'Pre-Workout & Stim-Free Booster', desc: 'Applied Nutrition ABE, Ghost Pre-Workout & koffeinfreie Pump-Booster.', href: '/categorie/pre-workout-energie/' },
  { name: 'Vitamine, Magnesium & Zink', desc: 'Cheliertes Magnesium- & Zinkbisglycinat, Vitamin D3+K2, Omega-3 & Peptan®.', href: '/categorie/vitamines-mineraux/' },
  { name: 'Keto Snacks & Hafermehl', desc: 'Pronutrition Sandwich Keto Bars, Piadina Keto Wraps & mikronisiertes Hafermehl.', href: '/categorie/snacks-healthy-food/' },
  { name: 'EAA, BCAA & Intra-Workout', desc: 'Cluster Dextrin® 1kg, Amino X9 (9 EAA) & Kyowa Quality® L-Glutamin.', href: '/categorie/acides-amines-recuperation/' },
];

export default function GermanDachHubPage() {
  const topBrands = TOP_BRAND_SLUGS
    .map((slug) => ALL_BRANDS.find((b) => b.slug === slug))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Sportnahrung, Whey Isolat & Creapure® Kreatin — Schweiz & Europa',
    inLanguage: 'de',
    description: 'Zertifizierte Sportnahrung mit Doppel-Lager in Genf (Schweiz) und Portugal (EU) für schnellen, zollfreien Versand.',
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      {/* Hero */}
      <header className="p-6 sm:p-10 rounded-3xl bg-gradient-to-r from-black via-[#141414] to-black border border-white/10 shadow-2xl space-y-5">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F80404]/15 border border-[#F80404]/30 text-[#F80404] text-[11px] font-black uppercase tracking-wider font-heading">
            <Award className="w-3.5 h-3.5" /> Offizieller Händler Schweiz &amp; EU
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#95d600]/10 border border-[#95d600]/25 text-[#95d600] text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" /> 0 CHF / € Zollgebühren
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/80 text-[11px]">
            <Truck className="w-3.5 h-3.5" /> 1–2 Tage CH · 2–4 Tage DE &amp; AT
          </span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black uppercase text-white font-heading tracking-tight leading-tight">
          Sportnahrung, Whey Isolat &amp; Creapure® Kreatin für Schweiz &amp; Europa
        </h1>

        <p className="text-sm sm:text-base text-white/80 max-w-3xl leading-relaxed">
          NutriFitness liefert geprüfte Premium-Supplements in die gesamte <strong>Schweiz, nach Deutschland, Österreich und in die EU</strong>. Schweizer Bestellungen verlassen unser Lager in <strong>Genf</strong> (PostPac Priority 1–2 Tage), während EU-Bestellungen direkt aus unserem <strong>Portugal-Lager</strong> (2–4 Werktage) versendet werden — komplett ohne Zollgebühren.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/boutique/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F80404] hover:bg-red-600 text-black font-black text-xs sm:text-sm uppercase tracking-wider font-heading transition-colors"
          >
            Zum Online-Shop <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/marques/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs sm:text-sm transition-colors"
          >
            Alle Marken entdecken
          </Link>
          <Link
            href="/en/"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 text-xs font-bold transition-colors"
          >
            🇬🇧 English
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 text-xs font-bold transition-colors"
          >
            🇫🇷 Français
          </Link>
        </div>
      </header>

      {/* Top 6 Flagship Brands */}
      <section>
        <div className="mb-6">
          <span className="text-[10px] font-black uppercase tracking-widest text-[#F80404] font-heading block">
            Zertifizierte Markenqualität
          </span>
          <h2 className="text-2xl sm:text-3xl font-black uppercase text-white font-heading">
            Unsere Top 6 Sportnahrungs-Marken
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {topBrands.map((brand) => (
            <Link
              key={brand.slug}
              href={`/marque/${brand.slug}/`}
              className="group p-6 rounded-2xl bg-[#141414] border border-white/10 hover:border-[#F80404]/50 transition-all flex flex-col justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-2xl bg-black/60 border border-white/10 p-2 shrink-0">
                  <Image src={brand.logo} alt={brand.displayName} fill className="object-contain p-1.5" />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase text-white group-hover:text-[#F80404] font-heading transition-colors">
                    {brand.displayName}
                  </h3>
                  <p className="text-[11px] text-[#95d600] font-semibold">
                    {brand.originCountry || 'Originalware'} · {brand.count}+ Produkte
                  </p>
                </div>
              </div>
              <p className="text-xs text-white/70 leading-relaxed">
                {brand.tagline || brand.metaDescription}
              </p>
              <span className="text-xs font-bold text-[#F80404] inline-flex items-center gap-1">
                {brand.displayName} Produkte ansehen <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Core Categories */}
      <section>
        <div className="mb-6">
          <span className="text-[10px] font-black uppercase tracking-widest text-[#F80404] font-heading block">
            Nach Trainingsziel kaufen
          </span>
          <h2 className="text-2xl sm:text-3xl font-black uppercase text-white font-heading">
            Beliebteste Kategorien
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATEGORIES_DE.map((cat) => (
            <Link
              key={cat.href}
              href={cat.href}
              className="p-5 rounded-2xl bg-[#141414] border border-white/10 hover:border-white/25 transition-colors space-y-2"
            >
              <div className="flex items-center gap-2 text-[#95d600]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-black uppercase text-white font-heading">{cat.name}</h3>
              </div>
              <p className="text-xs text-white/70 leading-relaxed">{cat.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Dual Logistics Proof */}
      <section className="p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 space-y-4">
        <div className="flex items-center gap-2 text-[#95d600]">
          <Globe className="w-5 h-5" />
          <span className="text-xs font-black uppercase tracking-widest font-heading">
            Doppel-Logistik: Schweiz &amp; EU
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black uppercase text-white font-heading">
          Zollfreier Versand für die Schweiz, Deutschland &amp; Österreich
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-white/75">
          <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
            <p className="font-bold text-white mb-1">🇨🇭 Schweiz &amp; Liechtenstein (Lager Genf)</p>
            <p>Bestellungen bis 14:00 Uhr werden am selben Tag per Schweizerischer Post (PostPac Priority, 1–2 Tage) versendet. Gratisversand ab 75 CHF &amp; TWINT-Zahlung.</p>
          </div>
          <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
            <p className="font-bold text-white mb-1">🇩🇪🇦🇹🇪🇺 Deutschland, Österreich &amp; EU (Lager Portugal)</p>
            <p>Direktversand innerhalb der Europäischen Union in 2–4 Werktagen — keine Schweizer Ausfuhrzölle, keine unerwarteten Einfuhrabgaben.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
