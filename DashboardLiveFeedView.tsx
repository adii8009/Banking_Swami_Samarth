import React, { useState, useMemo } from 'react';
import { BankingApplication, KioskTransaction, ServiceSector } from '../types/banking';
import {
  auditKioskTransactions,
  getKioskTxnFlagKey,
  KioskInvestigationFlag,
  getTransactionCashImpact,
  isSuccessStatus,
  isFailureStatus
} from '../utils/kioskTransactionAuditor';
import { REPORT_DATE_DEFAULT } from '../data/mockKioskTransactions';
import {
  Activity, Search, CheckCircle2, XCircle, TrendingUp, TrendingDown,
  ChevronRight, CreditCard, Filter, Flag
} from 'lucide-react';

interface DashboardLiveFeedViewProps {
  kioskTransactions: KioskTransaction[];
  applications: BankingApplication[];
  activeSector: ServiceSector;
  onSelectApplication: (app: BankingApplication) => void;
  onNavigateToTab: (tabId: string) => void;
  investigationFlags?: Record<string, KioskInvestigationFlag>;
  onToggleInvestigationFlag?: (txn: KioskTransaction, customNote?: string) => void;
  lang?: 'mr' | 'en';
}

type FeedFilterType = 'all' | 'success' | 'failure' | 'cash_in' | 'cash_out' | 'flagged';

function getTxnDateKey(t: KioskTransaction): string {
  if (t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)) return t.dateKey;
  if (t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)) return t.dateTime.slice(0, 10);
  return REPORT_DATE_DEFAULT;
}

export const DashboardLiveFeedView: React.FC<DashboardLiveFeedViewProps> = ({
  kioskTransactions,
  onNavigateToTab,
  investigationFlags = {},
  onToggleInvestigationFlag,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';

  const [feedFilter, setFeedFilter] = useState<FeedFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllDates, setShowAllDates] = useState(false);

  // Determine latest saved date key
  const latestDateKey = useMemo(() => {
    if (!kioskTransactions.length) return REPORT_DATE_DEFAULT;
    const keys = Array.from(new Set(kioskTransactions.map(getTxnDateKey)));
    keys.sort((a, b) => {
      const toIso = (d: string) => {
        const m = d.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        return m ? `${m[3]}-${m[2]}-${m[1]}` : d;
      };
      return toIso(b).localeCompare(toIso(a));
    });
    return keys[0] || REPORT_DATE_DEFAULT;
  }, [kioskTransactions]);

  const scopedTxns = useMemo(() => {
    const base = showAllDates
      ? kioskTransactions
      : kioskTransactions.filter(t => getTxnDateKey(t) === latestDateKey);
    // Show newest entries first (reverse srNo / chronological tail first)
    return [...base].sort((a, b) => (b.srNo || 0) - (a.srNo || 0));
  }, [kioskTransactions, showAllDates, latestDateKey]);

  const audit = useMemo(() => auditKioskTransactions(scopedTxns), [scopedTxns]);

  const flaggedInScopeCount = useMemo(() => {
    return scopedTxns.filter(t => Boolean(investigationFlags[getKioskTxnFlagKey(t)])).length;
  }, [scopedTxns, investigationFlags]);

  const filteredFeedTxns = useMemo(() => {
    return scopedTxns.filter(txn => {
      const impact = getTransactionCashImpact(txn);
      const isSucc = isSuccessStatus(txn.status);
      const isFail = isFailureStatus(txn.status);
      const isFlagged = Boolean(investigationFlags[getKioskTxnFlagKey(txn)]);

      if (feedFilter === 'success' && !isSucc) return false;
      if (feedFilter === 'failure' && !isFail) return false;
      if (feedFilter === 'cash_in' && impact.type !== 'increase') return false;
      if (feedFilter === 'cash_out' && impact.type !== 'decrease') return false;
      if (feedFilter === 'flagged' && !isFlagged) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          (txn.customerName || '').toLowerCase().includes(q) ||
          (txn.typeOfTransaction || '').toLowerCase().includes(q) ||
          (txn.referenceNumber || '').toLowerCase().includes(q) ||
          (txn.journalNumber || '').toLowerCase().includes(q) ||
          String(txn.amount).includes(q)
        );
      }
      return true;
    });
  }, [scopedTxns, feedFilter, searchQuery, investigationFlags]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden space-y-4 p-4 sm:p-6 animate-in fade-in">
      {/* Top Feed Header & Quick Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <span className="p-2.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl relative">
            <Activity className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse" />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-black text-slate-900">
                {isMr ? 'लाइव्ह व्यवहार व कामकाज फीड (Live Transaction Feed)' : 'Live Transaction Feed'}
              </h2>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                {showAllDates
                  ? isMr
                    ? `सर्व तारखा (${scopedTxns.length})`
                    : `All Dates (${scopedTxns.length})`
                  : `${latestDateKey} (${scopedTxns.length})`}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {isMr
                ? 'कियोस्क बँकिंग व्यवहार व रोख आवक-जावक स्थितीची थेट नोंदवही'
                : 'Real-time stream of kiosk banking transactions and cash impact'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllDates(prev => !prev)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              showAllDates
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {showAllDates
              ? isMr ? 'फक्त ताजी तारीख पहा' : 'Latest Date Only'
              : isMr ? 'सर्व तारखा पहा' : 'Show All Dates'}
          </button>

          <button
            type="button"
            onClick={() => onNavigateToTab('txn_audit_pivot')}
            className="px-3.5 py-1.5 bg-[#002a54] hover:bg-[#094179] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs transition"
          >
            <CreditCard className="w-3.5 h-3.5 text-amber-300" />
            <span>{isMr ? 'व्यवहार तपासणी (Pivot) उघडा' : 'Open Pivot Audit'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Pulse Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <div className="text-[11px] font-bold text-slate-500">
            {isMr ? 'यशस्वी / एकूण व्यवहार' : 'Success / Total'}
          </div>
          <div className="text-lg font-mono font-black text-slate-900 mt-0.5 tabular-nums">
            {audit.successCount} / {audit.totalCount}
            <span className="ml-1.5 text-xs font-bold text-emerald-700">({audit.successRate}%)</span>
          </div>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
          <div className="text-[11px] font-bold text-emerald-800 flex items-center justify-between">
            <span>{isMr ? 'रोख जमा (Cash In)' : 'Cash In'}</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-lg font-mono font-black text-emerald-950 mt-0.5 tabular-nums">
            +₹{audit.cashReceivedAmount.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3">
          <div className="text-[11px] font-bold text-rose-800 flex items-center justify-between">
            <span>{isMr ? 'रोख वाटप (Cash Out)' : 'Cash Out'}</span>
            <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="text-lg font-mono font-black text-rose-950 mt-0.5 tabular-nums">
            -₹{audit.cashDisbursedAmount.toLocaleString('en-IN')}
          </div>
        </div>

        <div
          className={`border rounded-xl p-3 ${
            audit.netCashChange >= 0
              ? 'bg-sky-50/80 border-sky-200'
              : 'bg-amber-50/80 border-amber-200'
          }`}
        >
          <div className="text-[11px] font-bold text-slate-700">
            {isMr ? 'निव्वळ रोख बदल (Net Cash)' : 'Net Cash Flow'}
          </div>
          <div
            className={`text-lg font-mono font-black mt-0.5 tabular-nums ${
              audit.netCashChange < 0 ? 'text-rose-800' : 'text-emerald-800'
            }`}
          >
            {audit.netCashChange < 0 ? '-' : audit.netCashChange > 0 ? '+' : ''}₹
            {Math.abs(audit.netCashChange).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 px-1.5">
            <Filter className="w-3 h-3" />
            <span>{isMr ? 'फिल्टर:' : 'Filter:'}</span>
          </span>
          {(
            [
              { id: 'all', labelMr: 'सर्व', labelEn: 'All' },
              { id: 'success', labelMr: '✓ यशस्वी', labelEn: 'Success' },
              { id: 'failure', labelMr: '✕ अयशस्वी', labelEn: 'Failure' },
              { id: 'cash_in', labelMr: '↑ रोख जमा (+)', labelEn: 'Cash In' },
              { id: 'cash_out', labelMr: '↓ रोख वाटप (-)', labelEn: 'Cash Out' },
              {
                id: 'flagged',
                labelMr: `⚑ फ्लॅग केलेले (${flaggedInScopeCount})`,
                labelEn: `Flagged (${flaggedInScopeCount})`
              }
            ] as const
          ).map(btn => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFeedFilter(btn.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                feedFilter === btn.id
                  ? btn.id === 'flagged'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'bg-slate-900 text-white shadow-2xs'
                  : btn.id === 'flagged' && flaggedInScopeCount > 0
                    ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {isMr ? btn.labelMr : btn.labelEn}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={isMr ? 'ग्राहक, प्रकार, RRN किंवा रक्कम शोधा...' : 'Search customer, type, RRN...'}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Full-Width Live Kiosk Transaction Stream */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-blue-700" />
              <span>{isMr ? 'थेट कियोस्क व्यवहार प्रवाह' : 'Kiosk Transaction Stream'}</span>
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {filteredFeedTxns.length} {isMr ? 'नोंदी' : 'entries'}
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {filteredFeedTxns.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                {isMr
                  ? 'निवडलेल्या फिल्टरनुसार व्यवहार आढळले नाहीत.'
                  : 'No matching kiosk transactions found.'}
              </div>
            ) : (
              filteredFeedTxns.slice(0, feedFilter === 'flagged' ? 100 : 30).map((txn, idx) => {
                const isSucc = isSuccessStatus(txn.status);
                const impact = getTransactionCashImpact(txn);
                const isFlagged = Boolean(investigationFlags[getKioskTxnFlagKey(txn)]);

                return (
                  <div
                    key={txn.id || `${txn.referenceNumber}-${idx}`}
                    className={`px-3.5 py-2.5 transition flex items-center justify-between gap-3 text-xs ${
                      isFlagged
                        ? 'bg-amber-50/90 hover:bg-amber-100/70 border-l-4 border-l-amber-500'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                          isSucc ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900 truncate">
                            {txn.customerName && txn.customerName !== 'null'
                              ? txn.customerName
                              : isMr
                                ? 'ग्राहक नोंद नाही'
                                : 'Walk-in / Unspecified'}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-50 text-blue-900 border border-blue-200">
                            {txn.typeOfTransaction}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded inline-flex items-center gap-0.5 border ${
                              isSucc
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                            }`}
                          >
                            {isSucc ? <CheckCircle2 className="w-2.5 h-2.5" /> : <XCircle className="w-2.5 h-2.5" />}
                            {txn.status}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5 flex flex-wrap items-center gap-2">
                          <span>#{txn.srNo}</span>
                          <span>{txn.dateTime}</span>
                          {txn.journalNumber && txn.journalNumber !== 'null' && (
                            <span className="text-slate-700">RRN: {txn.journalNumber}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <div className="font-mono font-black text-sm text-slate-950 tabular-nums flex items-center justify-end gap-1">
                          <span>₹{txn.amount.toLocaleString('en-IN')}</span>
                        </div>
                        <span
                          className={`inline-block text-[10px] px-1.5 py-0.2 rounded border mt-0.5 ${impact.badgeClass}`}
                        >
                          {impact.labelMr}
                        </span>
                      </div>

                      {onToggleInvestigationFlag && (
                        <button
                          type="button"
                          onClick={() => onToggleInvestigationFlag(txn)}
                          title={
                            isFlagged
                              ? isMr
                                ? 'तपासणी फ्लॅग काढा'
                                : 'Remove investigation flag'
                              : isMr
                                ? 'जवळून तपासणीसाठी फ्लॅग करा'
                                : 'Flag for closer investigation'
                          }
                          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                            isFlagged
                              ? 'bg-amber-600 text-white border-amber-700 shadow-2xs'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <Flag className={`w-3 h-3 ${isFlagged ? 'fill-white' : ''}`} />
                          <span className="hidden sm:inline">
                            {isFlagged
                              ? isMr ? 'फ्लॅग ✓' : 'Flagged'
                              : isMr ? 'फ्लॅग' : 'Flag'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
      </div>
    </div>
  );
};
