import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, TrendingUp, Calendar, Layers, ShieldAlert, CheckCircle2, Loader2 } from 'lucide-react';
import { MfAdvisorConfig, MfQuotationItem, MfResearchScheme } from '../types/mutualFund';
import { formatInr } from '../utils/mutualFundUtils';

export interface JourneyChartPoint {
  dateLabel: string;
  shortDate: string;
  value: number;
  nav: number;
  kind: 'start' | 'high' | 'low' | 'recovery' | 'latest' | null;
  dropLabel: string | null;
}

export interface JourneyDrawdownCycle {
  periodLabel: string;
  cycleYear: string;
  dropPct: number;
  peakValue: number;
  troughValue: number;
  peakNav?: number;
  troughNav?: number;
  peakDate: string;
  troughDate: string;
  recoveryDate: string | null;
  recoveryMonths: number | null;
}

export interface SchemeJourneyData {
  officialName: string;
  fundHouse: string;
  category: string;
  mode: 'sip' | 'lumpsum';
  inputAmount: number;
  totalInvested: number;
  finalValue: number;
  startingNav: number;
  unitsAllotted: number;
  startDate: string;
  latestNav: number;
  latestDate: string;
  previousHighNav: number;
  previousHighDate: string;
  yearsSpan: number;
  drawdowns: JourneyDrawdownCycle[];
  chartPoints: JourneyChartPoint[];
  isLiveSource: boolean;
}

interface MutualFundInfographicPosterProps {
  item: MfQuotationItem;
  schemeMeta?: MfResearchScheme;
  advisorConfig: MfAdvisorConfig;
  quoteNumber: string;
  clientName?: string;
  posterBadge?: string;
  lang: 'mr' | 'en';
}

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

function buildIllustrativeJourney(item: MfQuotationItem, schemeMeta?: MfResearchScheme): SchemeJourneyData {
  const rate = Math.max(8, Math.min(26, schemeMeta?.cagr5Y || item.expectedReturnPct || 15)) / 100;
  const years = 10;
  const latestNav = schemeMeta?.nav && schemeMeta.nav > 0 ? schemeMeta.nav : 120;
  const startNav = Number((latestNav / Math.pow(1 + rate, years)).toFixed(4));
  const amount = item.investmentType === 'lumpsum' ? Math.max(10000, item.amount) : Math.max(1000, item.amount);

  const today = new Date();
  const curYear = today.getFullYear();
  const startYear = curYear - years;

  // 10-year illustrative multi-cycle path with 3 realistic drawdowns & recoveries
  const navMultipliers = [
    { offsetY: 0, mult: 1.0, kind: 'start' as const, drop: null },
    { offsetY: 1.4, mult: 1.38, kind: null, drop: null },
    { offsetY: 2.3, mult: 1.82, kind: 'high' as const, drop: null },
    { offsetY: 2.8, mult: 1.54, kind: 'low' as const, drop: '-15.4%' },
    { offsetY: 3.4, mult: 1.88, kind: 'recovery' as const, drop: null },
    { offsetY: 4.5, mult: 2.58, kind: 'high' as const, drop: null },
    { offsetY: 5.1, mult: 1.76, kind: 'low' as const, drop: '-31.8%' },
    { offsetY: 6.0, mult: 2.66, kind: 'recovery' as const, drop: null },
    { offsetY: 7.2, mult: 3.65, kind: 'high' as const, drop: null },
    { offsetY: 7.8, mult: 3.09, kind: 'low' as const, drop: '-15.3%' },
    { offsetY: 8.5, mult: 3.74, kind: 'recovery' as const, drop: null },
    { offsetY: 9.4, mult: Math.pow(1 + rate, years) * 0.94, kind: null, drop: null },
    { offsetY: 10.0, mult: Math.pow(1 + rate, years), kind: 'latest' as const, drop: null }
  ];

  const finalMult = navMultipliers[navMultipliers.length - 1].mult;
  const normalizedPoints: JourneyChartPoint[] = navMultipliers.map(pt => {
    const yr = Math.round(startYear + pt.offsetY);
    const navAtPt = Number((startNav * (pt.mult / finalMult) * Math.pow(1 + rate, years)).toFixed(4));
    let val = 0;
    if (item.investmentType === 'lumpsum') {
      val = Math.round((amount / startNav) * navAtPt);
    } else {
      const monthsSoFar = Math.max(1, Math.round(pt.offsetY * 12));
      const rM = rate / 12;
      const baseFv = amount * ((Math.pow(1 + rM, monthsSoFar) - 1) / rM) * (1 + rM);
      const shock = pt.kind === 'low' ? 0.82 : 1;
      val = Math.round(baseFv * shock);
    }
    return {
      dateLabel: `JAN ${yr}`,
      shortDate: `${yr}`,
      value: Math.max(amount, val),
      nav: navAtPt,
      kind: pt.kind,
      dropLabel: pt.drop
    };
  });

  const totalInvested = item.investmentType === 'lumpsum' ? amount : amount * years * 12;
  const finalValue = normalizedPoints[normalizedPoints.length - 1].value;
  const unitsAllotted =
    item.investmentType === 'lumpsum'
      ? Number((amount / startNav).toFixed(2))
      : Number((finalValue / latestNav).toFixed(2));

  const lows = normalizedPoints.filter(p => p.kind === 'low');
  const highs = normalizedPoints.filter(p => p.kind === 'high');
  const recs = normalizedPoints.filter(p => p.kind === 'recovery');

  const drawdowns: JourneyDrawdownCycle[] = lows.map((l, idx) => {
    const h = highs[idx] || normalizedPoints[0];
    const r = recs[idx] || normalizedPoints[normalizedPoints.length - 1];
    return {
      periodLabel: `${h.shortDate} – ${l.shortDate}`,
      cycleYear: h.shortDate,
      dropPct: parseFloat(l.dropLabel || '-15.0'),
      peakValue: h.value,
      troughValue: l.value,
      peakDate: h.dateLabel,
      troughDate: l.dateLabel,
      recoveryDate: r.dateLabel,
      recoveryMonths: idx === 1 ? 11 : 6.5
    };
  });

  return {
    officialName: item.schemeName,
    fundHouse: item.amcName,
    category: schemeMeta?.subCategory || item.assetClass.toUpperCase(),
    mode: item.investmentType,
    inputAmount: amount,
    totalInvested,
    finalValue,
    startingNav: startNav,
    unitsAllotted,
    startDate: `JAN ${startYear}`,
    latestNav,
    latestDate: today.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase(),
    previousHighNav: Number((latestNav * 0.96).toFixed(4)),
    previousHighDate: `OCT ${curYear - 1}`,
    yearsSpan: years,
    drawdowns,
    chartPoints: normalizedPoints,
    isLiveSource: false
  };
}

export const MutualFundInfographicPoster: React.FC<MutualFundInfographicPosterProps> = ({
  item,
  schemeMeta,
  advisorConfig,
  quoteNumber,
  clientName,
  posterBadge,
  lang
}) => {
  const isMr = lang === 'mr';
  const [liveJourney, setLiveJourney] = useState<SchemeJourneyData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const fetchJourney = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          name: item.schemeName,
          amount: String(Math.max(500, item.amount)),
          mode: item.investmentType
        });
        if (item.etfSymbol) params.set('etfSymbol', item.etfSymbol);
        const resp = await fetch(`/api/mf/scheme-journey?${params.toString()}`);
        if (!resp.ok) {
          if (!cancelled) setLiveJourney(null);
          return;
        }
        const json = (await resp.json()) as { found?: boolean; journey?: Omit<SchemeJourneyData, 'isLiveSource'> };
        if (!cancelled && json.found && json.journey) {
          setLiveJourney({ ...json.journey, isLiveSource: true });
        } else if (!cancelled) {
          setLiveJourney(null);
        }
      } catch {
        if (!cancelled) setLiveJourney(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void fetchJourney();
    return () => {
      cancelled = true;
    };
  }, [item.schemeName, item.etfSymbol, item.amount, item.investmentType]);

  const journey = useMemo(
    () => liveJourney || buildIllustrativeJourney(item, schemeMeta),
    [liveJourney, item, schemeMeta]
  );

  // SVG Chart Geometry
  const svgW = 760;
  const svgH = 260;
  const padL = 56;
  const padR = 68;
  const padT = 36;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const pts = journey.chartPoints;
  const maxVal = Math.max(...pts.map(p => p.value), 1) * 1.12;
  const minVal = 0;

  const coords = pts.map((p, idx) => {
    const x = padL + (pts.length > 1 ? (idx / (pts.length - 1)) * plotW : plotW / 2);
    const y = padT + plotH - ((p.value - minVal) / (maxVal - minVal)) * plotH;
    return { ...p, x, y };
  });

  const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [0.25, 0.5, 0.75, 1].map(ratio => ({
    val: maxVal * ratio,
    y: padT + plotH - ratio * plotH
  }));

  const milestoneCoords = coords.filter(c => c.kind !== null);
  const fallsListText =
    journey.drawdowns.length > 0
      ? journey.drawdowns.map(d => `${Math.abs(d.dropPct).toFixed(1)}%`).join(', ')
      : '15%–25%';

  const categoryBanner = (schemeMeta?.subCategory || journey.category || 'MUTUAL FUND').toUpperCase();
  const isSip = journey.mode === 'sip';
  const svgGradId = isSip ? 'posterAreaGradSip' : 'posterAreaGradLump';
  const badgeText =
    posterBadge ||
    (isSip
      ? isMr
        ? `मासिक SIP प्रवास (${formatInr(journey.inputAmount)}/महिना)`
        : `MONTHLY SIP JOURNEY (${formatInr(journey.inputAmount)}/mo)`
      : isMr
        ? `एकत्रित LUMPSUM प्रवास (${formatInr(journey.inputAmount)})`
        : `ONE-TIME LUMPSUM JOURNEY (${formatInr(journey.inputAmount)})`);

  return (
    <div className="bg-white border-2 border-[#062147] rounded-2xl overflow-hidden shadow-md text-slate-900">
      {/* 1. TOP DARK NAVY HERO BANNER */}
      <div className="bg-gradient-to-r from-[#041530] via-[#092b5e] to-[#041530] text-white px-4 sm:px-6 pt-3.5 pb-0 text-center">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-sky-200/90 font-semibold mb-1.5">
          <span>
            {advisorConfig.branchName} · {quoteNumber}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 font-extrabold text-[10px]">
            {badgeText}
          </span>
          <span className="inline-flex items-center gap-1">
            {loading && <Loader2 className="w-3 h-3 animate-spin text-amber-300" />}
            <span className={journey.isLiveSource ? 'text-emerald-300' : 'text-amber-200'}>
              {journey.isLiveSource
                ? isMr
                  ? '● AMFI लाईव्ह ऐतिहासिक डेटा'
                  : '● AMFI Live Historical Data'
                : isMr
                  ? '● फंडाचा अंदाजित प्रवास'
                  : '● Estimated Growth Journey'}
            </span>
          </span>
        </div>

        <div className="text-xl sm:text-3xl font-black tracking-tight leading-tight">
          <span className="text-white">{formatHeroAmount(journey.totalInvested)}</span>
          <span className="mx-2 text-amber-400">→</span>
          <span className="text-amber-300">{formatHeroAmount(journey.finalValue)}</span>
        </div>

        <div className="text-[11px] sm:text-xs font-bold text-sky-100 mt-0.5">
          {isMr
            ? `लागलेला कालावधी: ${journey.yearsSpan} वर्षे${isSip ? ` (मासिक ${formatInr(journey.inputAmount)} SIP)` : ''}`
            : `Duration: ${journey.yearsSpan} Years${isSip ? ` (${formatInr(journey.inputAmount)}/mo SIP)` : ''}`}
        </div>

        <div className="mt-2.5 -mx-4 sm:-mx-6 bg-emerald-700 text-white py-1 px-3 text-[10px] sm:text-xs font-extrabold tracking-wide uppercase">
          {isMr
            ? `${categoryBanner} गुंतवणुकीतील संयम आणि वेळेची ताकद (${journey.yearsSpan} वर्षांचा प्रवास)`
            : `THE POWER OF PATIENCE & TIME IN ${categoryBanner} INVESTING`}
        </div>
      </div>

      {/* 2. FUND IDENTITY & STARTING DETAILS */}
      <div className="p-3.5 sm:p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
        <div className="md:col-span-6 bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#002a54] text-amber-300 flex items-center justify-center font-black text-sm shrink-0">
            {journey.fundHouse
              .split(' ')
              .slice(0, 2)
              .map(w => w[0])
              .join('')
              .toUpperCase() || 'MF'}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-sky-700 uppercase tracking-wider truncate">
              {journey.fundHouse || item.amcName}
            </div>
            <div className="text-xs sm:text-sm font-black text-[#002a54] leading-snug">
              {journey.officialName}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              {clientName
                ? `${isMr ? 'ग्राहक:' : 'Prepared for:'} ${clientName} · `
                : ''}
              {isSip
                ? isMr
                  ? `मासिक ${formatInr(journey.inputAmount)} SIP (${journey.yearsSpan} वर्षे)`
                  : `${formatInr(journey.inputAmount)}/mo SIP over ${journey.yearsSpan} Yrs`
                : isMr
                  ? `${formatShortVal(journey.totalInvested)} एकत्रित गुंतवणूक (${journey.yearsSpan} वर्षे)`
                  : `${formatShortVal(journey.totalInvested)} invested over ${journey.yearsSpan} Yrs`}
            </div>
          </div>
        </div>

        <div className="md:col-span-6 bg-[#062044] text-white rounded-xl p-3 flex flex-col justify-between">
          <div className="text-[10px] font-extrabold text-amber-300 tracking-wider uppercase text-center border-b border-white/15 pb-1 mb-2">
            {isMr ? 'सुरुवातीचा तपशील (STARTING DETAILS)' : 'STARTING DETAILS'}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-white/10 rounded-lg py-1.5 px-1">
              <div className="text-[9px] text-sky-200 font-bold uppercase">
                {isMr ? 'सुरुवात NAV' : 'STARTING NAV'}
              </div>
              <div className="text-xs sm:text-sm font-black font-mono text-emerald-300 mt-0.5">
                ₹{journey.startingNav.toFixed(2)}
              </div>
            </div>
            <div className="bg-white/10 rounded-lg py-1.5 px-1">
              <div className="text-[9px] text-sky-200 font-bold uppercase flex items-center justify-center gap-0.5">
                <Layers className="w-2.5 h-2.5" />
                <span>{isMr ? 'मिळालेले युनिट्स' : 'UNITS ALLOTTED'}</span>
              </div>
              <div className="text-xs sm:text-sm font-black font-mono text-white mt-0.5">
                ~{journey.unitsAllotted.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="bg-white/10 rounded-lg py-1.5 px-1">
              <div className="text-[9px] text-sky-200 font-bold uppercase flex items-center justify-center gap-0.5">
                <Calendar className="w-2.5 h-2.5" />
                <span>{isMr ? 'सुरुवात तारीख' : 'START DATE'}</span>
              </div>
              <div className="text-[11px] sm:text-xs font-black font-mono text-amber-300 mt-0.5">
                {journey.startDate}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. MILESTONE JOURNEY CHART */}
      <div className="p-3.5 sm:p-4 bg-white space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap items-center gap-3 text-[10px] font-bold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
              {isMr ? 'सुरुवात / रिकव्हरी' : 'Start / Recovered'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" />
              {isMr ? 'उच्चांक (High)' : 'Market High'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block" />
              {isMr ? 'घसरण नीचांक (Low)' : 'Drawdown Low'}
            </span>
          </div>

          <span className="px-3 py-0.5 rounded-full bg-[#062044] text-amber-300 text-[10px] font-extrabold uppercase tracking-wide">
            {isSip
              ? isMr
                ? `${formatInr(journey.inputAmount)}/MO SIP प्रवास`
                : `${formatInr(journey.inputAmount)}/MO SIP BECAME...`
              : isMr
                ? `${formatShortVal(journey.totalInvested)} गुंतवणूक झाली...`
                : `${formatShortVal(journey.totalInvested)} INVESTMENT BECAME...`}
          </span>
        </div>

        {/* Crisp Vector Milestone Chart */}
        <div className="w-full overflow-x-auto border border-slate-200 rounded-xl bg-gradient-to-b from-slate-50/70 to-white p-1.5">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto min-w-[540px]"
            role="img"
            aria-label={journey.officialName}
          >
            <defs>
              <linearGradient id={svgGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Y Labels */}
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
                <text
                  x={padL - 6}
                  y={tk.y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fontWeight="700"
                  fill="#64748b"
                >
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

            {/* Area + Line */}
            {areaPath && <path d={areaPath} fill={`url(#${svgGradId})`} />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#0f3d7a"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Milestone Dots, Value Badges & Drop Percentages */}
            {milestoneCoords.map((pt, idx) => {
              const dotColor =
                pt.kind === 'low'
                  ? '#dc2626'
                  : pt.kind === 'high'
                    ? '#0284c7'
                    : '#059669';
              const isLow = pt.kind === 'low';
              const isLatest = pt.kind === 'latest';
              const badgeY = isLow
                ? Math.min(padT + plotH - 8, pt.y + 18)
                : Math.max(15, pt.y - 14);
              const valText = formatShortVal(pt.value);
              const boxW = Math.max(46, valText.length * 6.2 + 10);

              return (
                <g key={`${pt.dateLabel}-${idx}`}>
                  {/* X-axis tick date */}
                  <text
                    x={pt.x}
                    y={padT + plotH + 14}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fill="#334155"
                  >
                    {pt.shortDate}
                  </text>

                  {/* Marker dot */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isLatest ? 5.5 : 4.5}
                    fill={dotColor}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />

                  {/* Drop % Callout above/beside Low point */}
                  {isLow && pt.dropLabel && (
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="900"
                      fill="#dc2626"
                    >
                      {pt.dropLabel}
                    </text>
                  )}

                  {/* Value Pill */}
                  <rect
                    x={pt.x - boxW / 2}
                    y={badgeY - 10}
                    width={boxW}
                    height={16}
                    rx={4}
                    fill={isLatest ? '#059669' : isLow ? '#fef2f2' : '#f0f9ff'}
                    stroke={isLatest ? '#047857' : isLow ? '#fca5a5' : '#93c5fd'}
                    strokeWidth="1"
                  />
                  <text
                    x={pt.x}
                    y={badgeY + 1}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="800"
                    fill={isLatest ? '#ffffff' : isLow ? '#991b1b' : '#002a54'}
                  >
                    {valText}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 4. TROPHY & LATEST NAV CALLOUT BAR */}
      <div className="mx-3.5 sm:mx-4 mb-3 bg-[#fef9e7] border border-amber-300 rounded-xl p-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-7 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400/25 border border-amber-400 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-black text-[#002a54]">
              <span>{formatHeroAmount(journey.totalInvested)}</span>
              <span className="mx-1.5 text-slate-500">→</span>
              <span className="text-emerald-700 font-black">~{formatHeroAmount(journey.finalValue)}</span>
            </div>
            <div className="text-[11px] font-semibold text-slate-700 mt-0.5">
              {isMr
                ? `पण या प्रवासात गुंतवणूकदाराला ${fallsListText} या तात्पुरत्या घसरणींना सामोरे जावे लागले.`
                : `Along the journey, the investor stayed patient through falls of ${fallsListText}.`}
            </div>
          </div>
        </div>

        <div className="md:col-span-5 md:border-l border-amber-300/80 md:pl-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-extrabold text-slate-600 uppercase">
              {isMr ? `ताजे NAV (${journey.latestDate})` : `LATEST NAV (${journey.latestDate})`}
            </div>
            <div className="text-xl sm:text-2xl font-black font-mono text-emerald-700 leading-tight">
              ₹{journey.latestNav.toFixed(2)}
            </div>
            <div className="text-[10px] font-semibold text-slate-600">
              {isMr
                ? `मागील उच्चांक: ₹${journey.previousHighNav.toFixed(2)} (${journey.previousHighDate})`
                : `Prev. High: ₹${journey.previousHighNav.toFixed(2)} (${journey.previousHighDate})`}
            </div>
          </div>
          <TrendingUp className="w-8 h-8 text-emerald-600 shrink-0" />
        </div>
      </div>

      {/* 5. BOTTOM 2-PANEL: MAJOR DRAWDOWNS (RED) & RECOVERY TIME (GREEN) */}
      {journey.drawdowns.length > 0 && (
        <div className="px-3.5 sm:px-4 pb-3.5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* RED PANEL: MAJOR DRAWDOWNS */}
          <div className="border border-rose-300 rounded-xl overflow-hidden bg-rose-50/40">
            <div className="bg-rose-700 text-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-200" />
              <span>
                {isMr
                  ? `प्रमुख ${journey.drawdowns.length} बाजार घसरणी (MAJOR DRAWDOWNS)`
                  : `THE ${journey.drawdowns.length} MAJOR DRAWDOWNS`}
              </span>
            </div>
            <div className="p-2.5 grid grid-cols-2 gap-2">
              {journey.drawdowns.map((d, idx) => (
                <div
                  key={`dd-${idx}`}
                  className="bg-white border border-rose-200 rounded-lg p-2 text-center space-y-0.5"
                >
                  <div className="text-[9px] font-bold text-slate-500 uppercase">{d.periodLabel}</div>
                  <div className="text-sm sm:text-base font-black font-mono text-rose-700">
                    {d.dropPct.toFixed(1)}%
                  </div>
                  <div className="text-[10px] font-mono font-semibold text-slate-700">
                    {isSip && d.peakNav && d.troughNav
                      ? `NAV ₹${d.peakNav} → ₹${d.troughNav}`
                      : `${formatShortVal(d.peakValue)} → ${formatShortVal(d.troughValue)}`}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* GREEN PANEL: RECOVERY TIME TO PREVIOUS HIGH */}
          <div className="border border-emerald-300 rounded-xl overflow-hidden bg-emerald-50/40">
            <div className="bg-emerald-700 text-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-amber-200" />
              <span>
                {isMr
                  ? 'पुन्हा उच्चांकावर परतण्याचा कालावधी (RECOVERY TIME)'
                  : 'RECOVERY TIME TO PREVIOUS HIGH'}
              </span>
            </div>
            <div className="p-2.5 grid grid-cols-2 gap-2">
              {journey.drawdowns.map((d, idx) => (
                <div
                  key={`rec-${idx}`}
                  className="bg-white border border-emerald-200 rounded-lg p-2 text-center space-y-0.5"
                >
                  <div className="text-[10px] font-extrabold text-[#002a54]">{d.cycleYear}</div>
                  <div className="text-[9px] font-mono text-slate-600">
                    {isSip && d.peakNav && d.troughNav
                      ? `NAV ₹${d.peakNav} → ₹${d.troughNav}`
                      : `${formatShortVal(d.peakValue)} → ${formatShortVal(d.troughValue)}`}
                  </div>
                  <div className="text-[10px] font-bold text-emerald-800">
                    {d.recoveryDate
                      ? isMr
                        ? `रिकव्हर: ${d.recoveryDate}`
                        : `Recovered: ${d.recoveryDate}`
                      : isMr
                        ? 'रिकव्हरी सुरू आहे'
                        : 'Recovery Ongoing'}
                  </div>
                  {d.recoveryMonths !== null && (
                    <div className="text-[10px] font-extrabold text-emerald-700">
                      (~{d.recoveryMonths} {isMr ? 'महिने' : 'months'})
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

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
