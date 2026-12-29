'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useStore } from '@/context/StoreContext';
import { getLocalized } from '@/lib/types';
import {
  getWeightFormatGroups,
  findExactVariant,
  resolveVariantFormat,
  stripWeightFromFlavorLabel,
  normalizeTextKey,
} from '@/lib/variantUtils';
import DynamicPricingBox from './DynamicPricingBox';

export default function QuickViewModal() {
  const { quickViewProduct, closeQuickView, locale, t, formatPrice } = useStore();
  const [selectedFlavor, setSelectedFlavor] = useState<string>('');
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (quickViewProduct) {
      const firstVar = quickViewProduct.variants?.[0];
      const defaultFlavor = getLocalized(firstVar?.flavorName, locale) || 'Standard';
      setSelectedFlavor(defaultFlavor);
      setSelectedVariantId(firstVar?.id);
    }
  }, [quickViewProduct, locale]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQuickView();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeQuickView]);

  if (!quickViewProduct) return null;

  const p = quickViewProduct;
  const slug = getLocalized(p.slug, locale);
  const name = getLocalized(p.name, locale);
  const variants = p.variants || [];
  const weightGroups = getWeightFormatGroups(variants);

  const activeVariant = findExactVariant(p, {
    variantId: selectedVariantId,
    flavor: selectedFlavor,
    locale,
  }) || variants[0];

  const activeWeightGroup = weightGroups.length >= 2
    ? (weightGroups.find((g) => g.key === normalizeTextKey(activeVariant ? resolveVariantFormat(activeVariant) : '')) || weightGroups[0])
    : null;

  const activeFormat = activeWeightGroup?.label || (activeVariant ? resolveVariantFormat(activeVariant) : '') || activeVariant?.format || '';
  const visibleVariants = activeWeightGroup ? activeWeightGroup.variants : variants;
  const showFlavors = visibleVariants.length > 1 || (visibleVariants.length === 1 && visibleVariants[0]?.flavorName?.fr !== 'Standard');
  const image = activeVariant?.image || p.images?.[0]?.src || '/images/placeholder.webp';

  return (
    <>
      <div
        className="fixed inset-0 bg-black/85 backdrop-blur-md z-[100] transition-opacity duration-300"
        onClick={closeQuickView}
        aria-hidden="true"
      />

      <div
        className="fixed inset-0 z-[101] flex items-center justify-center p-4 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label={t.common.quickView}
      >
        <div className="relative w-full max-w-3xl bg-[#141414] border border-white/15 rounded-3xl p-6 sm:p-8 shadow-2xl text-white max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200">
          <button
            type="button"
            onClick={closeQuickView}
            className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
            aria-label="Fermer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            {/* Image */}
            <div className="relative bg-[#1C1C1C] rounded-2xl p-8 flex items-center justify-center border border-white/10 aspect-square sticky top-0">
              <div className="relative w-full h-full max-h-[280px]">
                <Image src={image} alt={name} fill className="object-contain filter drop-shadow-2xl" />
              </div>
            </div>

            {/* Content */}
            <div className="space-y-4">
              <p className="text-xs font-black uppercase tracking-widest text-[#F80404] mb-1 font-heading">
                {p.brand}
              </p>

              {/* Separate Weight Box when 2+ distinct weights exist */}
              {weightGroups.length >= 2 && (
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-white/75">
                    {locale === 'en' ? 'Weight / Size :' : 'Poids / Format :'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {weightGroups.map((group) => {
                      const isSel = activeWeightGroup?.key === group.key;
                      return (
                        <button
                          key={group.key}
                          type="button"
                          onClick={() => {
                            const nextVar = group.variants[0];
                            if (nextVar) {
                              setSelectedVariantId(nextVar.id);
                              setSelectedFlavor(getLocalized(nextVar.flavorName, locale) || nextVar.flavorName?.fr || 'Standard');
                            }
                          }}
                          className={`px-3 py-2 rounded-lg border text-left transition-all ${
                            isSel
                              ? 'border-[#95d600] bg-[#95d600]/20 text-white'
                              : 'border-white/20 bg-white/5 text-white/80 hover:border-white/50'
                          }`}
                        >
                          <div className="text-xs font-black uppercase">{group.label}</div>
                          <div className="text-[11px] text-[#95d600] font-bold">{formatPrice(group.minPriceChf)}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Flavor Selector */}
              {showFlavors && (
                <div className={weightGroups.length >= 2 ? 'p-3 rounded-xl bg-white/[0.03] border border-white/10' : ''}>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60 mb-2">
                    {locale === 'en' ? 'Flavor :' : 'Saveur / Flavor :'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {visibleVariants.map((v: any, idx: number) => {
                      const flv = getLocalized(v.flavorName, locale) || v.flavorName?.fr || 'Standard';
                      const label = weightGroups.length >= 2 ? stripWeightFromFlavorLabel(flv) : flv;
                      const isSel = activeVariant?.id ? activeVariant.id === v.id : selectedFlavor === flv;
                      return (
                        <button
                          key={v.id || idx}
                          type="button"
                          onClick={() => {
                            setSelectedVariantId(v.id);
                            setSelectedFlavor(flv);
                          }}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                            isSel
                              ? 'border-[#95d600] bg-[#95d600]/20 text-white'
                              : 'border-white/20 bg-white/5 text-white/80'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* DYNAMIC PRICING BOX */}
              <DynamicPricingBox
                product={p}
                selectedFlavor={selectedFlavor}
                selectedVariantId={activeVariant?.id}
                selectedFormat={activeFormat}
                onAddToCartSuccess={closeQuickView}
              />

              <div className="pt-2 text-center">
                <Link
                  href={`/produit/${slug}/`}
                  onClick={closeQuickView}
                  className="text-xs font-bold text-[#95d600] hover:underline"
                >
                  Voir la page produit complète →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
