import React, { useMemo, useState } from 'react';
import { KioskTransaction } from '../types/banking';
import {
  buildMonthlyKioskComparison,
  MonthlyMenuComparisonRow
} from '../utils/kioskTransactionAuditor';
import {
  BarChart,
  Bar,
  ComposedChart,
  Line,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  ArrowRight,
  PieChart as PieChartIcon,
  Activity
} from 'lucide-react';

interface MonthlyKioskComparisonWidgetProps {
  transactions: KioskTransaction[];
  onNavigateToPivot?: () => void;
  lang?: 'mr' | 'en';
}

const formatCompactInr = (val: number): string => {
  const abs = Math.abs(val);
  if (abs >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `₹${Math.round(val / 1000)}k`;
  return `₹${val}`;
};

export const MonthlyKioskComparisonWidget: React.FC<MonthlyKioskComparisonWidgetProps> = ({
  transactions,
  onNavigateToPivot,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';

  const [metricMode, setMetricMode] = useState<'amount' | 'count'>('amount');
  const [statusFilter, setStatusFilter] = useState<'success' | 'all'>('success');
  const [sortBy, setSortBy] = useState<'volume' | 'diff' | 'name'>('volume');
  const [chartViewMode, setChartViewMode] = useState<'columns' | 'delta' | 'donut'>('columns');
  const [balancedScale, setBalancedScale] = useState<boolean>(true);
  const [pickedPrevMonth, setPickedPrevMonth] = useState<string | undefined>(undefined);
  const [pickedCurrMonth, setPickedCurrMonth] = useState<string | undefined>(undefined);

  const settlementDecisions = useMemo<Record<string, 'yes' | 'no'>>(() => {
    try {
      const saved = localStorage.getItem('swami_samarth_ko_settlement_decisions_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return {};
  }, [transactions]);

  const comparison = useMemo(
    () =>
      buildMonthlyKioskComparison(transactions || [], {
        prevMonthKey: pickedPrevMonth,
        currMonthKey: pickedCurrMonth,
        statusFilter,
        sortBy,
        settlementDecisions,
        lang
      }),
    [transactions, pickedPrevMonth, pickedCurrMonth, statusFilter, sortBy, settlementDecisions, lang]
  );

  const shortenMenuLabel = (name: string): string => {
    if (name.length <= 14) return name;
    return `${name.slice(0, 12)}…`;
  };

  const chartData = useMemo(
    () =>
      comparison.rows.map(r => {
        const prevVal = metricMode === 'amount' ? r.prevAmount : r.prevCount;
        const currVal = metricMode === 'amount' ? r.currAmount : r.currCount;
        const diffVal = metricMode === 'amount' ? r.amountDiff : r.countDiff;
        const rawPct = metricMode === 'amount' ? r.amountPctChange : r.countPctChange;
        const pctDisplay =
          rawPct !== null
            ? Math.max(-100, Math.min(250, rawPct))
            : diffVal > 0
              ? 100
              : diffVal < 0
                ? -100
                : 0;

        return {
          ...r,
          shortMenu: shortenMenuLabel(r.menuType),
          prevValue: prevVal,
          currValue: currVal,
          prevPlot: balancedScale ? Math.sqrt(Math.max(0, prevVal)) : prevVal,
          currPlot: balancedScale ? Math.sqrt(Math.max(0, currVal)) : currVal,
          diffValue: diffVal,
          pctPlot: pctDisplay,
          rawPct
        };
      }),
    [comparison.rows, metricMode, balancedScale]
  );

  const donutData = useMemo(() => {
    const palette = ['#0284c7', '#0f766e', '#6366f1', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#64748b'];
    const nonZero = chartData.filter(d => d.currValue > 0);
    const sorted = [...nonZero].sort((a, b) => b.currValue - a.currValue);
    const top = sorted.slice(0, 6);
    const rest = sorted.slice(6);
    const result = top.map((item, idx) => ({
      name: item.menuType,
      value: item.currValue,
      color: palette[idx % palette.length]
    }));
    if (rest.length > 0) {
      const restSum = rest.reduce((s, x) => s + x.currValue, 0);
      if (restSum > 0) {
        result.push({
          name: isMr ? `इतर (${rest.length} मेनू)` : `Others (${rest.length})`,
          value: restSum,
          color: '#94a3b8'
        });
      }
    }
    return result;
  }, [chartData, isMr]);

  const donutTotal = useMemo(() => donutData.reduce((s, d) => s + d.value, 0), [donutData]);

  // Clean fixed responsive height per chart view
  const chartHeight = chartViewMode === 'delta' ? Math.max(260, comparison.rows.length * 29 + 36) : 340;

  const totalDiff =
    metricMode === 'amount' ? comparison.totals.amountDiff : comparison.totals.countDiff;
  const topIncrease =
    metricMode === 'amount'
      ? comparison.topIncreaseAmountMenu
      : comparison.topIncreaseCountMenu;
  const topDecrease =
    metricMode === 'amount'
      ? comparison.topDecreaseAmountMenu
      : comparison.topDecreaseCountMenu;

  const formatDiffCompact = (row: MonthlyMenuComparisonRow): string => {
    const diff = metricMode === 'amount' ? row.amountDiff : row.countDiff;
    if (diff === 0) return isMr ? 'समान' : 'Same';
    const sign = diff > 0 ? '+' : '-';
    if (metricMode === 'amount') {
      return `${sign}₹${Math.abs(diff).toLocaleString('en-IN')}`;
    }
    return `${sign}${Math.abs(diff).toLocaleString('en-IN')}`;
  };

  if (!transactions || transactions.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900">
            {isMr ? 'मागील वि. चालू महिना — सर्व व्यवहार तुलना' : 'Previous vs Current Month Comparison'}
          </h3>
          <p className="text-xs text-slate-500">
            {isMr
              ? 'सेव्ह केलेल्या व्यवहारांतून मागील व चालू महिन्यातील वाढ/घट पाहण्यासाठी प्रथम PDF अपलोड व सेव्ह करा.'
              : 'Upload and save kiosk transaction PDFs to compare previous vs current month across all transaction types.'}
          </p>
        </div>
        {onNavigateToPivot && (
          <button
            type="button"
            onClick={onNavigateToPivot}
            className="px-4 py-2 bg-[#002a54] hover:bg-[#093e78] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>{isMr ? 'व्यवहार अपलोड करा' : 'Upload Transactions'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label={isMr ? 'मासिक व्यवहार तुलना आलेख' : 'Monthly Transaction Comparison Chart'}
      className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
    >
      {/* Header + Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#002a54] shrink-0" />
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
              {isMr
                ? 'मागील वि. चालू महिना — सर्व व्यवहार तुलना आलेख'
                : 'Previous vs Current Month — All Transaction Menus'}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span>{isMr ? 'सेव केलेले व्यवहार' : 'Saved transactions'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-700 font-semibold">
              {comparison.rows.length} {isMr ? 'सर्व मेनू' : 'menus'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isMr
                ? `${comparison.prevMonthLabelMr} वि. ${comparison.currMonthLabelMr}`
                : `${comparison.prevMonthLabelEn} vs ${comparison.currMonthLabelEn}`}
            </span>
          </div>
        </div>

        {/* Interactive Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Month Pickers */}
          <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="text-slate-500 font-semibold whitespace-nowrap">
              {isMr ? 'मागील:' : 'Prev:'}
            </span>
            <select
              value={comparison.prevMonthKey}
              onChange={(e) => setPickedPrevMonth(e.target.value)}
              aria-label={isMr ? 'मागील महिना निवडा' : 'Select Previous Month'}
              className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
            >
              {comparison.availableMonths.map(m => (
                <option key={`prev-${m.monthKey}`} value={m.monthKey}>
                  {isMr ? m.labelMr : m.labelEn} ({m.txnCount})
                </option>
              ))}
            </select>
            <span className="text-slate-300 px-0.5">/</span>
            <span className="text-slate-500 font-semibold whitespace-nowrap">
              {isMr ? 'चालू:' : 'Curr:'}
            </span>
            <select
              value={comparison.currMonthKey}
              onChange={(e) => setPickedCurrMonth(e.target.value)}
              aria-label={isMr ? 'चालू महिना निवडा' : 'Select Current Month'}
              className="bg-transparent font-bold text-[#002a54] focus:outline-none cursor-pointer"
            >
              {comparison.availableMonths.map(m => (
                <option key={`curr-${m.monthKey}`} value={m.monthKey}>
                  {isMr ? m.labelMr : m.labelEn} ({m.txnCount})
                </option>
              ))}
            </select>
          </div>

          {/* Metric Segmented Control */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setMetricMode('amount')}
              className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                metricMode === 'amount'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'रक्कम (₹)' : 'Amount (₹)'}
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('count')}
              className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                metricMode === 'count'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'व्यवहार संख्या' : 'Count'}
            </button>
          </div>

          {/* Status Filter Segmented Control */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('success')}
              className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                statusFilter === 'success'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'यशस्वी' : 'Success'}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                statusFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'सर्व स्थिती' : 'All'}
            </button>
          </div>

          {/* Sort Segmented Control */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setSortBy('volume')}
              className={`px-2 py-1 rounded-md font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                sortBy === 'volume'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'मोठे व्यवहार' : 'Top'}
            </button>
            <button
              type="button"
              onClick={() => setSortBy('diff')}
              className={`px-2 py-1 rounded-md font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                sortBy === 'diff'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'फरक' : 'Delta'}
            </button>
            <button
              type="button"
              onClick={() => setSortBy('name')}
              className={`px-2 py-1 rounded-md font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                sortBy === 'name'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              A–Z
            </button>
          </div>
        </div>
      </div>

      {/* Compact Top Comparison Strip (No nested shadow cards — hairline divided grid) */}
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 bg-slate-50/70 border border-slate-200 rounded-xl">
        <div className="px-4 py-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              {isMr ? `मागील महिना (${comparison.prevMonthLabelMr})` : `Prev (${comparison.prevMonthLabelEn})`}
            </div>
            <div className="text-base font-black font-mono tabular-nums text-slate-800">
              {metricMode === 'amount'
                ? `₹${comparison.totals.prevAmount.toLocaleString('en-IN')}`
                : `${comparison.totals.prevCount.toLocaleString('en-IN')} ${isMr ? 'व्यवहार' : 'txns'}`}
            </div>
          </div>
          <div className="text-[11px] text-slate-500 font-mono tabular-nums text-right">
            {comparison.prevMonthHasData
              ? `${comparison.totals.prevCount} ${isMr ? 'नोंदी' : 'rows'}`
              : isMr ? 'नोंदी सेव नाहीत' : 'No saved data'}
          </div>
        </div>

        <div className="px-4 py-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              {isMr ? `चालू महिना (${comparison.currMonthLabelMr})` : `Curr (${comparison.currMonthLabelEn})`}
            </div>
            <div className="text-base font-black font-mono tabular-nums text-[#002a54]">
              {metricMode === 'amount'
                ? `₹${comparison.totals.currAmount.toLocaleString('en-IN')}`
                : `${comparison.totals.currCount.toLocaleString('en-IN')} ${isMr ? 'व्यवहार' : 'txns'}`}
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-1 text-xs font-bold font-mono tabular-nums ${
              totalDiff > 0
                ? 'text-emerald-700'
                : totalDiff < 0
                  ? 'text-rose-700'
                  : 'text-slate-500'
            }`}
          >
            {totalDiff > 0 ? (
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            ) : totalDiff < 0 ? (
              <TrendingDown className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Minus className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {totalDiff === 0
                ? isMr ? 'समान' : 'Equal'
                : metricMode === 'amount'
                  ? `${totalDiff > 0 ? '+' : '-'}₹${Math.abs(totalDiff).toLocaleString('en-IN')} ${
                      totalDiff > 0 ? (isMr ? 'जास्त' : 'Up') : (isMr ? 'कमी' : 'Down')
                    }`
                  : `${totalDiff > 0 ? '+' : '-'}${Math.abs(totalDiff)} ${
                      totalDiff > 0 ? (isMr ? 'जास्त' : 'Up') : (isMr ? 'कमी' : 'Down')
                    }`}
            </span>
          </div>
        </div>

        <div className="px-4 py-2.5 flex flex-col justify-center gap-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-emerald-700 font-semibold inline-flex items-center gap-1 truncate">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isMr ? 'सर्वाधिक जास्त:' : 'Highest ↑:'}{' '}
                <strong className="text-slate-900">
                  {topIncrease ? topIncrease.menuType : '—'}
                </strong>
              </span>
            </span>
            {topIncrease && (
              <span className="font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap shrink-0">
                {formatDiffCompact(topIncrease)}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-rose-700 font-semibold inline-flex items-center gap-1 truncate">
              <TrendingDown className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isMr ? 'सर्वाधिक कमी:' : 'Highest ↓:'}{' '}
                <strong className="text-slate-900">
                  {topDecrease ? topDecrease.menuType : '—'}
                </strong>
              </span>
            </span>
            {topDecrease && (
              <span className="font-mono tabular-nums font-bold text-rose-700 whitespace-nowrap shrink-0">
                {formatDiffCompact(topDecrease)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Compact 2-Column Split: Enhanced Visual Chart Suite + Exact Delta Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Interactive 3-Mode Chart Suite */}
        <div className="lg:col-span-7 border border-slate-200 rounded-xl p-3.5 bg-white space-y-3">
          {/* Chart Switcher Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-[11px]">
              <button
                type="button"
                onClick={() => setChartViewMode('columns')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                  chartViewMode === 'columns'
                    ? 'bg-[#002a54] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{isMr ? 'स्तंभ व ट्रेंड' : 'Columns'}</span>
              </button>
              <button
                type="button"
                onClick={() => setChartViewMode('delta')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                  chartViewMode === 'delta'
                    ? 'bg-[#002a54] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>{isMr ? 'वाढ / घट (%)' : 'Growth / Drop'}</span>
              </button>
              <button
                type="button"
                onClick={() => setChartViewMode('donut')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                  chartViewMode === 'donut'
                    ? 'bg-[#002a54] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PieChartIcon className="w-3.5 h-3.5" />
                <span>{isMr ? 'हिस्सा (Donut)' : 'Share Donut'}</span>
              </button>
            </div>

            {chartViewMode === 'columns' && (
              <button
                type="button"
                onClick={() => setBalancedScale(v => !v)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                  balancedScale
                    ? 'bg-sky-50 text-[#002a54] border-sky-200'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
                title={
                  isMr
                    ? 'लहान व मोठे सर्व व्यवहार स्पष्ट दिसण्यासाठी संतुलित स्केल'
                    : 'Square-root balanced scale makes small & large bars equally readable'
                }
              >
                {balancedScale
                  ? isMr ? 'संतुलित स्केल: चालू' : 'Balanced Scale: ON'
                  : isMr ? 'संतुलित स्केल: बंद' : 'Linear Scale'}
              </button>
            )}
          </div>

          {/* VIEW 1: Vertical Gradient Grouped Columns + Trend Line */}
          {chartViewMode === 'columns' && (
            <div style={{ height: `${chartHeight}px` }} className="w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 10, right: 12, left: 4, bottom: 26 }}
                  barGap={3}
                  barCategoryGap="24%"
                >
                  <defs>
                    <linearGradient id="kioskPrevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#64748b" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#94a3b8" stopOpacity={0.55} />
                    </linearGradient>
                    <linearGradient id="kioskCurrGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0284c7" stopOpacity={1} />
                      <stop offset="100%" stopColor="#002a54" stopOpacity={0.85} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="shortMenu"
                    interval={0}
                    angle={-28}
                    textAnchor="end"
                    height={64}
                    tick={{ fontSize: 10, fill: '#334155', fontWeight: 600 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                    tickFormatter={(v) => {
                      const num = Number(v);
                      const actual = balancedScale ? Math.round(num * num) : num;
                      return metricMode === 'amount'
                        ? formatCompactInr(actual)
                        : actual.toLocaleString('en-IN');
                    }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(2, 132, 199, 0.06)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const row = payload[0].payload as MonthlyMenuComparisonRow;
                      const diffAmt = row.amountDiff;
                      const diffCnt = row.countDiff;
                      return (
                        <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[225px]">
                          <div className="font-bold text-amber-300 border-b border-slate-700 pb-1">
                            {row.menuType}
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-slate-300">
                              {isMr ? comparison.prevMonthLabelMr : comparison.prevMonthLabelEn}:
                            </span>
                            <span className="font-mono tabular-nums font-bold">
                              ₹{row.prevAmount.toLocaleString('en-IN')} ({row.prevCount})
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-sky-300">
                              {isMr ? comparison.currMonthLabelMr : comparison.currMonthLabelEn}:
                            </span>
                            <span className="font-mono tabular-nums font-bold text-white">
                              ₹{row.currAmount.toLocaleString('en-IN')} ({row.currCount})
                            </span>
                          </div>
                          <div className="pt-1 border-t border-slate-800 flex items-center justify-between gap-4 font-mono tabular-nums font-bold">
                            <span className="text-slate-400">{isMr ? 'फरक:' : 'Change:'}</span>
                            <span
                              className={
                                diffAmt > 0 || (diffAmt === 0 && diffCnt > 0)
                                  ? 'text-emerald-400'
                                  : diffAmt < 0 || (diffAmt === 0 && diffCnt < 0)
                                    ? 'text-rose-400'
                                    : 'text-slate-300'
                              }
                            >
                              {metricMode === 'amount'
                                ? `${diffAmt > 0 ? '+' : diffAmt < 0 ? '-' : ''}₹${Math.abs(diffAmt).toLocaleString('en-IN')} ${
                                    diffAmt > 0 ? (isMr ? 'जास्त' : 'Up') : diffAmt < 0 ? (isMr ? 'कमी' : 'Down') : (isMr ? 'समान' : 'Same')
                                  }`
                                : `${diffCnt > 0 ? '+' : diffCnt < 0 ? '-' : ''}${Math.abs(diffCnt)} ${
                                    diffCnt > 0 ? (isMr ? 'जास्त' : 'Up') : diffCnt < 0 ? (isMr ? 'कमी' : 'Down') : (isMr ? 'समान' : 'Same')
                                  }`}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11, paddingTop: 2 }} />
                  <Bar
                    dataKey="prevPlot"
                    name={isMr ? `मागील (${comparison.prevMonthLabelMr})` : comparison.prevMonthLabelEn}
                    fill="url(#kioskPrevGrad)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={20}
                  />
                  <Bar
                    dataKey="currPlot"
                    name={isMr ? `चालू (${comparison.currMonthLabelMr})` : comparison.currMonthLabelEn}
                    fill="url(#kioskCurrGrad)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={20}
                  />
                  <Line
                    type="monotone"
                    dataKey="currPlot"
                    name={isMr ? 'चालू ट्रेंड' : 'Trend'}
                    stroke="#f59e0b"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#f59e0b', strokeWidth: 1, stroke: '#ffffff' }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* VIEW 2: Diverging % Growth / Drop Horizontal Chart (Green vs Rose centered at 0%) */}
          {chartViewMode === 'delta' && (
            <div style={{ height: `${chartHeight}px` }} className="w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 6, right: 24, left: 6, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    domain={[-100, 250]}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    tickFormatter={(v) => `${Number(v) > 0 ? '+' : ''}${v}%`}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="menuType"
                    width={152}
                    interval={0}
                    tick={{ fontSize: 11, fill: '#1e293b', fontWeight: 600 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <ReferenceLine x={0} stroke="#334155" strokeWidth={1.5} />
                  <Tooltip
                    cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const row = payload[0].payload as MonthlyMenuComparisonRow & { rawPct: number | null };
                      const diff = metricMode === 'amount' ? row.amountDiff : row.countDiff;
                      return (
                        <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1 min-w-[210px]">
                          <div className="font-bold text-amber-300">{row.menuType}</div>
                          <div className="flex justify-between gap-4 font-mono">
                            <span className="text-slate-300">{isMr ? 'मागील:' : 'Prev:'}</span>
                            <span>{metricMode === 'amount' ? `₹${row.prevAmount.toLocaleString('en-IN')}` : row.prevCount}</span>
                          </div>
                          <div className="flex justify-between gap-4 font-mono">
                            <span className="text-sky-300">{isMr ? 'चालू:' : 'Curr:'}</span>
                            <span>{metricMode === 'amount' ? `₹${row.currAmount.toLocaleString('en-IN')}` : row.currCount}</span>
                          </div>
                          <div className={`flex justify-between gap-4 font-mono font-bold pt-1 border-t border-slate-800 ${diff >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            <span>{isMr ? 'बदल:' : 'Change:'}</span>
                            <span>
                              {diff > 0 ? '+' : diff < 0 ? '-' : ''}
                              {metricMode === 'amount' ? `₹${Math.abs(diff).toLocaleString('en-IN')}` : Math.abs(diff)}
                              {row.rawPct !== null ? ` (${row.rawPct > 0 ? '+' : ''}${row.rawPct}%)` : ''}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="pctPlot"
                    name={isMr ? 'वाढ (+) / घट (-)' : 'Growth / Drop %'}
                    radius={[4, 4, 4, 4]}
                    barSize={14}
                  >
                    {chartData.map(entry => (
                      <Cell
                        key={`cell-${entry.menuType}`}
                        fill={entry.diffValue > 0 ? '#16a34a' : entry.diffValue < 0 ? '#e11d48' : '#94a3b8'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* VIEW 3: Current Month Share Donut Chart */}
          {chartViewMode === 'donut' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center min-h-[340px]">
              <div className="sm:col-span-7 h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={104}
                      paddingAngle={2}
                      stroke="#ffffff"
                      strokeWidth={2}
                    >
                      {donutData.map(entry => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const item = payload[0].payload as { name: string; value: number };
                        const pct = donutTotal > 0 ? ((item.value / donutTotal) * 100).toFixed(1) : '0.0';
                        return (
                          <div className="bg-slate-900 text-white px-3 py-2 rounded-xl shadow-lg border border-slate-700 text-xs font-mono">
                            <div className="font-sans font-bold text-amber-300 mb-0.5">{item.name}</div>
                            <div>
                              {metricMode === 'amount'
                                ? `₹${item.value.toLocaleString('en-IN')}`
                                : `${item.value} ${isMr ? 'व्यवहार' : 'txns'}`}{' '}
                              ({pct}%)
                            </div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="sm:col-span-5 space-y-2 pr-1">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {isMr ? `चालू महिना हिस्सा (${comparison.currMonthLabelMr})` : 'Current Month Share'}
                </div>
                <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                  {donutData.map(d => {
                    const pct = donutTotal > 0 ? ((d.value / donutTotal) * 100).toFixed(1) : '0.0';
                    return (
                      <div key={d.name} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 last:border-b-0">
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                          <span className="font-semibold text-slate-800 truncate">{d.name}</span>
                        </span>
                        <span className="font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap shrink-0">
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Compact All-Menus Comparison Table (prev, curr, जास्त / कमी) */}
        <div className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden">
          <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-slate-700">
            <span>{isMr ? `सर्व व्यवहार मेनू (${comparison.rows.length})` : `All Menus (${comparison.rows.length})`}</span>
            <span className="text-slate-500 font-normal">
              {isMr ? 'जास्त (▲) / कमी (▼)' : 'Increase / Decrease'}
            </span>
          </div>
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50/90 text-[11px] text-slate-600 font-bold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-2.5 py-2">{isMr ? 'मेनू प्रकार' : 'Menu'}</th>
                  <th className="px-2 py-2 text-right">{isMr ? 'मागील' : 'Prev'}</th>
                  <th className="px-2 py-2 text-right">{isMr ? 'चालू' : 'Curr'}</th>
                  <th className="px-2.5 py-2 text-right">{isMr ? 'जास्त / कमी' : 'Diff'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparison.rows.map(row => {
                  const prevVal = metricMode === 'amount' ? row.prevAmount : row.prevCount;
                  const currVal = metricMode === 'amount' ? row.currAmount : row.currCount;
                  const diffVal = metricMode === 'amount' ? row.amountDiff : row.countDiff;
                  const pct = metricMode === 'amount' ? row.amountPctChange : row.countPctChange;

                  const isUp = diffVal > 0;
                  const isDown = diffVal < 0;
                  const isZeroRupeeNonCash =
                    metricMode === 'amount' && row.prevAmount === 0 && row.currAmount === 0;

                  return (
                    <tr key={row.menuType} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-2.5 py-2 font-semibold text-slate-800">
                        <div className="truncate max-w-[150px]" title={row.menuType}>
                          {row.menuType}
                        </div>
                        {isZeroRupeeNonCash && (row.prevCount > 0 || row.currCount > 0) && (
                          <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                            {row.prevCount} → {row.currCount} {isMr ? 'व्यवहार' : 'txns'}
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {metricMode === 'amount'
                          ? `₹${prevVal.toLocaleString('en-IN')}`
                          : prevVal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {metricMode === 'amount'
                          ? `₹${currVal.toLocaleString('en-IN')}`
                          : currVal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {isZeroRupeeNonCash && row.countDiff !== 0 ? (
                          <span
                            className={`inline-flex items-center justify-end gap-0.5 font-bold text-[11px] ${
                              row.countDiff > 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {row.countDiff > 0 ? (
                              <TrendingUp className="w-3 h-3 shrink-0" />
                            ) : (
                              <TrendingDown className="w-3 h-3 shrink-0" />
                            )}
                            <span>
                              {row.countDiff > 0 ? '+' : '-'}
                              {Math.abs(row.countDiff)} ({row.countDiff > 0 ? (isMr ? 'जास्त' : 'Up') : (isMr ? 'कमी' : 'Down')})
                            </span>
                          </span>
                        ) : (
                          <div className="inline-flex flex-col items-end">
                            <span
                              className={`inline-flex items-center gap-0.5 font-bold ${
                                isUp
                                  ? 'text-emerald-700'
                                  : isDown
                                    ? 'text-rose-700'
                                    : 'text-slate-400'
                              }`}
                            >
                              {isUp && <TrendingUp className="w-3 h-3 shrink-0" />}
                              {isDown && <TrendingDown className="w-3 h-3 shrink-0" />}
                              <span>
                                {diffVal === 0
                                  ? isMr ? 'समान' : 'Same'
                                  : metricMode === 'amount'
                                    ? `${isUp ? '+' : '-'}₹${Math.abs(diffVal).toLocaleString('en-IN')} ${
                                        isUp ? (isMr ? 'जास्त' : 'Up') : (isMr ? 'कमी' : 'Down')
                                      }`
                                    : `${isUp ? '+' : '-'}${Math.abs(diffVal)} ${
                                        isUp ? (isMr ? 'जास्त' : 'Up') : (isMr ? 'कमी' : 'Down')
                                      }`}
                              </span>
                            </span>
                            {pct !== null && diffVal !== 0 && (
                              <span className="text-[10px] text-slate-400">
                                ({pct > 0 ? `+${pct}%` : `${pct}%`})
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {!comparison.prevMonthHasData && (
        <p className="text-[11px] text-slate-500">
          {isMr
            ? `टीप: सध्या मागील महिन्याचे (${comparison.prevMonthLabelMr}) सेव्ह केलेले व्यवहार उपलब्ध नाहीत; त्या महिन्याची PDF अपलोड करून सेव्ह केल्यास दोन्ही महिन्यांची थेट तुलना ग्राफमध्ये दिसेल.`
            : `Note: No saved transactions found for ${comparison.prevMonthLabelEn} yet. Upload & save PDFs for that month to compare both months.`}
        </p>
      )}
    </section>
  );
};
