import React, { useMemo, useState, useEffect } from 'react';
import { KioskTransaction } from '../types/banking';
import {
  buildKioskTargetProgress,
  extractKioskMonthKey,
  formatMonthKeyLabel,
  getPreviousCalendarMonthKey,
  KioskTargetMenuId,
  KioskTargetRow
} from '../utils/kioskTransactionAuditor';
import type { UploadedPivotBatch } from './KioskTransactionPivotView';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend
} from 'recharts';
import {
  Target,
  CheckCircle2,
  TrendingDown,
  Plus,
  Minus,
  RotateCcw,
  Calendar,
  ArrowRight
} from 'lucide-react';

export type TargetPeriodMode = 'current_month' | 'previous_month' | 'last_30_days' | 'all';

interface KioskTargetMenuViewProps {
  transactions: KioskTransaction[];
  lastImportedBatch?: UploadedPivotBatch | null;
  onNavigateToPivot?: () => void;
  compact?: boolean;
  lang?: 'mr' | 'en';
}

const STORAGE_KEY_MANUAL_TARGETS = 'swami_samarth_ko_manual_targets_v1';

const getTxnDateKey = (t: KioskTransaction): string => {
  if (t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)) return t.dateKey;
  if (t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)) return t.dateTime.slice(0, 10);
  return '';
};

const parseDdMmYyyy = (d: string): number => {
  const m = d.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return 0;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
};

export const KioskTargetMenuView: React.FC<KioskTargetMenuViewProps> = ({
  transactions,
  lastImportedBatch,
  onNavigateToPivot,
  compact = false,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';

  const [periodMode, setPeriodMode] = useState<TargetPeriodMode>('current_month');
  const [statusFilter, setStatusFilter] = useState<'success' | 'all'>('success');
  const [dataSourceMode, setDataSourceMode] = useState<'saved' | 'uploaded'>(() =>
    transactions.length > 0 ? 'saved' : lastImportedBatch ? 'uploaded' : 'saved'
  );

  // Manual count adjustments per period/source key (persisted in localStorage)
  const [manualByKey, setManualByKey] = useState<
    Record<string, Partial<Record<KioskTargetMenuId, number>>>
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_MANUAL_TARGETS);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_MANUAL_TARGETS, JSON.stringify(manualByKey));
    } catch {
      // ignore storage errors
    }
  }, [manualByKey]);

  const activeSource: 'saved' | 'uploaded' =
    dataSourceMode === 'uploaded' && lastImportedBatch && lastImportedBatch.transactions.length > 0
      ? 'uploaded'
      : 'saved';

  const baseTransactions = useMemo<KioskTransaction[]>(() => {
    if (activeSource === 'uploaded' && lastImportedBatch) {
      return lastImportedBatch.transactions;
    }
    return transactions || [];
  }, [activeSource, lastImportedBatch, transactions]);

  // Period boundaries consistent with MonthlyComparison & Pivot views
  const periodMeta = useMemo(() => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const now = new Date();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const realCurrMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const monthSet = new Set<string>();
    let latestTxnMs = 0;
    for (const t of baseTransactions) {
      monthSet.add(extractKioskMonthKey(t));
      const ms = parseDdMmYyyy(getTxnDateKey(t));
      if (ms > latestTxnMs) latestTxnMs = ms;
    }

    const monthsDesc = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
    const currMonthKey = monthsDesc.includes(realCurrMonthKey)
      ? realCurrMonthKey
      : monthsDesc[0] || realCurrMonthKey;

    const currIdx = monthsDesc.indexOf(currMonthKey);
    const prevMonthKey =
      currIdx >= 0 && currIdx + 1 < monthsDesc.length
        ? monthsDesc[currIdx + 1]
        : getPreviousCalendarMonthKey(currMonthKey);

    const isCurrentWindow =
      latestTxnMs > 0 && latestTxnMs <= todayMs && todayMs - latestTxnMs <= 29 * DAY_MS;
    const end30Ms = isCurrentWindow ? todayMs : latestTxnMs || todayMs;
    const start30Ms = end30Ms - 29 * DAY_MS;

    return {
      currMonthKey,
      prevMonthKey,
      currMonthLabelMr: formatMonthKeyLabel(currMonthKey, 'mr'),
      prevMonthLabelMr: formatMonthKeyLabel(prevMonthKey, 'mr'),
      currMonthLabelEn: formatMonthKeyLabel(currMonthKey, 'en'),
      prevMonthLabelEn: formatMonthKeyLabel(prevMonthKey, 'en'),
      start30Ms,
      end30Ms
    };
  }, [baseTransactions]);

  const scopedTransactions = useMemo<KioskTransaction[]>(() => {
    if (periodMode === 'all') return baseTransactions;
    if (periodMode === 'last_30_days') {
      return baseTransactions.filter(t => {
        const ms = parseDdMmYyyy(getTxnDateKey(t));
        return ms >= periodMeta.start30Ms && ms <= periodMeta.end30Ms;
      });
    }
    if (periodMode === 'previous_month') {
      return baseTransactions.filter(t => extractKioskMonthKey(t) === periodMeta.prevMonthKey);
    }
    return baseTransactions.filter(t => extractKioskMonthKey(t) === periodMeta.currMonthKey);
  }, [baseTransactions, periodMode, periodMeta]);

  const periodStorageKey = useMemo(() => {
    if (periodMode === 'current_month') return `${activeSource}|month:${periodMeta.currMonthKey}`;
    if (periodMode === 'previous_month') return `${activeSource}|month:${periodMeta.prevMonthKey}`;
    return `${activeSource}|${periodMode}`;
  }, [activeSource, periodMode, periodMeta.currMonthKey, periodMeta.prevMonthKey]);

  const currentManualCounts = manualByKey[periodStorageKey] || {};
  const hasAnyManual = Boolean(
    (currentManualCounts.initial_deposit || 0) > 0 ||
      (currentManualCounts.sss_enroll || 0) > 0 ||
      (currentManualCounts.apy || 0) > 0
  );

  const adjustManualCount = (id: KioskTargetMenuId, delta: number) => {
    setManualByKey(prev => {
      const currForKey = prev[periodStorageKey] || {};
      const nextVal = Math.max(0, (currForKey[id] || 0) + delta);
      return {
        ...prev,
        [periodStorageKey]: {
          ...currForKey,
          [id]: nextVal
        }
      };
    });
  };

  const resetManualCounts = () => {
    setManualByKey(prev => {
      const next = { ...prev };
      delete next[periodStorageKey];
      return next;
    });
  };

  const targetProgress = useMemo(
    () =>
      buildKioskTargetProgress(scopedTransactions, {
        statusFilter,
        manualCounts: currentManualCounts
      }),
    [scopedTransactions, statusFilter, currentManualCounts]
  );

  const chartData = useMemo(
    () =>
      targetProgress.rows.map(row => ({
        ...row,
        displayLabel: isMr ? row.shortLabelMr : row.shortLabelEn
      })),
    [targetProgress.rows, isMr]
  );

  const activePeriodLabel = useMemo(() => {
    if (periodMode === 'current_month') {
      return isMr
        ? `चालू महिना (${periodMeta.currMonthLabelMr})`
        : `Current Month (${periodMeta.currMonthLabelEn})`;
    }
    if (periodMode === 'previous_month') {
      return isMr
        ? `पाठीमागचा महिना (${periodMeta.prevMonthLabelMr})`
        : `Previous Month (${periodMeta.prevMonthLabelEn})`;
    }
    if (periodMode === 'last_30_days') {
      return isMr ? 'मागील ३० दिवस' : 'Last 30 Days';
    }
    return isMr ? 'सर्व नोंदी' : 'All Records';
  }, [periodMode, periodMeta, isMr]);

  return (
    <section
      aria-label={isMr ? '३ मुख्य मेनू टार्गेट आलेख' : '3-Menu Target Progress Chart'}
      className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
    >
      {/* Header + Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#002a54] shrink-0" />
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
              {isMr ? 'मासिक टार्गेट तपासणी — ३ मुख्य मेनू' : 'Monthly Target Tracker — 3 Key Menus'}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {isMr
              ? '१) इनिशियल डिपॉजिट (१५) · २) SSS एनरोलमेंट (३६) · ३) APY (६) — पूर्ण व किती कमी आहेत'
              : '1) Initial Deposit (15) · 2) SSS Enrollment (36) · 3) APY (6) — Achieved vs Shortfall'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Period Switcher */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: 'current_month', mr: 'चालू महिना', en: 'Current' },
                { id: 'previous_month', mr: 'पाठीमागचा महिना', en: 'Previous' },
                { id: 'last_30_days', mr: '३० दिवस', en: '30 Days' },
                { id: 'all', mr: 'सर्व', en: 'All' }
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriodMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  periodMode === opt.id
                    ? 'bg-[#002a54] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isMr ? opt.mr : opt.en}
              </button>
            ))}
          </div>

          {/* Data Source Toggle (when uploaded batch also exists) */}
          {lastImportedBatch && lastImportedBatch.transactions.length > 0 && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setDataSourceMode('saved')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activeSource === 'saved'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isMr ? 'सेव्ह रजिस्टर' : 'Saved'}
              </button>
              <button
                type="button"
                onClick={() => setDataSourceMode('uploaded')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activeSource === 'uploaded'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isMr ? 'अपलोड PDF' : 'Uploaded'}
              </button>
            </div>
          )}

          {/* Status Filter */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setStatusFilter('success')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                statusFilter === 'success'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'यशस्वी' : 'Success'}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                statusFilter === 'all'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'सर्व' : 'All'}
            </button>
          </div>
        </div>
      </div>

      {/* Hairline-Divided Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border border-slate-200 rounded-xl bg-slate-50/70">
        <div className="px-4 py-3 flex items-center justify-between sm:block">
          <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>{activePeriodLabel}</span>
          </div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 sm:mt-0.5">
            {isMr
              ? `लक्ष्य: ${targetProgress.totalTarget}`
              : `Target: ${targetProgress.totalTarget}`}
            <span className="text-xs font-semibold text-slate-500 ml-1.5">(15 + 36 + 6)</span>
          </div>
        </div>

        <div className="px-4 py-3 flex items-center justify-between sm:block">
          <div className="text-[11px] font-bold text-slate-500">
            {isMr ? 'पूर्ण झालेले व्यवहार' : 'Achieved Count'}
          </div>
          <div className="flex items-baseline gap-2 sm:mt-0.5">
            <span className="text-lg font-extrabold font-mono tabular-nums text-emerald-700">
              {targetProgress.totalActual}
            </span>
            <span className="text-xs font-bold font-mono tabular-nums text-emerald-700">
              ({targetProgress.overallPct}%)
            </span>
          </div>
        </div>

        <div className="px-4 py-3 flex items-center justify-between sm:block">
          <div className="text-[11px] font-bold text-slate-500">
            {isMr ? 'एकूण शिल्लक / कमी' : 'Total Shortfall'}
          </div>
          <div className="sm:mt-0.5">
            {targetProgress.totalRemaining > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-lg font-extrabold font-mono tabular-nums text-rose-700">
                <TrendingDown className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  {targetProgress.totalRemaining} {isMr ? 'कमी' : 'Short'}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-lg font-extrabold font-mono tabular-nums text-emerald-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{isMr ? '० कमी (पूर्ण ✓)' : '0 Short (Met ✓)'}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Content: Stacked Horizontal Target BarChart + 3-Menu Shortfall Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Stacked Horizontal Bar Chart (Achieved vs Remaining Shortfall) */}
        <div className="lg:col-span-7 border border-slate-200 rounded-xl p-3 sm:p-4 bg-white">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-slate-700">
              {isMr
                ? 'टार्गेट चार्ट — हिरवा: पूर्ण झालेले · लाल: किती कमी आहेत'
                : 'Target Chart — Green: Achieved · Red: Shortfall'}
            </span>
            {hasAnyManual && (
              <button
                type="button"
                onClick={resetManualCounts}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-rose-700 whitespace-nowrap shrink-0 cursor-pointer"
                title={isMr ? 'हाताने जोडलेली संख्या रीसेट करा' : 'Reset manual adjustments'}
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isMr ? 'मॅन्युअल रीसेट' : 'Reset manual'}</span>
              </button>
            )}
          </div>

          <div style={{ width: '100%', height: compact ? 195 : 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 6, right: 20, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="displayLabel"
                  width={158}
                  tick={{ fill: '#0f172a', fontSize: 12, fontWeight: 700 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0].payload as KioskTargetRow;
                    return (
                      <div className="bg-slate-900 text-white rounded-xl p-3 text-xs shadow-lg space-y-1.5 min-w-[205px]">
                        <div className="font-bold text-sky-200 border-b border-slate-700 pb-1">
                          {isMr ? row.labelMr : row.labelEn}
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="text-slate-300">{isMr ? 'लक्ष्य (Target):' : 'Target:'}</span>
                          <span className="font-bold text-white">{row.targetCount}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="text-emerald-300">{isMr ? 'पूर्ण झालेले:' : 'Achieved:'}</span>
                          <span className="font-bold text-emerald-300">
                            {row.actualCount} ({row.progressPct}%)
                          </span>
                        </div>
                        {row.manualCount > 0 && (
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                            PDF: {row.pdfCount} + {isMr ? 'मॅन्युअल' : 'Manual'}: {row.manualCount}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums pt-1 border-t border-slate-700">
                          <span className={row.remainingCount > 0 ? 'text-rose-300' : 'text-emerald-300'}>
                            {isMr ? 'किती कमी:' : 'Shortfall:'}
                          </span>
                          <span className={`font-extrabold ${row.remainingCount > 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                            {row.remainingCount > 0
                              ? `${row.remainingCount} ${isMr ? 'कमी' : 'short'}`
                              : row.excessCount > 0
                                ? `${isMr ? 'पूर्ण ✓' : 'Met ✓'} (+${row.excessCount})`
                                : isMr
                                  ? '० कमी ✓'
                                  : '0 short ✓'}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  wrapperStyle={{ fontSize: 11, fontWeight: 700, paddingBottom: 6 }}
                />
                <Bar
                  dataKey="achievedCapped"
                  name={isMr ? 'पूर्ण झालेले' : 'Achieved'}
                  stackId="target"
                  fill="#16a34a"
                  radius={[4, 0, 0, 4]}
                  barSize={26}
                />
                <Bar
                  dataKey="remainingCount"
                  name={isMr ? 'किती कमी' : 'Shortfall'}
                  stackId="target"
                  fill="#f43f5e"
                  radius={[0, 4, 4, 0]}
                  barSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3-Menu Crisp Shortfall Table */}
        <div className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden bg-white">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="px-3 py-2.5">{isMr ? 'मेनू (फक्त ३)' : 'Menu (3 Only)'}</th>
                <th className="px-2.5 py-2.5 text-center">{isMr ? 'लक्ष्य' : 'Target'}</th>
                <th className="px-2.5 py-2.5 text-center">{isMr ? 'पूर्ण' : 'Done'}</th>
                <th className="px-3 py-2.5 text-right">{isMr ? 'किती कमी' : 'Shortfall'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {targetProgress.rows.map(row => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-3">
                    <div className="font-bold text-slate-900">
                      {isMr ? row.labelMr : row.labelEn}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          row.isMet ? 'bg-emerald-600' : 'bg-[#002a54]'
                        }`}
                        style={{ width: `${Math.min(100, row.progressPct)}%` }}
                      />
                    </div>
                  </td>

                  <td className="px-2.5 py-3 text-center font-mono tabular-nums font-bold text-slate-700">
                    {row.targetCount}
                  </td>

                  <td className="px-2.5 py-3 text-center">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => adjustManualCount(row.id, -1)}
                        disabled={row.manualCount <= 0}
                        aria-label={isMr ? 'कमी करा' : 'Decrease manual count'}
                        className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="min-w-[24px] text-center font-mono tabular-nums font-extrabold text-slate-900">
                        {row.actualCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustManualCount(row.id, 1)}
                        aria-label={isMr ? 'वाढवा' : 'Increase manual count'}
                        className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    {row.manualCount > 0 && (
                      <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
                        PDF {row.pdfCount} + {row.manualCount}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    {row.remainingCount > 0 ? (
                      <span className="inline-flex items-center justify-end gap-1 font-mono tabular-nums font-extrabold text-rose-700">
                        <TrendingDown className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>
                          {row.remainingCount} {isMr ? 'कमी' : 'short'}
                        </span>
                      </span>
                    ) : (
                      <div className="inline-flex flex-col items-end">
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{isMr ? 'पूर्ण ✓' : 'Met ✓'}</span>
                        </span>
                        {row.excessCount > 0 && (
                          <span className="text-[10px] font-mono tabular-nums font-semibold text-emerald-600">
                            +{row.excessCount} {isMr ? 'जादा' : 'extra'}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-slate-900">
                <td className="px-3 py-2.5">{isMr ? 'एकूण बेरीज' : 'Total'}</td>
                <td className="px-2.5 py-2.5 text-center font-mono tabular-nums">
                  {targetProgress.totalTarget}
                </td>
                <td className="px-2.5 py-2.5 text-center font-mono tabular-nums text-emerald-700">
                  {targetProgress.totalActual}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                  {targetProgress.totalRemaining > 0 ? (
                    <span className="text-rose-700">
                      {targetProgress.totalRemaining} {isMr ? 'कमी' : 'short'}
                    </span>
                  ) : (
                    <span className="text-emerald-700">{isMr ? '० कमी ✓' : '0 short ✓'}</span>
                  )}
                </td>
              </tr>
            </tfoot>
          </table>

          <div className="px-3 py-2 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {isMr
                ? 'टीप: PDF मध्ये APY/नोंद वेगळी असल्यास + / − ने संख्या जोडा.'
                : 'Tip: Use + / − if APY or offline enrollments are counted separately.'}
            </span>
            {onNavigateToPivot && !compact && (
              <button
                type="button"
                onClick={onNavigateToPivot}
                className="inline-flex items-center gap-1 font-bold text-[#002a54] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isMr ? 'PDF अपलोड' : 'Upload PDF'}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
