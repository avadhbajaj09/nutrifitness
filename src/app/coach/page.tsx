import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import CoachApp from '@/components/coach/CoachApp';
import { getCoachLiveCatalogue } from '@/lib/coach/catalogue';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'NutriFit Coach | Ton guide nutrition gratuit',
  description:
    'Construis ton guide nutrition gratuit : sept jours d’idées repas, calories estimées, protéines, glucides, lipides et compléments facultatifs. NutriFit, Genève depuis 2015.',
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: 'https://nutrifitness.ch/coach/',
    languages: {
      'fr-CH': 'https://nutrifitness.ch/coach/',
      en: 'https://nutrifitness.ch/coach/en/',
      'de-CH': 'https://nutrifitness.ch/coach/de/',
      'it-CH': 'https://nutrifitness.ch/coach/it/',
      'x-default': 'https://nutrifitness.ch/coach/',
    },
  },
};

export default async function CoachPage() {
  const initialCatalogue = await getCoachLiveCatalogue('CH');
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <CoachApp initialLocale="fr" initialCatalogue={initialCatalogue} />
    </Suspense>
  );
}
