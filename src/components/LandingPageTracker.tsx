'use client';

import { useEffect } from 'react';
import type { ProductItem } from '@/lib/types';
import { trackViewItemList, trackMetaViewContent } from '@/lib/analytics';

interface LandingPageTrackerProps {
  listId: string;
  listName: string;
  products: ProductItem[];
  campaignType: 'seo_selection' | 'retargeting_offer';
}

export default function LandingPageTracker({
  listId,
  listName,
  products,
  campaignType,
}: LandingPageTrackerProps) {
  useEffect(() => {
    if (!products || products.length === 0) return;

    const items = products.slice(0, 12).map((p) => ({
      item_id: p.id || p.slug?.fr || 'unknown',
      item_name: p.name?.fr || 'Produit NutriFitness',
      item_brand: p.brand || 'NutriFitness',
      item_category: campaignType === 'retargeting_offer' ? `Retargeting: ${listName}` : listName,
      price: Number(p.priceChf) || 0,
      quantity: 1,
    }));

    // 1. Fire GA4 view_item_list
    trackViewItemList({
      items,
      item_list_id: listId,
      item_list_name: listName,
      currency: 'CHF',
    });

    // 2. Fire Meta Pixel + CAPI ViewContent for audience building & retargeting attribution
    const leadItem = items[0];
    if (leadItem) {
      trackMetaViewContent({
        item: {
          ...leadItem,
          item_name: `${listName} (${leadItem.item_name})`,
        },
        currency: 'CHF',
      });
    }
  }, [listId, listName, products, campaignType]);

  return null;
}
