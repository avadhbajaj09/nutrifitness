'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Store,
  Package,
  MapPin,
  Receipt,
  Mail,
  ExternalLink,
  LogOut,
  CheckCircle2,
  Lock,
  ShoppingCart,
  Image as ImageIcon,
  Sparkles,
  Flame,
  History
} from 'lucide-react';

interface AdminSidebarProps {
  activeTab?: 'pos' | 'catalog' | 'banners' | 'blackfriday' | 'sales' | 'locations' | 'abandoned' | 'ai' | 'stockhistory';
  onSelectTab?: (tab: 'pos' | 'catalog' | 'banners' | 'blackfriday' | 'sales' | 'abandoned' | 'ai' | 'stockhistory') => void;
  posCount?: number;
  catalogCount?: number;
  bannersCount?: number;
  salesCount?: number;
  abandonedCount?: number;
}

export default function AdminSidebar({
  activeTab,
  onSelectTab,
  posCount,
  catalogCount,
  bannersCount,
  salesCount,
  abandonedCount,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [unreadMailCount, setUnreadMailCount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    fetch('/api/mail?folder=inbox&limit=10&sync=0')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && typeof data?.counts?.inboxUnread === 'number') {
          setUnreadMailCount(data.counts.inboxUnread);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isLocationPage = pathname?.startsWith('/admin/products');

  const navItems = [
    {
      id: 'pos',
      label: 'Caisse POS (Genève)',
      icon: Store,
      badge: posCount,
      href: '/wp-admin?tab=pos',
      isRoute: false,
    },
    {
      id: 'catalog',
      label: 'Products Catalog',
      icon: Package,
      badge: catalogCount,
      href: '/wp-admin?tab=catalog',
      isRoute: false,
    },
    {
      id: 'banners',
      label: 'Bannières Accueil',
      icon: ImageIcon,
      badge: bannersCount,
      href: '/wp-admin?tab=banners',
      isRoute: false,
    },
    {
      id: 'blackfriday',
      label: 'Black Friday Promo',
      icon: Flame,
      badge: 'PROMO',
      href: '/wp-admin?tab=blackfriday',
      isRoute: false,
    },
    {
      id: 'ai',
      label: 'AI Copilot (Prompts)',
      icon: Sparkles,
      badge: 'AI',
      href: '/wp-admin?tab=ai',
      isRoute: false,
    },
    {
      id: 'sales',
      label: 'Orders & Sales',
      icon: Receipt,
      badge: salesCount,
      href: '/wp-admin?tab=sales',
      isRoute: false,
    },
    {
      id: 'abandoned',
      label: 'Paniers Abandonnés',
      icon: ShoppingCart,
      badge: abandonedCount,
      href: '/wp-admin?tab=abandoned',
      isRoute: false,
    },
    {
      id: 'stockhistory',
      label: 'Grand Livre des Stocks',
      icon: History,
      badge: 'AUDIT',
      href: '/wp-admin?tab=stockhistory',
      isRoute: false,
    },
    {
      id: 'mail',
      label: 'Messagerie (Mail)',
      icon: Mail,
      badge: unreadMailCount > 0 ? unreadMailCount : undefined,
      href: '/mail',
      isRoute: true,
    },
  ];

  const handleNavClick = (item: typeof navItems[0]) => {
    if (item.isRoute) {
      router.push(item.href);
    } else {
      if (pathname?.startsWith('/wp-admin') && onSelectTab) {
        onSelectTab(item.id as 'pos' | 'catalog' | 'banners' | 'blackfriday' | 'sales' | 'abandoned' | 'ai' | 'stockhistory');
      } else {
        router.push(item.href);
      }
    }
  };

  const isItemActive = (id: string) => {
    if (isLocationPage) {
      return id === 'locations';
    }
    return activeTab === id;
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('nutrifitness_admin_auth');
      localStorage.removeItem('nf_admin_auth');
      document.cookie = 'nf_is_staff=; path=/; max-age=0; SameSite=Lax';
    } catch {}
    window.location.reload();
  };

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 min-h-screen border-r border-slate-800 select-none">
      {/* Top Header / Brand */}
      <div className="p-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white font-black text-sm tracking-tighter shadow-md shrink-0">
            NF
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-white tracking-tight truncate">
              NutriFitness Admin
            </h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="text-[11px] text-slate-400 font-medium truncate">
                Swiss Store Online
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 py-4 px-3 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Management
        </div>

        {navItems.map((item) => {
          const active = isItemActive(item.id);
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                active
                  ? 'bg-slate-800 text-white font-bold shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge !== undefined && (typeof item.badge === 'string' || item.badge > 0) && (
                <span className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                  typeof item.badge === 'string'
                    ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-xs'
                    : 'bg-slate-800 text-slate-300 border border-slate-700/60'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-5 px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Online Store
        </div>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <ExternalLink className="w-4 h-4 shrink-0 text-slate-400" />
            <span className="truncate">View Public Store</span>
          </div>
          <span className="text-[10px] text-slate-500">↗</span>
        </a>
      </div>

      {/* Footer Profile & Logout */}
      <div className="p-4 border-t border-slate-800/80 space-y-2">
        <div className="flex items-center justify-between px-2 text-xs">
          <div className="min-w-0">
            <p className="text-white font-bold truncate">Admin Manager</p>
            <p className="text-[11px] text-slate-500 truncate">NutriFitness Team</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
