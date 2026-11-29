import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Area,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { TrendingUp, BarChart3, ChevronDown, ChevronUp, Wallet } from 'lucide-react';

const STORAGE_KEY_BY_CASH_V2 = 'swami_samarth_kiosk_by_cash_v2';

interface StoredCashRecord {
  denoms?: {
    n500?: number;
    n200?: number;
    n100?: number;
    n50?: number;
    n20?: number;
    n10?: number;
    coinsAmount?: number;
  };
  otherAccounts?: Array<{ amount?: number }>;
  extraAnamatAccounts?: Array<{ amount?: number }>;
  savedAt?: string;
}

export interface DailyCashTrendPoint {
  dateKey: string; // DD-MM-YYYY
  shortLabel: string; // DD/MM
  actualCash: number; // DENO CASH + OTHER
  reserveAnamat: number; // जादा अनामत
  netOwnCash: number; // actualCash - reserveAnamat
  reserveRatioPct: number;
  hasRecord: boolean;
  savedAt?: string;
}

interface ReserveVsActualCashTrendChartProps {
  onOpenCashMenu?: () => void;
  lang?: 'mr' | 'en';
}

function parseDdmmyyyyToDate(dk: string): Date | null {
  const m = dk.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return null;
  const dt = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatDateToDdmmyyyy(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatShortAxisDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

export function buildReserveTrendSeries(
  rawStore: Record<string, StoredCashRecord>,
  daysWindow: 14 | 30 = 30
): DailyCashTrendPoint[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let anchorEnd = new Date(today.getTime());

  // Ensure latest saved date in store is included if ahead or recent
  for (const dk of Object.keys(rawStore)) {
    const parsed = parseDdmmyyyyToDate(dk);
    if (parsed && parsed.getTime() > anchorEnd.getTime()) {
      anchorEnd = parsed;
    }
  }

  const points: DailyCashTrendPoint[] = [];

  for (let i = daysWindow - 1; i >= 0; i--) {
    const dayDate = new Date(anchorEnd.getTime());
    dayDate.setDate(anchorEnd.getDate() - i);
    const dateKey = formatDateToDdmmyyyy(dayDate);
    const shortLabel = formatShortAxisDate(dayDate);
    const rec = rawStore[dateKey];

    if (rec) {
      const d = rec.denoms || {};
      const denoCash =
        (Number(d.n500) || 0) * 500 +
        (Number(d.n200) || 0) * 200 +
        (Number(d.n100) || 0) * 100 +
        (Number(d.n50) || 0) * 50 +
        (Number(d.n20) || 0) * 20 +
        (Number(d.n10) || 0) * 10 +
        (Number(d.coinsAmount) || 0);
      const otherCash = Array.isArray(rec.otherAccounts)
        ? rec.otherAccounts.reduce((s, a) => s + (Number(a.amount) || 0), 0)
        : 0;
      const reserveAnamat = Array.isArray(rec.extraAnamatAccounts)
        ? rec.extraAnamatAccounts.reduce((s, a) => s + (Number(a.amount) || 0), 0)
        : 0;
      const actualCash = denoCash + otherCash;
      const netOwnCash = actualCash - reserveAnamat;
      const reserveRatioPct = actualCash > 0 ? Math.round((reserveAnamat / actualCash) * 1000) / 10 : 0;

      points.push({
        dateKey,
        shortLabel,
        actualCash,
        reserveAnamat,
        netOwnCash,
        reserveRatioPct,
        hasRecord: true,
        savedAt: rec.savedAt
      });
    } else {
      points.push({
        dateKey,
        shortLabel,
        actualCash: 0,
        reserveAnamat: 0,
        netOwnCash: 0,
        reserveRatioPct: 0,
        hasRecord: false
      });
    }
  }

  return points;
}

function readCashStore(): Record<string, StoredCashRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BY_CASH_V2);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export const ReserveVsActualCashTrendChart: React.FC<ReserveVsActualCashTrendChartProps> = ({
  onOpenCashMenu,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const [storeVersion, setStoreVersion] = useState(0);
  const [rangeMode, setRangeMode] = useState<'30d' | '14d' | 'recorded'>('30d');
  const [chartType, setChartType] = useState<'trend' | 'bar'>('trend');
  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    const handleRefresh = () => setStoreVersion(v => v + 1);
    window.addEventListener('by-cash-updated', handleRefresh);
    window.addEventListener('storage', handleRefresh);
    return () => {
      window.removeEventListener('by-cash-updated', handleRefresh);
      window.removeEventListener('storage', handleRefresh);
    };
  }, []);

  const { chartSeries, stats } = useMemo(() => {
    const rawStore = readCashStore();
    const days30 = buildReserveTrendSeries(rawStore, 30);
    const recordedDays = days30.filter(p => p.hasRecord);

    const series =
      rangeMode === '14d'
        ? days30.slice(-14)
        : rangeMode === 'recorded'
          ? recordedDays
          : days30;

    const latestRecorded =
      recordedDays.length > 0 ? recordedDays[recordedDays.length - 1] : null;
    const peakReserve = recordedDays.reduce(
      (max, p) => (p.reserveAnamat > max ? p.reserveAnamat : max),
      0
    );
    const avgReserve =
      recordedDays.length > 0
        ? Math.round(
            recordedDays.reduce((s, p) => s + p.reserveAnamat, 0) / recordedDays.length
          )
        : 0;

    return {
      chartSeries: series,
      stats: {
        recordedCount: recordedDays.length,
        latestActual: latestRecorded?.actualCash || 0,
        latestReserve: latestRecorded?.reserveAnamat || 0,
        latestNetOwn: latestRecorded?.netOwnCash || 0,
        latestRatio: latestRecorded?.reserveRatioPct || 0,
        latestDate: latestRecorded?.dateKey || '-',
        peakReserve,
        avgReserve
      }
    };
  }, [storeVersion, rangeMode]);

  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const point: DailyCashTrendPoint = payload[0].payload;

    return (
      <div className="bg-slate-900 text-white p-3 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1.5 min-w-[210px]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-700 pb-1.5">
          <span className="font-mono font-bold text-slate-100">{point.dateKey}</span>
          <span className="text-[11px] text-slate-400">
            {point.hasRecord
              ? (isMr ? 'सेव केलेली नोंद' : 'Logged')
              : (isMr ? 'नोंद नाही' : 'No entry')}
          </span>
        </div>

        <div className="space-y-1 font-mono tabular-nums">
          <div className="flex items-center justify-between gap-4">
            <span className="text-teal-300 font-sans">
              {isMr ? 'प्रत्यक्ष एकूण रोख:' : 'Actual Total Cash:'}
            </span>
            <span className="font-bold">₹{point.actualCash.toLocaleString('en-IN')}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-violet-300 font-sans">
              {isMr ? 'जादा अनामत (Reserve):' : 'Extra Deposit Reserve:'}
            </span>
            <span className="font-bold">₹{point.reserveAnamat.toLocaleString('en-IN')}</span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-800">
            <span className="text-sky-300 font-sans">
              {isMr ? 'निव्वळ स्वतःची रोख:' : 'Net Own Cash:'}
            </span>
            <span className="font-bold">₹{point.netOwnCash.toLocaleString('en-IN')}</span>
          </div>
          {point.hasRecord && (
            <div className="flex items-center justify-between gap-4 text-[11px] text-slate-400 pt-0.5">
              <span className="font-sans">{isMr ? 'अनामत प्रमाण:' : 'Reserve Share:'}</span>
              <span>{point.reserveRatioPct}%</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label={isMr ? 'जादा अनामत विरुद्ध प्रत्यक्ष रोख कल आलेख' : 'Reserve vs. Actual Cash Trend'}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div className="space-y-0.5">
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            {isMr
              ? 'राखीव (जादा अनामत) विरुद्ध प्रत्यक्ष रोख कल — मागील ३० दिवस'
              : 'Reserve (Extra Deposit) vs. Actual Cash — 30-Day Trend'}
          </h3>
          <p className="text-xs text-slate-500">
            {isMr
              ? `रोख रक्कम मेनूमधील दैनंदिन नोंदी · सेव दिवस: ${stats.recordedCount}/30 · एकक: INR (₹)`
              : `Synced with BY CASH daily sheets · Logged days: ${stats.recordedCount}/30 · Unit: INR (₹)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Window Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setRangeMode('30d')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 cursor-pointer ${
                rangeMode === '30d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? '३० दिवस' : '30 Days'}
            </button>
            <button
              type="button"
              onClick={() => setRangeMode('14d')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 cursor-pointer ${
                rangeMode === '14d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? '१४ दिवस' : '14 Days'}
            </button>
            <button
              type="button"
              onClick={() => setRangeMode('recorded')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 cursor-pointer ${
                rangeMode === 'recorded' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? `नोंदलेले (${stats.recordedCount})` : `Saved (${stats.recordedCount})`}
            </button>
          </div>

          {/* Chart Type Toggle */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setChartType('trend')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md flex items-center gap-1 transition whitespace-nowrap shrink-0 cursor-pointer ${
                chartType === 'trend' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title={isMr ? 'क्षेत्र व रेषा आलेख' : 'Area & Line Trend'}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{isMr ? 'कल रेषा' : 'Trend'}</span>
            </button>
            <button
              type="button"
              onClick={() => setChartType('bar')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md flex items-center gap-1 transition whitespace-nowrap shrink-0 cursor-pointer ${
                chartType === 'bar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title={isMr ? 'स्तंभ तुलना आलेख' : 'Bar Comparison'}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isMr ? 'स्तंभ' : 'Bars'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(prev => !prev)}
            className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition"
          >
            <span>{isExpanded ? (isMr ? 'लपवा' : 'Hide') : (isMr ? 'आलेख पहा' : 'Show')}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div>
          {/* 4-Column Financial Summary Strip (tabular numerals, clean hairline dividers) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50">
            <div className="px-4 py-3 space-y-0.5">
              <div className="text-xs text-slate-500 font-medium">
                {isMr ? 'अलीकडील प्रत्यक्ष रोख' : 'Latest Actual Cash'}
              </div>
              <div className="text-lg font-mono tabular-nums font-bold text-teal-800">
                ₹{stats.latestActual.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {stats.latestDate}
              </div>
            </div>

            <div className="px-4 py-3 space-y-0.5">
              <div className="text-xs text-slate-500 font-medium">
                {isMr ? 'सध्याची जादा अनामत (Reserve)' : 'Latest Extra Reserve'}
              </div>
              <div className="text-lg font-mono tabular-nums font-bold text-violet-800">
                ₹{stats.latestReserve.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {isMr ? `प्रत्यक्ष रोखीच्या ${stats.latestRatio}%` : `${stats.latestRatio}% of actual cash`}
              </div>
            </div>

            <div className="px-4 py-3 space-y-0.5">
              <div className="text-xs text-slate-500 font-medium">
                {isMr ? 'निव्वळ स्वतःची रोख' : 'Net Own Cash'}
              </div>
              <div className="text-lg font-mono tabular-nums font-bold text-blue-800">
                ₹{stats.latestNetOwn.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500">
                {isMr ? 'प्रत्यक्ष रोख − जादा अनामत' : 'Actual Cash − Reserve'}
              </div>
            </div>

            <div className="px-4 py-3 space-y-0.5">
              <div className="text-xs text-slate-500 font-medium">
                {isMr ? '३० दिवसांतील सर्वाधिक अनामत' : '30-Day Reserve Peak'}
              </div>
              <div className="text-lg font-mono tabular-nums font-bold text-slate-900">
                ₹{stats.peakReserve.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {isMr ? `सरासरी: ₹${stats.avgReserve.toLocaleString('en-IN')}` : `Avg: ₹${stats.avgReserve.toLocaleString('en-IN')}`}
              </div>
            </div>
          </div>

          {/* Chart Viewport */}
          <div className="p-4 sm:p-5">
            {chartSeries.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center space-y-3 bg-slate-50 rounded-xl border border-dashed border-slate-300 p-6">
                <Wallet className="w-8 h-8 text-slate-400" />
                <div className="space-y-1 max-w-md">
                  <div className="text-sm font-bold text-slate-800">
                    {isMr ? 'अद्याप एकही दैनंदिन रोख नोंद सेव केलेली नाही' : 'No Daily Cash Entries Logged Yet'}
                  </div>
                  <p className="text-xs text-slate-500">
                    {isMr
                      ? 'रोख रक्कम मेनूमध्ये जाऊन नोटा मोजणी, इतर खाती आणि जादा अनामत रक्कम सेव केल्यावर येथे मागील ३० दिवसांचा कल दिसेल.'
                      : 'Save daily cash counts and extra deposits in the BY CASH menu to track your 30-day reserve vs. actual cash trend.'}
                  </p>
                </div>
                {onOpenCashMenu && (
                  <button
                    type="button"
                    onClick={onOpenCashMenu}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg cursor-pointer transition"
                  >
                    {isMr ? 'रोख रक्कम मेनू उघडा' : 'Open BY CASH Menu'}
                  </button>
                )}
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'trend' ? (
                    <ComposedChart
                      data={chartSeries}
                      margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="actualCashFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0f766e" stopOpacity={0.18} />
                          <stop offset="95%" stopColor="#0f766e" stopOpacity={0.01} />
                        </linearGradient>
                        <linearGradient id="reserveAnamatFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="shortLabel"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                        minTickGap={16}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val: number) =>
                          val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`
                        }
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend
                        wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="actualCash"
                        name={isMr ? 'प्रत्यक्ष एकूण रोख (Actual Cash)' : 'Actual Total Cash'}
                        stroke="#0f766e"
                        strokeWidth={2.5}
                        fill="url(#actualCashFill)"
                        dot={(props: any) =>
                          props.payload?.hasRecord ? (
                            <circle
                              key={`dot-act-${props.index}`}
                              cx={props.cx}
                              cy={props.cy}
                              r={4}
                              fill="#0f766e"
                              stroke="#ffffff"
                              strokeWidth={1.5}
                            />
                          ) : (
                            <g key={`dot-act-empty-${props.index}`} />
                          )
                        }
                        activeDot={{ r: 6 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="reserveAnamat"
                        name={isMr ? 'जादा अनामत राखीव (Reserve)' : 'Extra Deposit Reserve'}
                        stroke="#7c3aed"
                        strokeWidth={2.5}
                        fill="url(#reserveAnamatFill)"
                        dot={(props: any) =>
                          props.payload?.hasRecord ? (
                            <circle
                              key={`dot-res-${props.index}`}
                              cx={props.cx}
                              cy={props.cy}
                              r={4}
                              fill="#7c3aed"
                              stroke="#ffffff"
                              strokeWidth={1.5}
                            />
                          ) : (
                            <g key={`dot-res-empty-${props.index}`} />
                          )
                        }
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="netOwnCash"
                        name={isMr ? 'निव्वळ स्वतःची रोख (Net Own)' : 'Net Own Cash'}
                        stroke="#2563eb"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        dot={false}
                        activeDot={{ r: 5 }}
                      />
                    </ComposedChart>
                  ) : (
                    <BarChart
                      data={chartSeries}
                      margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="shortLabel"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                        minTickGap={16}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val: number) =>
                          val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`
                        }
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                      <Bar
                        dataKey="actualCash"
                        name={isMr ? 'प्रत्यक्ष एकूण रोख (Actual Cash)' : 'Actual Total Cash'}
                        fill="#0f766e"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={24}
                      />
                      <Bar
                        dataKey="reserveAnamat"
                        name={isMr ? 'जादा अनामत राखीव (Reserve)' : 'Extra Deposit Reserve'}
                        fill="#7c3aed"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={24}
                      />
                      <Bar
                        dataKey="netOwnCash"
                        name={isMr ? 'निव्वळ स्वतःची रोख (Net Own)' : 'Net Own Cash'}
                        fill="#2563eb"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={24}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
