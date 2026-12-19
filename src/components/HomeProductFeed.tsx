'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import ProductCarousel from '@/components/ProductCarousel';
import ProductMarquee from '@/components/ProductMarquee';
import ProductCard from '@/components/ProductCard';
import { ProductItem } from '@/lib/types';
import { useStore } from '@/context/StoreContext';

interface Props {
  products: ProductItem[];
}

interface TopSellingProps extends Props {
  topSellerIds?: string[];
}

function useVisibleProducts(products: ProductItem[]) {
  const { isProductVisible } = useStore();

  return useMemo(() => {
    return products.filter(p => isProductVisible(p));
  }, [products, isProductVisible]);
}

export function HomeMarqueeSection({ products }: Props) {
  const visible = useVisibleProducts(products);
  if (visible.length === 0) return null;
  return <ProductMarquee products={visible} />;
}

export function HomeBestsellersSection({ products }: Props) {
  const visible = useVisibleProducts(products);
  const bestSellers = visible.slice(0, 10);

  if (bestSellers.length === 0) return null;

  return (
    <ProductCarousel 
      title="Bestsellers & Tendances en Suisse"
      subtitle="Les Plus Plébiscités"
      products={bestSellers}
      seeAllHref="/boutique/?sort=featured"
    />
  );
}

export function HomeNewArrivalsSection({ products }: Props) {
  const visible = useVisibleProducts(products);
  // Shift window so we don't repeat the exact same products as bestsellers
  const newArrivals = visible.length > 10 ? visible.slice(10, 20) : visible.slice(0, 8);

  if (newArrivals.length === 0) return null;

  return (
    <ProductCarousel 
      title="Nouveautés & Derniers Arrivages"
      subtitle="Fraîchement Entrés en Stock"
      products={newArrivals}
      seeAllHref="/boutique/?sort=featured"
    />
  );
}

export function HomePerformanceSection({ products, topSellerIds = [] }: TopSellingProps) {
  const visible = useVisibleProducts(products);
  const topSellingCollection = useMemo(() => {
    if (visible.length === 0) return [];
    const rankMap = new Map<string, number>();
    topSellerIds.forEach((id, idx) => rankMap.set(id.toLowerCase().trim(), idx));

    const matched = visible
      .filter((p) => rankMap.has(p.id.toLowerCase().trim()))
      .sort(
        (a, b) =>
          (rankMap.get(a.id.toLowerCase().trim()) ?? 999) -
          (rankMap.get(b.id.toLowerCase().trim()) ?? 999)
      );

    if (matched.length >= 8) {
      return matched.slice(0, 8);
    }

    const matchedIds = new Set(matched.map((p) => p.id));
    const filler = visible.filter((p) => !matchedIds.has(p.id));
    return [...matched, ...filler].slice(0, 8);
  }, [visible, topSellerIds]);

  if (topSellingCollection.length === 0) return null;

  return (
    <section className="mb-8 sm:mb-16">
      <div className="flex items-end justify-between mb-4 sm:mb-8 pb-3 sm:pb-4 border-b border-white/10 px-4 sm:px-0">
        <div>
          <p className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-[#F80404] mb-0.5 sm:mb-1 font-heading">
            Classement des Ventes · Suisse & Europe
          </p>
          <h2 className="text-lg sm:text-2xl lg:text-3xl font-black text-white uppercase font-heading leading-tight">
            Top Produits les Plus Vendus
          </h2>
        </div>
        <Link 
          href="/boutique/?sort=featured" 
          className="min-h-[44px] flex items-center text-xs font-bold text-[#F80404] sm:text-white/70 hover:text-white uppercase tracking-wider shrink-0"
        >
          Toute la boutique →
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6 px-4 sm:px-0">
        {topSellingCollection.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export function HomeUfolabzSection({ products }: Props) {
  const visible = useVisibleProducts(products);
  const ufolabzProducts = useMemo(() => {
    return visible.filter((p) => (p.brand || '').toLowerCase().trim() === 'ufolabz');
  }, [visible]);

  if (ufolabzProducts.length === 0) return null;

  return (
    <section className="mb-8 sm:mb-16" aria-labelledby="ufolabz-home-heading">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4 sm:mb-8 pb-3 sm:pb-4 border-b border-white/10 px-4 sm:px-0">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10 p-2">
            <Image
              src="/images/brands/logo-ufolabz.svg"
              alt="UFOLABZ"
              width={40}
              height={40}
              className="object-contain h-8 w-8"
            />
          </div>
          <div>
            <p className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-[#F80404] mb-0.5 sm:mb-1 font-heading">
              Nouvelle Marque · Acides Aminés & Hydratation
            </p>
            <h2
              id="ufolabz-home-heading"
              className="text-lg sm:text-2xl lg:text-3xl font-black text-white uppercase font-heading leading-tight"
            >
              Collection Officielle UFOLABZ
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-2xl">
              Formules suisses UFOLABZ : 9 acides aminés essentiels fermentés (EAA + BCAA) et électrolytes d&apos;hydratation, en stock à Genève et en Europe.
            </p>
          </div>
        </div>
        <Link
          href="/marque/ufolabz/"
          className="min-h-[44px] flex items-center text-xs font-bold text-[#F80404] sm:text-white/70 hover:text-white uppercase tracking-wider shrink-0"
        >
          Voir toute la gamme UFOLABZ →
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6 px-4 sm:px-0">
        {ufolabzProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
