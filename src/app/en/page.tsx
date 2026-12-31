import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ALL_BRANDS } from '@/lib/brands';
import { ShieldCheck, Truck, Globe, Award, ArrowRight, CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Sports Nutrition, Whey Isolate & Creapure® Creatine Europe & Switzerland | NutriFitness.ch',
  description: 'Buy certified European sports nutrition: CFM Whey Isolate, Creapure® Creatine, ABE & Ghost Pre-Workout, Keto snacks & Vitamins. Dispatched from Geneva (CH) or Portugal (EU) with zero customs fees.',
  keywords: [
    'buy whey protein europe',
    'creatine monohydrate europe',
    'creapure creatine switzerland',
    'applied nutrition abe europe',
    'ghost pre workout europe',
    'sports nutrition europe no customs',
    'protein powder switzerland'
  ],
  alternates: {
    canonical: '/en/',
    languages: {
      'en': '/en/',
      'de': '/de/',
      'fr-CH': '/',
      'fr-FR': '/',
      'x-default': '/',
    },
  },
  openGraph: {
    title: 'NutriFitness.ch — Sports Nutrition, Whey & Creatine Delivered Across Europe',
    description: 'CFM Whey Isolate, Creapure® Creatine, ABE & Ghost Pre-Workouts. Fast dispatch from Geneva (CH) & Portugal (EU) with zero customs duties.',
    url: '/en/',
    siteName: 'NutriFitness.ch',
    locale: 'en_GB',
    type: 'website',
    images: ['/images/brand/logo.png'],
  },
};

const TOP_BRAND_SLUGS = ['marvelous', 'pronutrition', 'dirty-squads', 'bigman', 'applied-nutrition', 'ghost'];

const CATEGORIES_EN = [
  { name: 'Whey Isolate & Protein Powder', desc: 'CFM 90% lactose-free isolate, grass-fed whey, beef & vegan protein.', href: '/categorie/proteines/' },
  { name: 'Creatine Monohydrate & Creapure®', desc: 'German 99.99% Creapure® & 200 Mesh micronized creatine from 9.90 CHF.', href: '/categorie/creatine/' },
  { name: 'Pre-Workout & Stim-Free Boosters', desc: 'Applied Nutrition ABE, Ghost Legend & stimulant-free pump formulas.', href: '/categorie/pre-workout-energie/' },
  { name: 'Vitamins, Magnesium & Zinc', desc: 'Chelated magnesium & zinc bisglycinate, Vitamin D3+K2, Omega-3 & Peptan®.', href: '/categorie/vitamines-mineraux/' },
  { name: 'Keto Snacks & Oat Flours', desc: 'Pronutrition Sandwich Keto Bars, Piadina Keto wraps & micronized oats.', href: '/categorie/snacks-healthy-food/' },
  { name: 'EAA, BCAA & Intra-Workout', desc: 'Cluster Dextrin® 1kg, Amino X9 9-EAA matrix & Kyowa Quality® Glutamine.', href: '/categorie/acides-amines-recuperation/' },
];

export default function EnglishEuropeHubPage() {
  const topBrands = TOP_BRAND_SLUGS
    .map((slug) => ALL_BRANDS.find((b) => b.slug === slug))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Sports Nutrition, Whey Isolate & Creapure® Creatine — Europe & Switzerland',
    inLanguage: 'en',
    description: 'Certified European sports nutrition retailer with dual Geneva (Switzerland) and Portugal (EU) fulfillment for zero-customs delivery.',
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      {/* Hero */}
      <header className="p-6 sm:p-10 rounded-3xl bg-gradient-to-r from-black via-[#141414] to-black border border-white/10 shadow-2xl space-y-5">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F80404]/15 border border-[#F80404]/30 text-[#F80404] text-[11px] font-black uppercase tracking-wider font-heading">
            <Award className="w-3.5 h-3.5" /> Official European Retailer
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#95d600]/10 border border-[#95d600]/25 text-[#95d600] text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" /> Zero Customs Fees (EU & CH)
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/80 text-[11px]">
            <Truck className="w-3.5 h-3.5" /> 1–2 Days CH · 2–4 Days Europe
          </span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black uppercase text-white font-heading tracking-tight leading-tight">
          European Sports Nutrition, Whey Isolate &amp; Creapure® Creatine
        </h1>

        <p className="text-sm sm:text-base text-white/80 max-w-3xl leading-relaxed">
          NutriFitness delivers pharmaceutical-grade sports supplements across <strong>Switzerland and the European Union</strong>. Orders in Switzerland dispatch from <strong>Geneva</strong> (1–2 working days), while EU orders ship directly from our <strong>Portugal warehouse</strong> (2–4 working days) — eliminating Swiss export customs and surprise VAT fees.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/boutique/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F80404] hover:bg-red-600 text-black font-black text-xs sm:text-sm uppercase tracking-wider font-heading transition-colors"
          >
            Shop Full Catalog <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/marques/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs sm:text-sm transition-colors"
          >
            Explore All Brands
          </Link>
          <Link
            href="/de/"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 text-xs font-bold transition-colors"
          >
            🇩🇪 Deutsch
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
            Official European Distribution
          </span>
          <h2 className="text-2xl sm:text-3xl font-black uppercase text-white font-heading">
            Top 6 Performance Brands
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
                    {brand.originCountry || 'Certified Brand'} · {brand.count}+ SKU{brand.count > 1 ? 's' : ''}
                  </p>
                </div>
              </div>
              <p className="text-xs text-white/70 leading-relaxed">
                {brand.tagline || brand.metaDescription}
              </p>
              <span className="text-xs font-bold text-[#F80404] inline-flex items-center gap-1">
                View {brand.displayName} catalog <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Core Categories */}
      <section>
        <div className="mb-6">
          <span className="text-[10px] font-black uppercase tracking-widest text-[#F80404] font-heading block">
            Shop By Goal
          </span>
          <h2 className="text-2xl sm:text-3xl font-black uppercase text-white font-heading">
            Bestselling Supplement Categories
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATEGORIES_EN.map((cat) => (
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
            Dual-Hub Fulfillment
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black uppercase text-white font-heading">
          Why European Athletes Order From NutriFitness.ch
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-white/75">
          <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
            <p className="font-bold text-white mb-1">🇪🇺 EU, France, Belgium, Germany &amp; Beyond</p>
            <p>Dispatched directly from our Portugal hub in 2–4 working days with zero Swiss export customs and full EU compliance.</p>
          </div>
          <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
            <p className="font-bold text-white mb-1">🇨🇭 Switzerland &amp; Liechtenstein</p>
            <p>Same-day PostPac Priority dispatch from Geneva before 14:00 (1–2 working days), free shipping over 75 CHF, or free 2h Click &amp; Collect.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
