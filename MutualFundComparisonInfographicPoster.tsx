import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, ShieldAlert, CheckCircle2, Loader2, GitCompareArrows } from 'lucide-react';
import { MfAdvisorConfig, MfQuotationItem, MfResearchScheme } from '../types/mutualFund';
import { formatInr } from '../utils/mutualFundUtils';

interface CompareFundModeStats {
  totalInvested: number;
  finalValue: number;
  unitsAllotted: number;
  cagrPct?: number;
  absGainPct?: number;
  timelineValues: number[];
  timelineInvested?: number[];
}

interface CompareFundEntry {
  id: string;
  officialName: string;
  fundHouse: string;
  category: string;
  isLiveSource: boolean;
  startingNav: number;
  latestNav: number;
  maxDrawdownPct: number;
  drawdownPeriod: string;
  recoveryMonths: number | null;
  sip: CompareFundModeStats;
  lumpsum: CompareFundModeStats;
}

interface CompareJourneyPayload {
  startDate: string;
  latestDate: string;
  yearsSpan: number;
  sipAmount: number;
  lumpsumAmount: number;
  timelineLabels: string[];
  funds: CompareFundEntry[];
}

interface MutualFundComparisonPostersProps {
  items: MfQuotationItem[];
  allSchemes: MfResearchScheme[];
  advisorConfig: MfAdvisorConfig;
  quoteNumber: string;
  clientName?: string;
  defaultSipAmount: number;
  defaultLumpsumAmount: number;
  onChangeLumpsumAmount?: (amt: number) => void;
  lang: 'mr' | 'en';
}

const FUND_COLORS = [
  { stroke: '#0284c7', bg: '#f0f9ff', border: '#7dd3fc', text: '#0369a1' }, // Blue
  { stroke: '#059669', bg: '#ecfdf5', border: '#6ee7b7', text: '#047857' }, // Emerald
  { stroke: '#d97706', bg: '#fffbeb', border: '#fcd34d', text: '#b45309' }, // Amber
  { stroke: '#7c3aed', bg: '#f5f3ff', border: '#c4b5fd', text: '#6d28d9' }, // Purple
  { stroke: '#e11d48', bg: '#fff1f2', border: '#fda4af', text: '#be123c' }  // Rose
];

function formatHeroAmount(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '₹0';
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} CRORE`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)} LAKH`;
  return formatInr(val);
}

function formatShortVal(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '₹0';
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)} K`;
  return `₹${Math.round(val)}`;
}

function buildFallbackComparison(
  items: MfQuotationItem[],
  allSchemes: MfResearchScheme[],
  sipAmount: number,
  lumpsumAmount: number
): CompareJourneyPayload {
  const yearsSpan = 10;
  const steps = 21;
  const now = new Date();
  const curYr = now.getFullYear();
  const startYr = curYr - yearsSpan;
  const labels = Array.from({ length: steps }, (_, i) => {
    const yr = Math.round(startYr + (i / (steps - 1)) * yearsSpan);
    return `JAN ${yr}`;
  });

  const funds: CompareFundEntry[] = items.slice(0, 5).map(it => {
    const meta = allSchemes.find(s => s.schemeName.toLowerCase() === it.schemeName.toLowerCase());
    const rate = Math.max(7, Math.min(26, meta?.cagr5Y || it.expectedReturnPct || 14)) / 100;
    const rM = rate / 12;
    const latestNav = meta?.nav && meta.nav > 0 ? meta.nav : 100;
    const startingNav = Number((latestNav / Math.pow(1 + rate, yearsSpan)).toFixed(2));

    const sipTimelineInvested = labels.map((_, i) => {
      const m = Math.max(1, Math.round((i / (steps - 1)) * yearsSpan * 12));
      return m * sipAmount;
    });
    const sipTimelineValues = labels.map((_, i) => {
      const m = Math.max(1, Math.round((i / (steps - 1)) * yearsSpan * 12));
      return Math.round(sipAmount * ((Math.pow(1 + rM, m) - 1) / rM) * (1 + rM));
    });
    const lumpTimelineValues = labels.map((_, i) => {
      const y = (i / (steps - 1)) * yearsSpan;
      return Math.round(lumpsumAmount * Math.pow(1 + rate, y));
    });

    const sipInv = yearsSpan * 12 * sipAmount;
    const sipFinal = sipTimelineValues[sipTimelineValues.length - 1];
    const lumpFinal = lumpTimelineValues[lumpTimelineValues.length - 1];

    return {
      id: it.id,
      officialName: it.schemeName,
      fundHouse: it.amcName,
      category: meta?.subCategory || it.assetClass.toUpperCase(),
      isLiveSource: false,
      startingNav,
      latestNav,
      maxDrawdownPct: it.assetClass === 'debt' ? -4.5 : -22.5,
      drawdownPeriod: `${startYr + 4}`,
      recoveryMonths: 8,
      sip: {
        totalInvested: sipInv,
        finalValue: sipFinal,
        unitsAllotted: Number((sipFinal / latestNav).toFixed(2)),
        absGainPct: sipInv > 0 ? Number((((sipFinal - sipInv) / sipInv) * 100).toFixed(1)) : 0,
        timelineValues: sipTimelineValues,
        timelineInvested: sipTimelineInvested
      },
      lumpsum: {
        totalInvested: lumpsumAmount,
        finalValue: lumpFinal,
        unitsAllotted: Number((lumpsumAmount / startingNav).toFixed(2)),
        cagrPct: Number((rate * 100).toFixed(1)),
        timelineValues: lumpTimelineValues
      }
    };
  });

  return {
    startDate: `JAN ${startYr}`,
    latestDate: now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase(),
    yearsSpan,
    sipAmount,
    lumpsumAmount,
    timelineLabels: labels,
    funds
  };
}

interface SingleModeComparisonPosterProps {
  mode: 'sip' | 'lumpsum';
  data: CompareJourneyPayload;
  isLiveData: boolean;
  loading: boolean;
  advisorConfig: MfAdvisorConfig;
  quoteNumber: string;
  clientName?: string;
  lang: 'mr' | 'en';
}

const SingleModeComparisonPoster: React.FC<SingleModeComparisonPosterProps> = ({
  mode,
  data,
  isLiveData,
  loading,
  advisorConfig,
  quoteNumber,
  clientName,
  lang
}) => {
  const isMr = lang === 'mr';
  const isSip = mode === 'sip';
  const funds = data.funds;

  // Sort by finalValue descending to identify top performer & spread
  const ranked = useMemo(() => {
    return [...funds]
      .map((f, idx) => ({
        fund: f,
        colorIdx: idx,
        stats: isSip ? f.sip : f.lumpsum
      }))
      .sort((a, b) => b.stats.finalValue - a.stats.finalValue);
  }, [funds, isSip]);

  const leader = ranked[0];
  const runnerUp = ranked[ranked.length - 1];
  const commonInvested = leader?.stats.totalInvested || (isSip ? data.sipAmount * 120 : data.lumpsumAmount);
  const diffOverLowest =
    leader && runnerUp ? Math.max(0, leader.stats.finalValue - runnerUp.stats.finalValue) : 0;

  // SVG Geometry
  const svgW = 760;
  const svgH = 265;
  const padL = 56;
  const padR = 88;
  const padT = 26;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const numPts = data.timelineLabels.length;
  const allVals = funds.flatMap(f => (isSip ? f.sip.timelineValues : f.lumpsum.timelineValues));
  const maxVal = Math.max(...allVals, commonInvested, 1) * 1.1;

  const getX = (i: number) => padL + (numPts > 1 ? (i / (numPts - 1)) * plotW : plotW / 2);
  const getY = (v: number) => padT + plotH - (v / maxVal) * plotH;

  const yTicks = [0.25, 0.5, 0.75, 1].map(r => ({
    val: maxVal * r,
    y: padT + plotH - r * plotH
  }));

  // Compute Invested baseline path
  const investedLinePath = useMemo(() => {
    if (!funds[0]) return '';
    const invArr = isSip
      ? funds[0].sip.timelineInvested || Array.from({ length: numPts }, () => commonInvested)
      : Array.from({ length: numPts }, () => commonInvested);
    return invArr
      .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(v).toFixed(1)}`)
      .join(' ');
  }, [funds, isSip, numPts, commonInvested, maxVal]);

  // Compute non-overlapping end-pill Y positions on the right margin
  const endPills = useMemo(() => {
    const raw = funds.map((f, idx) => {
      const vals = isSip ? f.sip.timelineValues : f.lumpsum.timelineValues;
      const finalV = vals[vals.length - 1] || 0;
      return {
        id: f.id,
        idx,
        finalV,
        rawY: getY(finalV),
        adjY: getY(finalV),
        color: FUND_COLORS[idx % FUND_COLORS.length]
      };
    });
    const sorted = [...raw].sort((a, b) => a.rawY - b.rawY);
    const minGap = 18;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].adjY - sorted[i - 1].adjY < minGap) {
        sorted[i].adjY = sorted[i - 1].adjY + minGap;
      }
    }
    return sorted;
  }, [funds, isSip, maxVal]);

  // Pick 5 evenly spaced X labels
  const xLabelIndices = useMemo(() => {
    if (numPts <= 5) return Array.from({ length: numPts }, (_, i) => i);
    return [0, Math.floor((numPts - 1) * 0.25), Math.floor((numPts - 1) * 0.5), Math.floor((numPts - 1) * 0.75), numPts - 1];
  }, [numPts]);

  return (
    <div className="bg-white border-2 border-[#062147] rounded-2xl overflow-hidden shadow-md text-slate-900">
      {/* 1. TOP DARK NAVY HERO BANNER */}
      <div className="bg-gradient-to-r from-[#041530] via-[#092b5e] to-[#041530] text-white px-4 sm:px-6 pt-3.5 pb-0 text-center">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-sky-200/90 font-semibold mb-1.5">
          <span>
            {advisorConfig.branchName} · {quoteNumber}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 font-extrabold text-[10px]">
            {isSip
              ? isMr
                ? `तुलना पोस्टर १ · मासिक SIP (${formatInr(data.sipAmount)}/महिना)`
                : `COMPARE 1 · MONTHLY SIP (${formatInr(data.sipAmount)}/mo)`
              : isMr
                ? `तुलना पोस्टर २ · एकत्रित LUMPSUM (${formatInr(data.lumpsumAmount)})`
                : `COMPARE 2 · ONE-TIME LUMPSUM (${formatInr(data.lumpsumAmount)})`}
          </span>
          <span className="inline-flex items-center gap-1">
            {loading && <Loader2 className="w-3 h-3 animate-spin text-amber-300" />}
            <span className={isLiveData ? 'text-emerald-300' : 'text-amber-200'}>
              {isLiveData
                ? isMr
                  ? '● AMFI लाईव्ह तुलनात्मक डेटा'
                  : '● AMFI Live Comparison Data'
                : isMr
                  ? '● अंदाजित तुलनात्मक प्रवास'
                  : '● Estimated Comparison'}
            </span>
          </span>
        </div>

        <div className="text-xl sm:text-3xl font-black tracking-tight leading-tight">
          <span className="text-white">{formatHeroAmount(commonInvested)}</span>
          <span className="mx-2 text-amber-400">→</span>
          <span className="text-amber-300">
            {leader ? formatHeroAmount(leader.stats.finalValue) : '-'}
          </span>
        </div>

        <div className="text-[11px] sm:text-xs font-bold text-sky-100 mt-0.5">
          {isMr
            ? `लागलेला समान कालावधी: ${data.yearsSpan} वर्षे (${data.startDate} – ${data.latestDate}) · ${funds.length} फंडांची तुलना${
                isSip ? ` (मासिक ${formatInr(data.sipAmount)} SIP)` : ''
              }`
            : `Common Period: ${data.yearsSpan} Years (${data.startDate} – ${data.latestDate}) · ${funds.length} Funds Compared`}
        </div>

        <div className="mt-2.5 -mx-4 sm:-mx-6 bg-emerald-700 text-white py-1 px-3 text-[10px] sm:text-xs font-extrabold tracking-wide uppercase">
          {isSip
            ? isMr
              ? `${funds.length} फंडांची मासिक SIP तुलना — समान कालावधीतील निधी, परतावा व जोखीम`
              : `${funds.length}-FUND SIP COMPARISON — WEALTH CREATED, RETURNS & DRAWDOWNS`
            : isMr
              ? `${funds.length} फंडांची एकत्रित (LUMPSUM) तुलना — ${formatInr(data.lumpsumAmount)} गुंतवणुकीचा प्रवास`
              : `${funds.length}-FUND LUMPSUM COMPARISON — ${formatInr(data.lumpsumAmount)} WEALTH JOURNEY`}
        </div>
      </div>

      {/* 2. COLOR-CODED FUND CARDS STRIP */}
      <div className="p-3.5 bg-slate-50 border-b border-slate-200 space-y-2.5">
        {clientName && (
          <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
            <GitCompareArrows className="w-3.5 h-3.5 text-[#002a54]" />
            <span>
              {isMr ? 'ग्राहक:' : 'Prepared For:'} <b className="text-[#002a54]">{clientName}</b>
            </span>
          </div>
        )}
        <div
          className={`grid gap-2.5 ${
            funds.length === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : funds.length === 3
                ? 'grid-cols-1 sm:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {funds.map((f, idx) => {
            const c = FUND_COLORS[idx % FUND_COLORS.length];
            const st = isSip ? f.sip : f.lumpsum;
            const isLeader = leader?.fund.id === f.id;
            return (
              <div
                key={f.id}
                className="bg-white rounded-xl p-2.5 border-2 shadow-xs space-y-1.5"
                style={{ borderColor: isLeader ? '#059669' : c.border }}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex items-start gap-1.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 mt-0.5"
                      style={{ backgroundColor: c.stroke }}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-black text-[#002a54] leading-tight line-clamp-2">
                        {f.officialName}
                      </div>
                      <div className="text-[9px] text-slate-500 truncate mt-0.5">
                        {f.fundHouse || (isMr ? 'म्युच्युअल फंड' : 'Mutual Fund')}
                      </div>
                    </div>
                  </div>
                  {isLeader && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-extrabold shrink-0">
                      {isMr ? '★ सर्वोत्तम' : '★ Top'}
                    </span>
                  )}
                </div>

                <div className="bg-slate-50 rounded-lg px-2 py-1.5 flex items-center justify-between gap-2 text-[10px]">
                  <div>
                    <div className="text-slate-500 font-semibold">{isMr ? 'गुंतवणूक' : 'Invested'}</div>
                    <div className="font-mono font-bold text-slate-800">{formatShortVal(st.totalInvested)}</div>
                  </div>
                  <div className="text-slate-400 font-bold">→</div>
                  <div className="text-right">
                    <div className="text-slate-500 font-semibold">{isMr ? 'तयार रक्कम' : 'Created'}</div>
                    <div className="font-mono font-black text-emerald-700 text-xs sm:text-sm">
                      {formatShortVal(st.finalValue)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1 text-center text-[9px] pt-0.5">
                  <div className="bg-slate-50 rounded py-1 px-1">
                    <div className="text-slate-400">{isMr ? 'सुरुवात NAV' : 'Start NAV'}</div>
                    <div className="font-mono font-bold text-slate-700">
                      {f.startingNav > 0 ? `₹${f.startingNav}` : '-'}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded py-1 px-1">
                    <div className="text-slate-400">{isMr ? 'ताजे NAV' : 'Latest NAV'}</div>
                    <div className="font-mono font-bold text-[#002a54]">
                      {f.latestNav > 0 ? `₹${f.latestNav}` : '-'}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded py-1 px-1">
                    <div className="text-slate-400">{isSip ? (isMr ? 'नफा %' : 'Abs Gain') : 'CAGR'}</div>
                    <div className="font-mono font-extrabold text-emerald-700">
                      +{isSip ? st.absGainPct : st.cagrPct}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. MULTI-FUND SVG LINE COMPARISON CHART */}
      <div className="p-3.5 sm:p-4 bg-white space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-slate-500 inline-block" />
              {isMr ? 'एकूण गुंतवलेली रक्कम' : 'Total Invested'}
            </span>
            {funds.map((f, idx) => {
              const c = FUND_COLORS[idx % FUND_COLORS.length];
              return (
                <span key={f.id} className="inline-flex items-center gap-1 max-w-[180px] truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.stroke }} />
                  <span className="truncate">{f.officialName.split('-')[0].trim()}</span>
                </span>
              );
            })}
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#062044] text-amber-300 text-[10px] font-extrabold uppercase">
            {isMr ? `${data.yearsSpan} वर्षे तुलनात्मक आलेख` : `${data.yearsSpan}Y COMPARISON CHART`}
          </span>
        </div>

        <div className="w-full overflow-x-auto border border-slate-200 rounded-xl bg-gradient-to-b from-slate-50/70 to-white p-1.5">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto min-w-[540px]"
            role="img"
            aria-label="Multi-Fund Comparison Chart"
          >
            {/* Gridlines & Y Labels */}
            {yTicks.map((tk, i) => (
              <g key={i}>
                <line
                  x1={padL}
                  y1={tk.y}
                  x2={svgW - padR}
                  y2={tk.y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text x={padL - 6} y={tk.y + 3} textAnchor="end" fontSize="9" fontWeight="700" fill="#64748b">
                  {formatShortVal(tk.val)}
                </text>
              </g>
            ))}

            {/* Baseline */}
            <line
              x1={padL}
              y1={padT + plotH}
              x2={svgW - padR}
              y2={padT + plotH}
              stroke="#cbd5e1"
              strokeWidth="1.2"
            />

            {/* X Axis Dates */}
            {xLabelIndices.map(xi => (
              <text
                key={xi}
                x={getX(xi)}
                y={padT + plotH + 15}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="700"
                fill="#475569"
              >
                {data.timelineLabels[xi]}
              </text>
            ))}

            {/* Invested Dashed Line */}
            {investedLinePath && (
              <path
                d={investedLinePath}
                fill="none"
                stroke="#64748b"
                strokeWidth="1.8"
                strokeDasharray="5 4"
              />
            )}

            {/* Colored Growth Line for Each Fund */}
            {funds.map((f, idx) => {
              const c = FUND_COLORS[idx % FUND_COLORS.length];
              const vals = isSip ? f.sip.timelineValues : f.lumpsum.timelineValues;
              const d = vals
                .map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
                .join(' ');
              const lastX = getX(vals.length - 1);
              const lastY = getY(vals[vals.length - 1] || 0);
              return (
                <g key={f.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={c.stroke}
                    strokeWidth="2.6"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <circle cx={lastX} cy={lastY} r={4.5} fill={c.stroke} stroke="#ffffff" strokeWidth="1.8" />
                </g>
              );
            })}

            {/* Right Margin End Value Pills */}
            {endPills.map(ep => {
              const label = formatShortVal(ep.finalV);
              const px = svgW - padR + 8;
              return (
                <g key={`pill-${ep.id}`}>
                  <rect
                    x={px}
                    y={ep.adjY - 8}
                    width={72}
                    height={16}
                    rx={4}
                    fill={ep.color.bg}
                    stroke={ep.color.stroke}
                    strokeWidth="1.1"
                  />
                  <text
                    x={px + 36}
                    y={ep.adjY + 3}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="900"
                    fill={ep.color.text}
                  >
                    {label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 4. WINNER TROPHY & EXTRA WEALTH CALLOUT */}
      {leader && (
        <div className="mx-3.5 sm:mx-4 mb-3 bg-[#fef9e7] border border-amber-300 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/25 border border-amber-400 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-black text-[#002a54]">
                <span>{formatHeroAmount(commonInvested)}</span>
                <span className="mx-1.5 text-slate-500">→</span>
                <span className="text-emerald-700 font-black">~{formatHeroAmount(leader.stats.finalValue)}</span>
                <span className="ml-2 text-xs font-bold text-slate-600">
                  ({leader.fund.officialName.split('-')[0].trim()})
                </span>
              </div>
              <div className="text-[11px] font-semibold text-slate-700 mt-0.5">
                {isMr
                  ? `समान ${data.yearsSpan} वर्षांच्या कालावधीत सर्वोत्तम फंडाने इतर फंडांच्या तुलनेत +${formatShortVal(diffOverLowest)} अधिक संपत्ती निर्माण केली.`
                  : `Over the same ${data.yearsSpan}-year horizon, the top fund created +${formatShortVal(diffOverLowest)} more wealth.`}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. BOTTOM RED (MAX DRAWDOWN) & GREEN (RETURN & RECOVERY) COMPARISON PANELS */}
      <div className="px-3.5 sm:px-4 pb-3.5 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="border border-rose-300 rounded-xl overflow-hidden bg-rose-50/40">
          <div className="bg-rose-700 text-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-200" />
            <span>{isMr ? 'कमाल बाजार घसरण तुलना (MAX DRAWDOWN)' : 'MAX DRAWDOWN COMPARISON'}</span>
          </div>
          <div className="p-2.5 space-y-1.5">
            {funds.map((f, idx) => {
              const c = FUND_COLORS[idx % FUND_COLORS.length];
              return (
                <div
                  key={`dd-${f.id}`}
                  className="bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.stroke }} />
                    <span className="font-bold text-slate-800 truncate">{f.officialName.split('-')[0].trim()}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono font-black text-rose-700 text-xs">{f.maxDrawdownPct.toFixed(1)}%</span>
                    <span className="text-[9px] text-slate-500 ml-1.5">({f.drawdownPeriod})</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border border-emerald-300 rounded-xl overflow-hidden bg-emerald-50/40">
          <div className="bg-emerald-700 text-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-200" />
            <span>{isMr ? 'परतावा व रिकव्हरी तुलना (RETURN & RECOVERY)' : 'RETURN & RECOVERY COMPARISON'}</span>
          </div>
          <div className="p-2.5 space-y-1.5">
            {ranked.map(({ fund: f, colorIdx, stats }) => {
              const c = FUND_COLORS[colorIdx % FUND_COLORS.length];
              return (
                <div
                  key={`rec-${f.id}`}
                  className="bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.stroke }} />
                    <span className="font-bold text-slate-800 truncate">{f.officialName.split('-')[0].trim()}</span>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <span className="font-black text-emerald-700 text-xs">{formatShortVal(stats.finalValue)}</span>
                    <span className="text-[9px] text-slate-500 ml-1.5">
                      ({isSip ? `+${stats.absGainPct}%` : `${stats.cagrPct}% CAGR`}
                      {f.recoveryMonths ? ` · ~${f.recoveryMonths}m rec` : ''})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 6. FOOTER */}
      <div className="bg-slate-100 border-t border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600">
        <span className="font-bold text-[#002a54]">
          {isMr ? 'सल्लागार:' : 'Advisor:'} {advisorConfig.advisorName} · {advisorConfig.arnCode} · EUIN: {advisorConfig.euinCode}
        </span>
        <span>
          {isMr
            ? 'म्युच्युअल फंड गुंतवणूक बाजार जोखमीच्या अधीन आहे. सर्व योजना कागदपत्रे काळजीपूर्वक वाचा.'
            : 'Mutual fund investments are subject to market risks. Read all scheme related documents carefully.'}
        </span>
      </div>
    </div>
  );
};

export const MutualFundComparisonPosters: React.FC<MutualFundComparisonPostersProps> = ({
  items,
  allSchemes,
  advisorConfig,
  quoteNumber,
  clientName,
  defaultSipAmount,
  defaultLumpsumAmount,
  onChangeLumpsumAmount,
  lang
}) => {
  const isMr = lang === 'mr';
  const [sipCompareAmount, setSipCompareAmount] = useState<number>(Math.max(500, defaultSipAmount || 5000));
  const [liveData, setLiveData] = useState<CompareJourneyPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (defaultSipAmount >= 500) {
      setSipCompareAmount(defaultSipAmount);
    }
  }, [defaultSipAmount]);

  const schemesKey = items.map(i => `${i.schemeName}|${i.etfSymbol || ''}`).join(';;');

  useEffect(() => {
    if (items.length < 2) return;
    let cancelled = false;
    const fetchCompare = async () => {
      setLoading(true);
      try {
        const resp = await fetch('/api/mf/compare-journey', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schemes: items.slice(0, 5).map(it => ({
              id: it.id,
              schemeName: it.schemeName,
              etfSymbol: it.etfSymbol,
              expectedReturnPct: it.expectedReturnPct
            })),
            sipAmount: sipCompareAmount,
            lumpsumAmount: defaultLumpsumAmount
          })
        });
        if (!resp.ok) {
          if (!cancelled) setLiveData(null);
          return;
        }
        const json = (await resp.json()) as { found?: boolean; comparison?: CompareJourneyPayload };
        if (!cancelled && json.found && json.comparison) {
          setLiveData(json.comparison);
        } else if (!cancelled) {
          setLiveData(null);
        }
      } catch {
        if (!cancelled) setLiveData(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void fetchCompare();
    return () => {
      cancelled = true;
    };
  }, [schemesKey, sipCompareAmount, defaultLumpsumAmount]);

  const comparison = useMemo(
    () => liveData || buildFallbackComparison(items, allSchemes, sipCompareAmount, defaultLumpsumAmount),
    [liveData, items, allSchemes, sipCompareAmount, defaultLumpsumAmount]
  );

  const isLive = Boolean(liveData && liveData.funds.some(f => f.isLiveSource));

  return (
    <div className="space-y-5">
      {/* Poster 1: Multi-Fund SIP Comparison */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#002a54]">
            {isMr
              ? `१) सर्व फंडांची मासिक SIP तुलना व्हिज्युअल जर्नी (${formatInr(sipCompareAmount)}/महिना)`
              : `1) Multi-Fund Monthly SIP Comparison (${formatInr(sipCompareAmount)}/mo)`}
          </span>
          <div className="flex items-center gap-1 no-print">
            <span className="text-[10px] font-bold text-slate-500">
              {isMr ? 'तुलना SIP:' : 'Compare SIP:'}
            </span>
            {[3000, 5000, 10000, 25000].map(amt => (
              <button
                key={amt}
                type="button"
                onClick={() => setSipCompareAmount(amt)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                  sipCompareAmount === amt
                    ? 'bg-[#002a54] text-amber-300 border-[#002a54]'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {formatInr(amt)}
              </button>
            ))}
          </div>
        </div>
        <SingleModeComparisonPoster
          mode="sip"
          data={comparison}
          isLiveData={isLive}
          loading={loading}
          advisorConfig={advisorConfig}
          quoteNumber={quoteNumber}
          clientName={clientName}
          lang={lang}
        />
      </div>

      {/* Poster 2: Multi-Fund Lumpsum Comparison (Default ₹1,00,000) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#002a54]">
            {isMr
              ? `२) सर्व फंडांची एकत्रित (Lumpsum) तुलना व्हिज्युअल जर्नी (${formatInr(defaultLumpsumAmount)})`
              : `2) Multi-Fund One-Time Lumpsum Comparison (${formatInr(defaultLumpsumAmount)})`}
          </span>
          {onChangeLumpsumAmount && (
            <div className="flex items-center gap-1 no-print">
              <span className="text-[10px] font-bold text-slate-500">
                {isMr ? 'Lumpsum रक्कम:' : 'Lumpsum:'}
              </span>
              {[100000, 500000, 1000000].map(amt => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => onChangeLumpsumAmount(amt)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                    defaultLumpsumAmount === amt
                      ? 'bg-[#002a54] text-amber-300 border-[#002a54]'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {formatInr(amt)}
                </button>
              ))}
            </div>
          )}
        </div>
        <SingleModeComparisonPoster
          mode="lumpsum"
          data={comparison}
          isLiveData={isLive}
          loading={loading}
          advisorConfig={advisorConfig}
          quoteNumber={quoteNumber}
          clientName={clientName}
          lang={lang}
        />
      </div>
    </div>
  );
};
