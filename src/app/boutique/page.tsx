import React from 'react';
import type { Metadata } from 'next';
import BoutiqueClient from './BoutiqueClient';
import { formatMetaTitle, formatMetaDescription } from '@/lib/seo';
import { ALL_BRANDS } from '@/lib/brands';

export const revalidate = 60;

interface BoutiquePageProps {
  searchParams?: {
    brand?: string;
    q?: string;
    orderby?: string;
    page?: string;
    cat?: string;
    goal?: string;
    sort?: string;
  };
}

export async function generateMetadata({ searchParams }: BoutiquePageProps): Promise<Metadata> {
  const brandQuery = (searchParams?.brand || '').trim().toLowerCase();
  const hasFilterParams = Boolean(
    searchParams?.brand ||
    searchParams?.q ||
    searchParams?.orderby ||
    searchParams?.page ||
    searchParams?.cat ||
    searchParams?.goal ||
    searchParams?.sort
  );

  const matchedBrand = brandQuery
    ? ALL_BRANDS.find(
        (b) =>
          b.slug.toLowerCase() === brandQuery ||
          b.name.toLowerCase() === brandQuery ||
          b.displayName.toLowerCase() === brandQuery
      )
    : undefined;

  const canonical = matchedBrand
    ? `https://nutrifitness.ch/marque/${matchedBrand.slug}/`
    : 'https://nutrifitness.ch/boutique/';

  const title = formatMetaTitle(
    matchedBrand
      ? `${matchedBrand.displayName} Suisse & Europe | NutriFitness.ch`
      : 'Boutique Nutrition Sportive, Whey & Créatine | Suisse & Europe — NutriFitness.ch'
  );
  const description = formatMetaDescription(
    matchedBrand
      ? `Tous les produits ${matchedBrand.displayName} en stock Suisse & Europe chez NutriFitness. Expédition rapide sans frais de douane ou retrait 2h à Genève.`
      : 'Achetez vos protéines whey isolate, créatine Creapure®, pré-workouts ABE & Ghost, et vitamines. Stock Suisse (1-2j) & Europe (2-4j) sans frais de douane.'
  );

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        'fr-CH': canonical,
        'fr-FR': canonical,
        'fr-BE': canonical,
        'fr-LU': canonical,
        'x-default': canonical,
      },
    },
    robots: hasFilterParams
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: 'NutriFitness.ch',
      locale: 'fr_CH',
      alternateLocale: ['fr_FR', 'fr_BE'],
      type: 'website',
      images: [matchedBrand?.logo || 'https://nutrifitness.ch/images/brand/logo.png'],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [matchedBrand?.logo || 'https://nutrifitness.ch/images/brand/logo.png'],
    },
  };
}

export default function BoutiquePage() {
  return <BoutiqueClient />;
}
