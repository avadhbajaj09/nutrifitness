import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CoachApp from '@/components/coach/CoachApp';
import { getCoachLiveCatalogue } from '@/lib/coach/catalogue';
import type { CoachLocale } from '@/lib/coach/foods';

export const dynamic = 'force-dynamic';
export const dynamicParams = false;

const LOCALE_META: Record<Exclude<CoachLocale, 'fr'>, { title: string; description: string }> = {
  en: {
    title: 'NutriFit Coach | Your free nutrition guide',
    description:
      'Build your free nutrition guide: seven days of meal ideas, estimated calories, protein, carbohydrates, fat and optional supplements. NutriFit, Geneva since 2015.',
  },
  de: {
    title: 'NutriFit Coach | Dein kostenloser Ernährungsleitfaden',
    description:
      'Erstelle deinen kostenlosen Ernährungsleitfaden: sieben Tage mit Mahlzeitenideen, geschätzten Kalorien, Proteinen, Kohlenhydraten, Fett und optionalen Nahrungsergänzungsmitteln. NutriFit, Genf seit 2015.',
  },
  it: {
    title: 'NutriFit Coach | La tua guida nutrizionale gratuita',
    description:
      'Crea la tua guida nutrizionale gratuita: sette giorni di idee per i pasti, calorie stimate, proteine, carboidrati, grassi e integratori facoltativi. NutriFit, a Ginevra dal 2015.',
  },
};

export function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'de' }, { lang: 'it' }];
}

export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang = params.lang as Exclude<CoachLocale, 'fr'>;
  const meta = LOCALE_META[lang];
  if (!meta) return { robots: { index: false, follow: false } };

  return {
    title: meta.title,
    description: meta.description,
    robots: {
      index: false,
      follow: false,
    },
    alternates: {
      canonical: `https://nutrifitness.ch/coach/${lang}/`,
      languages: {
        'fr-CH': 'https://nutrifitness.ch/coach/',
        en: 'https://nutrifitness.ch/coach/en/',
        'de-CH': 'https://nutrifitness.ch/coach/de/',
        'it-CH': 'https://nutrifitness.ch/coach/it/',
        'x-default': 'https://nutrifitness.ch/coach/',
      },
    },
  };
}

export default async function CoachLocalizedPage({ params }: { params: { lang: string } }) {
  const lang = params.lang as CoachLocale;
  if (!['en', 'de', 'it'].includes(lang)) {
    notFound();
  }

  const initialCatalogue = await getCoachLiveCatalogue('CH');
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <CoachApp initialLocale={lang} initialCatalogue={initialCatalogue} />
    </Suspense>
  );
}
