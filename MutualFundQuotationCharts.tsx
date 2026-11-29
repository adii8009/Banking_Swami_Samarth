import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { History, TrendingUp } from 'lucide-react';
import { MfQuotationItem } from '../types/mutualFund';
import {
  computeQuotationPast5YSeries,
  computeQuotationFutureHorizons,
  formatInr,
  formatInrLakhs
} from '../utils/mutualFundUtils';

interface MutualFundQuotationChartsProps {
  items: MfQuotationItem[];
  isDraftPreview?: boolean;
  lang: 'mr' | 'en';
}

function formatAxisCompact(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '₹0';
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${Math.round(val / 1000)}K`;
  return `₹${Math.round(val)}`;
}

export const MutualFundQuotationCharts: React.FC<MutualFundQuotationChartsProps> = ({
  items,
  isDraftPreview = false,
  lang
}) => {
  const isMr = lang === 'mr';
  const [selectedScope, setSelectedScope] = useState<string>('ALL');

  // Ensure selectedScope stays valid when items change
  const effectiveScope = useMemo(() => {
    if (selectedScope === 'ALL') return 'ALL';
    return items.some(it => it.id === selectedScope) ? selectedScope : 'ALL';
  }, [selectedScope, items]);

  const scopedItems = useMemo(() => {
    if (items.length === 0) return [];
    if (effectiveScope === 'ALL') return items;
    const found = items.find(it => it.id === effectiveScope);
    return found ? [found] : items;
  }, [items, effectiveScope]);

  const past5Y = useMemo(() => computeQuotationPast5YSeries(scopedItems), [scopedItems]);
  const futureHorizons = useMemo(() => computeQuotationFutureHorizons(scopedItems), [scopedItems]);

  const activeSubjectLabel = useMemo(() => {
    if (scopedItems.length === 0) return '';
    if (scopedItems.length === 1) {
      const it = scopedItems[0];
      return `${it.schemeName}${it.etfSymbol ? ` [${it.etfSymbol}]` : ''} (${
        it.investmentType === 'sip' ? `${formatInr(it.amount)}/m SIP` : `${formatInr(it.amount)} Lumpsum`
      })`;
    }
    return isMr
      ? `एकत्रित ${scopedItems.length} निवडलेले फंड`
      : `Combined Portfolio (${scopedItems.length} Funds)`;
  }, [scopedItems, isMr]);

  if (scopedItems.length === 0) {
    return null;
  }

  const h10 = futureHorizons.find(h => h.years === 10);
  const h15 = futureHorizons.find(h => h.years === 15);
  const h25 = futureHorizons.find(h => h.years === 25);

  return (
    <div className="space-y-3 pt-2 border-t border-slate-200">
      {/* Header + Multi-Fund Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-[#002a54] flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <span>
              {isMr
                ? 'निवडलेल्या फंडाचे परतावा विश्लेषण (५ वर्षे मागील व ५–२५ वर्षे पुढील)'
                : 'Selected Fund Analytics (5Y Past Backtest & 5–25Y Future Projection)'}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {isDraftPreview && (
              <span className="font-bold text-amber-700 mr-1">
                {isMr ? '[निवडलेल्या फंडचा प्रिव्ह्यू]' : '[Selected Scheme Preview]'}
              </span>
            )}
            <span className="font-semibold text-slate-700">{activeSubjectLabel}</span>
          </div>
        </div>

        {items.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 no-print">
            <button
              type="button"
              onClick={() => setSelectedScope('ALL')}
              className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer transition ${
                effectiveScope === 'ALL'
                  ? 'bg-[#002a54] text-white border-[#002a54]'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {isMr ? `सर्व एकत्रित (${items.length})` : `All (${items.length})`}
            </button>
            {items.map((it, idx) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setSelectedScope(it.id)}
                title={it.schemeName}
                className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer transition max-w-[140px] truncate ${
                  effectiveScope === it.id
                    ? 'bg-[#002a54] text-white border-[#002a54]'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {idx + 1}. {it.etfSymbol || it.schemeName.split(' ')[0]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2 Graphs Stack (Generous width inside A4 preview & PDF) */}
      <div className="grid grid-cols-1 gap-3.5">
        {/* GRAPH 1: Started 5 Years Ago -> Return Till Today */}
        <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold text-[#002a54] flex items-center gap-1">
                <History className="w-3.5 h-3.5 text-sky-600" />
                <span>
                  {isMr
                    ? '१) ५ वर्षांपूर्वी सुरुवात केली असती तर आजपर्यंतचा परतावा'
                    : '1) If Started 5 Years Ago (Returns Till Today)'}
                </span>
              </div>
              <div className="text-[10px] text-slate-500">
                {isMr
                  ? `फंडाचा ऐतिहासिक 5Y CAGR: ~${past5Y.effective5YCagr}% p.a.`
                  : `Based on scheme historical 5Y CAGR: ~${past5Y.effective5YCagr}% p.a.`}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-extrabold shrink-0">
              +{past5Y.gainPercent5Y.toFixed(0)}%
            </span>
          </div>

          {/* 3 Mini KPIs */}
          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <div className="bg-white border border-slate-200 rounded-lg px-2 py-1.5">
              <div className="text-slate-500">{isMr ? '५ वर्षे गुंतवणूक' : '5Y Invested'}</div>
              <div className="font-mono font-bold text-slate-800 text-xs">{formatInrLakhs(past5Y.totalInvested5Y)}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg px-2 py-1.5">
              <div className="text-slate-500">{isMr ? 'मिळालेला नफा' : '5Y Gain'}</div>
              <div className="font-mono font-bold text-emerald-700 text-xs">+{formatInrLakhs(past5Y.totalGain5Y)}</div>
            </div>
            <div className="bg-[#002a54] text-white rounded-lg px-2 py-1.5">
              <div className="text-sky-200">{isMr ? 'आजचे मूल्य' : 'Value Today'}</div>
              <div className="font-mono font-extrabold text-amber-300 text-xs">{formatInrLakhs(past5Y.currentValue5Y)}</div>
            </div>
          </div>

          {/* Area Chart */}
          <div className="h-[195px] w-full bg-white rounded-lg border border-slate-200 p-1.5">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={past5Y.points} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mfPastValueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={isMr ? 'labelMr' : 'labelEn'}
                  tick={{ fontSize: 9, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatAxisCompact}
                  tick={{ fontSize: 9, fill: '#475569' }}
                  width={48}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatInr(Number(value) || 0),
                    String(name)
                  ]}
                  contentStyle={{ fontSize: '11px', borderRadius: '8px', borderColor: '#cbd5e1' }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '2px' }} />
                <Area
                  type="monotone"
                  dataKey="invested"
                  name={isMr ? 'गुंतवणूक रक्कम' : 'Invested'}
                  stroke="#0284c7"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  fill="#e0f2fe"
                  fillOpacity={0.35}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="fundValue"
                  name={isMr ? 'फंड मूल्य (परतावा)' : 'Fund Value'}
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#mfPastValueGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Printable 5Y Milestone Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 text-center text-[9px]">
            {past5Y.points.map(pt => (
              <div key={pt.calendarYear} className="bg-white border border-slate-200 rounded px-1 py-1">
                <div className="font-bold text-slate-500">{pt.calendarYear}</div>
                <div className="font-mono font-extrabold text-emerald-700">{formatAxisCompact(pt.fundValue)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* GRAPH 2: Projected Return for Next 5, 10, 15, 20, 25 Years */}
        <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold text-[#002a54] flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {isMr
                    ? '२) आजपासून पुढील ५, १०, १५, २०, २५ वर्षांचा अंदाजे परतावा'
                    : '2) Projected Returns: Next 5, 10, 15, 20 & 25 Years'}
                </span>
              </div>
              <div className="text-[10px] text-slate-500">
                {isMr
                  ? 'कोटेशनमधील अपेक्षित वार्षिक दराने चक्रवाढ वाढ (Compounding)'
                  : 'Compounded wealth projection at quoted expected return rates'}
              </div>
            </div>
          </div>

          {/* 3 Mini KPIs */}
          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <div className="bg-white border border-slate-200 rounded-lg px-2 py-1.5">
              <div className="text-slate-500">{isMr ? '१० वर्षांनंतर' : 'After 10 Yrs'}</div>
              <div className="font-mono font-bold text-slate-800 text-xs">{h10 ? formatInrLakhs(h10.totalValue) : '-'}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg px-2 py-1.5">
              <div className="text-slate-500">{isMr ? '१५ वर्षांनंतर' : 'After 15 Yrs'}</div>
              <div className="font-mono font-bold text-emerald-700 text-xs">{h15 ? formatInrLakhs(h15.totalValue) : '-'}</div>
            </div>
            <div className="bg-[#002a54] text-white rounded-lg px-2 py-1.5">
              <div className="text-sky-200">{isMr ? '२५ वर्षांनंतर' : 'After 25 Yrs'}</div>
              <div className="font-mono font-extrabold text-amber-300 text-xs">{h25 ? formatInrLakhs(h25.totalValue) : '-'}</div>
            </div>
          </div>

          {/* Stacked Bar Chart */}
          <div className="h-[195px] w-full bg-white rounded-lg border border-slate-200 p-1.5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={futureHorizons} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey={isMr ? 'labelMr' : 'labelEn'}
                  tick={{ fontSize: 10, fill: '#334155', fontWeight: 600 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatAxisCompact}
                  tick={{ fontSize: 9, fill: '#475569' }}
                  width={48}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatInr(Number(value) || 0),
                    String(name)
                  ]}
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload as { calendarYear?: number; totalValue?: number } | undefined;
                    if (!row) return String(label);
                    return `${String(label)} (${row.calendarYear}) · ${isMr ? 'एकूण:' : 'Total:'} ${formatInrLakhs(row.totalValue || 0)}`;
                  }}
                  contentStyle={{ fontSize: '11px', borderRadius: '8px', borderColor: '#cbd5e1' }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '2px' }} />
                <Bar
                  dataKey="invested"
                  stackId="corpus"
                  name={isMr ? 'तुमची गुंतवणूक' : 'Invested'}
                  fill="#0284c7"
                  radius={[0, 0, 3, 3]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="estimatedGain"
                  stackId="corpus"
                  name={isMr ? 'अंदाजित नफा (Gain)' : 'Est. Gain'}
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Printable 5-Horizon Strip */}
          <div className="grid grid-cols-5 gap-1 text-center text-[9px]">
            {futureHorizons.map(h => (
              <div key={h.years} className="bg-white border border-slate-200 rounded px-1 py-1">
                <div className="font-bold text-slate-600">{isMr ? h.labelMr : h.labelEn}</div>
                <div className="font-mono font-extrabold text-[#002a54]">{formatInrLakhs(h.totalValue)}</div>
                <div className="font-mono text-[8px] text-slate-400">{h.calendarYear}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
