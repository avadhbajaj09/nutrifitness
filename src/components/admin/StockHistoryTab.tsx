'use client';

import React, { useState, useEffect } from 'react';
import { 
  Package, Search, Filter, Download, AlertTriangle, RefreshCw, 
  ArrowUpRight, ArrowDownRight, Clock, ShieldCheck, MapPin, User, FileText
} from 'lucide-react';

interface StockHistoryEntry {
  id: string;
  transactionId: string;
  productId: string;
  productName: string;
  productSku: string;
  variantId?: string | null;
  variantName?: string;
  variantSku?: string;
  origin: 'GENEVA' | 'PORTUGAL';
  delta: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  referenceType: string;
  referenceId: string;
  actor: string;
  createdAt: string;
}

interface StockHistoryTabProps {
  adminLang: 'fr' | 'en';
}

export default function StockHistoryTab({ adminLang }: StockHistoryTabProps) {
  const [history, setHistory] = useState<StockHistoryEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [originFilter, setOriginFilter] = useState<'all' | 'GENEVA' | 'PORTUGAL'>('all');
  const [reasonFilter, setReasonFilter] = useState<string>('all');
  const [discrepanciesCount, setDiscrepanciesCount] = useState<number>(0);

  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (originFilter !== 'all') params.set('origin', originFilter);
      if (reasonFilter !== 'all') params.set('reason', reasonFilter);
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '150');

      const res = await fetch(`/api/admin/stock/history?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error('Impossible de charger l’historique des stocks.');
      }
      const data = await res.json();
      setHistory(data.history || []);
      setDiscrepanciesCount(data.discrepanciesCount || 0);
    } catch (err: any) {
      setError(err.message || 'Erreur lors du chargement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [originFilter, reasonFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchHistory();
  };

  const handleExportCsv = () => {
    if (history.length === 0) return;
    const headers = [
      'ID', 'Date', 'Produit', 'Variante', 'SKU', 'Dépôt', 'Delta',
      'Ancien Stock', 'Nouveau Stock', 'Motif', 'Réf', 'Acteur'
    ];
    const rows = history.map(h => [
      `"${h.transactionId}"`,
      `"${new Date(h.createdAt).toLocaleString('fr-CH')}"`,
      `"${(h.productName || '').replace(/"/g, '""')}"`,
      `"${(h.variantName || '').replace(/"/g, '""')}"`,
      `"${h.variantSku || h.productSku || ''}"`,
      `"${h.origin}"`,
      h.delta,
      h.previousQuantity,
      h.newQuantity,
      `"${h.reason}"`,
      `"${h.referenceId}"`,
      `"${h.actor}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nutrifitness-stock-history-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  const formatReason = (reason: string) => {
    switch (reason) {
      case 'ONLINE_SALE': return { label: 'Vente Web (Stripe)', bg: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'POS_SALE': return { label: 'Vente Caisse (Genève)', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'ORDER_CANCELLED': return { label: 'Annulation (Restock)', bg: 'bg-amber-50 text-amber-700 border-amber-200' };
      case 'REFUND_RESTOCK': return { label: 'Retour Client', bg: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'MANUAL_ADJUSTMENT': return { label: 'Ajustement Manuel', bg: 'bg-slate-100 text-slate-700 border-slate-200' };
      default: return { label: reason, bg: 'bg-slate-50 text-slate-600 border-slate-200' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                {adminLang === 'fr' ? 'Traçabilité & Grand Livre des Stocks' : 'Stock Audit Ledger & History'}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {adminLang === 'fr'
                  ? 'Historique complet des mouvements : Ventes web, caisse physique, retours et ajustements'
                  : 'Comprehensive immutable audit log of online orders, POS sales, returns and adjustments'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchHistory}
            className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-all shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter CSV</span>
          </button>
        </div>
      </div>

      {/* Discrepancy Health Check Alert Banner */}
      {discrepanciesCount > 0 && (
        <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-2xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <span className="font-bold text-amber-900">
              {adminLang === 'fr' 
                ? `Alerte de synchronisation : ${discrepanciesCount} produits présentent un écart entre le catalogue et la base de données.`
                : `Sync Alert: ${discrepanciesCount} products have a discrepancy between catalog total and inventory.`}
            </span>
            <p className="text-amber-700 mt-0.5">
              {adminLang === 'fr'
                ? 'Ces écarts proviennent des doublons de variantes ou des déductions non reportées. Une migration réversible de nettoyage est prête.'
                : 'These discrepancies originate from duplicate variant rows or unreconciled POS sales. Reversible migration is ready.'}
            </p>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={adminLang === 'fr' ? 'Rechercher produit, SKU, commande...' : 'Search product, SKU, order...'}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-emerald-500 transition-all"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value as any)}
              className="bg-transparent text-slate-700 font-bold focus:outline-none cursor-pointer"
            >
              <option value="all">🇨🇭🇵🇹 Tous Dépôts</option>
              <option value="GENEVA">🇨🇭 Dépôt Genève</option>
              <option value="PORTUGAL">🇵🇹 Dépôt Portugal</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value)}
              className="bg-transparent text-slate-700 font-bold focus:outline-none cursor-pointer"
            >
              <option value="all">Tous Motifs</option>
              <option value="POS_SALE">Vente Caisse (POS)</option>
              <option value="ONLINE_SALE">Vente Web (Stripe)</option>
              <option value="ORDER_CANCELLED">Annulations</option>
              <option value="MANUAL_ADJUSTMENT">Ajustements Manuels</option>
            </select>
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-black uppercase text-slate-500 tracking-wider">
                <th className="py-3.5 px-4">Date / Heure</th>
                <th className="py-3.5 px-4">Produit & Variante</th>
                <th className="py-3.5 px-4">SKU</th>
                <th className="py-3.5 px-4">Dépôt</th>
                <th className="py-3.5 px-4 text-center">Mouvement</th>
                <th className="py-3.5 px-4 text-center">Évolution</th>
                <th className="py-3.5 px-4">Motif</th>
                <th className="py-3.5 px-4">Référence</th>
                <th className="py-3.5 px-4">Acteur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-medium">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-emerald-500 mb-2" />
                    Chargement des transactions de stock...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-medium">
                    Aucun mouvement de stock correspondant aux filtres.
                  </td>
                </tr>
              ) : (
                history.map((h) => {
                  const reasonBadge = formatReason(h.reason);
                  const isPositive = h.delta > 0;
                  return (
                    <tr key={h.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{new Date(h.createdAt).toLocaleDateString('fr-CH', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                          <span className="text-slate-400">{new Date(h.createdAt).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 max-w-xs truncate" title={h.productName}>
                          {h.productName}
                        </div>
                        {h.variantName && (
                          <div className="text-[11px] text-emerald-700 font-medium">
                            {h.variantName}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                        {h.variantSku || h.productSku || '-'}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] ${
                          h.origin === 'GENEVA' 
                            ? 'bg-rose-50 text-rose-700 border border-rose-200' 
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {h.origin === 'GENEVA' ? '🇨🇭 Genève' : '🇵🇹 Portugal'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full font-black text-xs ${
                          isPositive
                            ? 'bg-emerald-100 text-emerald-800'
                            : h.delta < 0
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {isPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                          {isPositive ? `+${h.delta}` : h.delta}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono text-xs whitespace-nowrap">
                        <span className="text-slate-400">{h.previousQuantity}</span>
                        <span className="mx-1.5 text-slate-300">→</span>
                        <span className="font-black text-slate-900">{h.newQuantity}</span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-md font-bold text-[10px] border ${reasonBadge.bg}`}>
                          {reasonBadge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <FileText className="w-3 h-3 text-slate-400" />
                          <span>{h.referenceId || '-'}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-[11px] text-slate-600">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{h.actor || 'system'}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
