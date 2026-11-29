import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PieChart,
  Target,
  Search,
  Calculator,
  CalendarCheck,
  ArrowUpRight,
  RotateCcw,
  FileCheck2,
  Layers
} from 'lucide-react';
import { MfActiveModuleId, MfResearchScheme, MfToolkitState } from '../types/mutualFund';
import {
  loadMfState,
  saveMfState,
  createInitialMfState,
  computeMfPortfolioSummary,
  formatInr,
  formatInrLakhs,
  MF_RESEARCH_SCHEMES
} from '../utils/mutualFundUtils';
import {
  GoalPlanningPanel,
  FundResearchPanel
} from './MutualFundModulePanels';
import { MutualFundCalculatorsPanel } from './MutualFundCalculators';
import { MutualFundQuotationPanel } from './MutualFundQuotationPanel';

interface MutualFundToolkitViewProps {
  lang: 'mr' | 'en';
}

interface MenuTileDef {
  id: MfActiveModuleId;
  labelMr: string;
  labelEn: string;
  subEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MENU_TILES: MenuTileDef[] = [
  { id: 'goal_planning', labelMr: 'आर्थिक व ध्येय नियोजन', labelEn: 'Financial & Goal Planning', subEn: 'Financial & Goal Planning', icon: Target },
  { id: 'fund_research', labelMr: 'फंड संशोधन व कोटेशन', labelEn: 'Fund Research & Quotation', subEn: 'AI Lookup · Screener · Proposals', icon: Search },
  { id: 'calculators', labelMr: 'कॅल्क्युलेटर', labelEn: 'Calculators', subEn: 'Calculators', icon: Calculator }
];

export const MutualFundToolkitView: React.FC<MutualFundToolkitViewProps> = ({ lang }) => {
  const isMr = lang === 'mr';
  const [mfState, setMfState] = useState<MfToolkitState>(() => loadMfState());
  const [activeModule, setActiveModule] = useState<MfActiveModuleId>('goal_planning');
  const [mergedSubTab, setMergedSubTab] = useState<'both' | 'research' | 'quotation'>('both');
  const [schemesVersion, setSchemesVersion] = useState<number>(0);
  const [prefillScheme, setPrefillScheme] = useState<MfResearchScheme | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const quotationSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    saveMfState(mfState);
  }, [mfState]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const summary = useMemo(() => computeMfPortfolioSummary(mfState), [mfState]);

  // SVG Donut stroke calculations for Equity / Debt / Others
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const eqLen = (summary.allocation.equityPct / 100) * circumference;
  const debtLen = (summary.allocation.debtPct / 100) * circumference;
  const otherLen = Math.max(0, circumference - eqLen - debtLen);

  // 12-Month Growth Trajectory points scaled from current totalAum
  const growthSeries = useMemo(() => {
    const multipliers = [0.78, 0.80, 0.82, 0.85, 0.87, 0.89, 0.91, 0.93, 0.95, 0.97, 0.99, 1.0];
    const months = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
    return multipliers.map((m, idx) => ({
      label: months[idx],
      value: Math.round(summary.totalAum * m)
    }));
  }, [summary.totalAum]);

  const polylinePoints = useMemo(() => {
    const minVal = growthSeries[0]?.value * 0.94 || 1;
    const maxVal = (growthSeries[growthSeries.length - 1]?.value || 1) * 1.02;
    const span = Math.max(1, maxVal - minVal);
    return growthSeries
      .map((pt, idx) => {
        const x = 12 + (idx / (growthSeries.length - 1)) * 276;
        const y = 76 - ((pt.value - minVal) / span) * 62;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [growthSeries]);

  const getMenuStat = (id: MfActiveModuleId): string => {
    switch (id) {
      case 'onboarding':
        return `${summary.verifiedKycClients}/${summary.totalClients} KYC`;
      case 'sip_tracking':
        return `${summary.activeSipCount} SIP`;
      case 'commission':
        return formatInr(summary.receivedCommission + summary.pendingCommission);
      case 'portfolio_review':
        return formatInrLakhs(summary.totalAum);
      case 'goal_planning':
        return `${mfState.goals.length} ${isMr ? 'ध्येये' : 'Goals'}`;
      case 'fund_research':
        return `${MF_RESEARCH_SCHEMES.length}+ ${isMr ? 'फंड' : 'Funds'} · ${mfState.quotations.length} ${isMr ? 'प्रस्ताव' : 'Quotes'}`;
      case 'client_crm':
        return `${mfState.crmTasks.filter(t => t.stage !== 'completed').length} ${isMr ? 'कामे' : 'Open'}`;
      case 'compliance':
        return mfState.advisorConfig.arnCode;
      case 'reports':
        return 'PDF · CSV';
      case 'calculators':
        return '5 Tools';
      case 'client_education':
        return isMr ? '५ विषय' : '5 Guides';
      case 'quotation':
        return `${mfState.quotations.length} ${isMr ? 'प्रस्ताव' : 'Quotes'}`;
    }
  };

  const handleSelectMenu = (id: MfActiveModuleId) => {
    setActiveModule(id);
    window.setTimeout(() => {
      workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleResetDemoData = () => {
    const fresh = createInitialMfState();
    setMfState(fresh);
    showNotice(isMr ? 'म्युच्युअल फंड पोर्टफोलिओ मूळ स्थितीवर रिसेट केला.' : 'Portfolio data reset to baseline.');
  };

  const activeMenuMeta = MENU_TILES.find(m => m.id === activeModule) || MENU_TILES[0];
  const ActiveIcon = activeMenuMeta.icon;

  return (
    <div className="space-y-5">
      {notice && (
        <div className="no-print fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold border border-amber-400/50 shadow-lg">
          {notice}
        </div>
      )}

      {/* Top MFD & Wealth Advisor Toolkit Hero + Client Portfolio Overview */}
      <section className="rounded-2xl overflow-hidden border border-[#003a70] bg-gradient-to-br from-[#02253f] via-[#002a54] to-[#04415e] text-white">
        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left Branding & Value Pillars */}
          <div className="lg:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <span>MFD & WEALTH ADVISOR TOOLKIT</span>
              <span className="text-sky-300/60">·</span>
              <span className="font-mono">{mfState.advisorConfig.arnCode}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
              {isMr ? 'म्युच्युअल फंड व वेल्थ अ‍ॅडव्हायझर केंद्र' : 'Complete MFD & Wealth Advisor Toolkit'}
            </h1>
            <p className="text-xs sm:text-sm text-sky-100 font-medium">
              {isMr
                ? 'ग्राहक नोंदणी · SIP व गुंतवणूक ट्रॅकिंग · आर्थिक ध्येय नियोजन · पोर्टफोलिओ अहवाल'
                : 'Manage Clients · Track Investments · Plan Financial Goals'}
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
              <div className="bg-white/10 border border-white/15 rounded-xl px-3 py-2">
                <div className="text-[11px] text-sky-200">{isMr ? 'मासिक SIP बुक' : 'Monthly SIP Book'}</div>
                <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-amber-300 mt-0.5">
                  {formatInr(summary.monthlySipBook)}
                </div>
              </div>
              <div className="bg-white/10 border border-white/15 rounded-xl px-3 py-2">
                <div className="text-[11px] text-sky-200">{isMr ? 'एकूण ग्राहक / KYC' : 'Clients / KYC'}</div>
                <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-white mt-0.5">
                  {summary.totalClients} <span className="text-xs text-emerald-300 font-normal">({summary.verifiedKycClients} KYC)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Live Client Portfolio Panel (matching laptop screen in reference image) */}
          <div className="lg:col-span-7 bg-white text-slate-900 rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <PieChart className="w-4 h-4 text-[#002a54]" />
                <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {isMr ? 'Client Portfolio · एकत्रित पोर्टफोलिओ' : 'Client Portfolio Overview'}
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {isMr ? 'गुंतवणूक:' : 'Invested:'} {formatInrLakhs(summary.totalInvested)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              {/* 12-Month Growth Trajectory + Asset Mix Donut */}
              <div className="sm:col-span-7 space-y-3">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mb-1">
                    <span>{isMr ? '१२ महिने AUM वाढ (Growth Trend)' : '12-Month AUM Growth'}</span>
                    <span className="font-mono text-emerald-700">+{summary.gainPercent.toFixed(1)}%</span>
                  </div>
                  <svg viewBox="0 0 300 84" className="w-full h-16 overflow-visible">
                    <line x1="12" y1="76" x2="288" y2="76" stroke="#e2e8f0" strokeWidth="1" />
                    <polyline
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polylinePoints}
                    />
                    {growthSeries.map((pt, idx) => {
                      const minVal = growthSeries[0]?.value * 0.94 || 1;
                      const maxVal = (growthSeries[growthSeries.length - 1]?.value || 1) * 1.02;
                      const span = Math.max(1, maxVal - minVal);
                      const cx = 12 + (idx / (growthSeries.length - 1)) * 276;
                      const cy = 76 - ((pt.value - minVal) / span) * 62;
                      return <circle key={pt.label} cx={cx} cy={cy} r="2.6" fill="#002a54" />;
                    })}
                  </svg>
                </div>

                {/* Donut + Breakdown */}
                <div className="flex items-center gap-4">
                  <svg width="96" height="96" viewBox="0 0 110 110" className="shrink-0">
                    <g transform="rotate(-90 55 55)">
                      <circle
                        cx="55"
                        cy="55"
                        r={radius}
                        fill="transparent"
                        stroke="#0284c7"
                        strokeWidth="16"
                        strokeDasharray={`${eqLen} ${circumference}`}
                        strokeDashoffset="0"
                      />
                      <circle
                        cx="55"
                        cy="55"
                        r={radius}
                        fill="transparent"
                        stroke="#16a34a"
                        strokeWidth="16"
                        strokeDasharray={`${debtLen} ${circumference}`}
                        strokeDashoffset={-eqLen}
                      />
                      <circle
                        cx="55"
                        cy="55"
                        r={radius}
                        fill="transparent"
                        stroke="#f59e0b"
                        strokeWidth="16"
                        strokeDasharray={`${otherLen} ${circumference}`}
                        strokeDashoffset={-(eqLen + debtLen)}
                      />
                    </g>
                  </svg>

                  <div className="space-y-1.5 text-xs flex-1">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
                        Equity
                      </span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">{summary.allocation.equityPct}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                        Debt
                      </span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">{summary.allocation.debtPct}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                        Others
                      </span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">{summary.allocation.othersPct}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right KPI Column: Total AUM & SIP Tracker */}
              <div className="sm:col-span-5 space-y-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500">Total AUM</div>
                  <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatInrLakhs(summary.totalAum)}
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-bold font-mono text-emerald-700 mt-0.5">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>+{summary.gainPercent.toFixed(1)}% ({formatInr(summary.totalGain)})</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold text-slate-500">SIP Tracker</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">Active SIPs</div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-[#002a54]">
                      {summary.activeSipCount}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-sky-100 text-[#002a54] flex items-center justify-center">
                    <CalendarCheck className="w-5 h-5" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-MENU GRID (Goal Planning, Fund Research & Quotation, Calculators) */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide">
            {isMr ? 'म्युच्युअल फंड व अ‍ॅडव्हायझर मेनू (३ प्रमुख साधने)' : 'MFD Toolkit Menu (3 Modules)'}
          </h2>
          <button
            type="button"
            onClick={handleResetDemoData}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isMr ? 'मूळ नमुना डेटा रिसेट करा' : 'Reset Demo Portfolio'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {MENU_TILES.map(item => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectMenu(item.id)}
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2.5 ${
                  active
                    ? 'bg-[#002a54] text-white border-[#002a54] ring-2 ring-amber-400'
                    : 'bg-[#fcfaf2] hover:bg-white text-slate-900 border-amber-200/80 hover:border-[#002a54]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${active ? 'bg-white/15 text-amber-300' : 'bg-[#002a54] text-white'}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className={`text-[10px] font-mono tabular-nums font-bold ${active ? 'text-amber-300' : 'text-slate-500'}`}>
                    {getMenuStat(item.id)}
                  </span>
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold leading-snug">{isMr ? item.labelMr : item.labelEn}</div>
                  {isMr && (
                    <div className={`text-[10px] mt-0.5 ${active ? 'text-sky-200' : 'text-slate-500'}`}>{item.subEn}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Module Workspace */}
      <section ref={workspaceRef} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#002a54] text-amber-300 flex items-center justify-center">
              <ActiveIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {isMr ? activeMenuMeta.labelMr : activeMenuMeta.labelEn}
              </h3>
              <div className="text-[11px] text-slate-500">
                {activeMenuMeta.subEn} · {stateLabel(activeModule, isMr)}
              </div>
            </div>
          </div>
        </div>

        {activeModule === 'goal_planning' && (
          <GoalPlanningPanel state={mfState} setState={setMfState} lang={lang} onNotify={showNotice} />
        )}
        {(activeModule === 'fund_research' || activeModule === 'quotation') && (
          <div className="space-y-6">
            {/* Sub-mode switcher inside merged Fund Research & Quotation workspace */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMergedSubTab('both')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    mergedSubTab === 'both'
                      ? 'bg-[#002a54] text-amber-300 border-[#002a54]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{isMr ? 'दोन्ही एकत्र (संशोधन + कोटेशन)' : 'All-in-One (Research + Quotation)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMergedSubTab('research')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    mergedSubTab === 'research'
                      ? 'bg-[#002a54] text-amber-300 border-[#002a54]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{isMr ? 'फक्त फंड संशोधन व AI' : 'Fund Research & AI Only'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMergedSubTab('quotation')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    mergedSubTab === 'quotation'
                      ? 'bg-[#002a54] text-amber-300 border-[#002a54]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>{isMr ? `फक्त कोटेशन व पोस्टर (${mfState.quotations.length})` : `Quotation & Posters (${mfState.quotations.length})`}</span>
                </button>
              </div>
              {mergedSubTab === 'both' && (
                <button
                  type="button"
                  onClick={() => quotationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="text-[11px] font-bold text-[#002a54] hover:underline px-2 py-1 cursor-pointer"
                >
                  {isMr ? '↓ कोटेशन व पोस्टरकडे जा' : '↓ Jump to Quotation Builder'}
                </button>
              )}
            </div>

            {mergedSubTab !== 'quotation' && (
              <FundResearchPanel
                lang={lang}
                onSchemesUpdated={() => setSchemesVersion(v => v + 1)}
                onStartSipFromScheme={scheme => {
                  setPrefillScheme(scheme);
                  if (mergedSubTab === 'research') {
                    setMergedSubTab('both');
                  }
                  showNotice(
                    isMr ? `'${scheme.schemeName}' कोटेशनमध्ये निवडला आहे.` : `Loaded ${scheme.schemeName} into Quotation.`
                  );
                  window.setTimeout(() => {
                    quotationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 80);
                }}
              />
            )}

            {mergedSubTab === 'both' && (
              <div className="border-t-2 border-dashed border-slate-200 pt-2" />
            )}

            {mergedSubTab !== 'research' && (
              <div ref={quotationSectionRef} className="space-y-3">
                <div className="flex items-center gap-2 pb-1 border-b border-slate-200">
                  <div className="w-7 h-7 rounded-lg bg-[#002a54] text-amber-300 flex items-center justify-center">
                    <FileCheck2 className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      {isMr ? 'कोटेशन (प्रस्ताव) व व्हिज्युअल जर्नी पोस्टर' : 'Quotation & Visual Journey Posters'}
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      {isMr
                        ? 'वरील यादीतून किंवा खालील सर्चमधून १ किंवा अधिक फंड निवडा — SIP व Lumpsum कोटेशन पोस्टर्स त्वरित तयार होतील.'
                        : 'Select 1 or more funds below to generate instant SIP, Lumpsum & Comparison Visual Journey Posters.'}
                    </p>
                  </div>
                </div>
                <MutualFundQuotationPanel
                  state={mfState}
                  setState={setMfState}
                  lang={lang}
                  onNotify={showNotice}
                  prefillScheme={prefillScheme}
                  onClearPrefill={() => setPrefillScheme(null)}
                  schemesVersion={schemesVersion}
                />
              </div>
            )}
          </div>
        )}
        {activeModule === 'calculators' && <MutualFundCalculatorsPanel lang={lang} />}
      </section>
    </div>
  );
};

function stateLabel(mod: MfActiveModuleId, isMr: boolean): string {
  switch (mod) {
    case 'onboarding':
      return isMr ? 'नवीन गुंतवणूकदार नोंदणी व KYC स्थिती व्यवस्थापन' : 'Investor KYC & Profile Management';
    case 'sip_tracking':
      return isMr ? 'सक्रिय SIP, हप्ते व Lumpsum फोलिओ नोंद' : 'Active SIP & Lumpsum Ledger';
    case 'commission':
      return isMr ? 'AMC ट्रेल ब्रोकरेज व पेआउट ट्रॅकर' : 'AMC Trail & Payout Tracker';
    case 'portfolio_review':
      return isMr ? 'ग्राहकनिहाय मालमत्ता समतोल व रीबॅलन्सिंग सल्ला' : 'Client Asset Allocation & Rebalancing';
    case 'goal_planning':
      return isMr ? 'शिक्षण, निवृत्ती व घर खरेदी ध्येय नियोजन' : 'Goal-Based Wealth Planning';
    case 'fund_research':
      return isMr ? 'AI लाईव्ह रिसर्च, फंड तुलना, एक्सेल अपलोड व A4 PDF कोटेशन प्रस्ताव' : 'AI Research, Scheme Screener, Bulk Import & A4 PDF Quotations';
    case 'client_crm':
      return isMr ? 'ग्राहक फॉलो-अप, कॉल वेळापत्रक व सेवा नोंदी' : 'Follow-Ups & Service Pipeline';
    case 'compliance':
      return isMr ? 'SEBI / AMFI CKYC, FATCA व नॉमिनी पडताळणी' : 'SEBI/AMFI Compliance Audit';
    case 'reports':
      return isMr ? 'A4 PDF अहवाल प्रिंट व Excel/CSV निर्यात' : 'Printable Statements & CSV Export';
    case 'calculators':
      return isMr ? 'SIP, Step-Up, Lumpsum, SWP व ध्येय कॅल्क्युलेटर' : 'Interactive Wealth Calculators';
    case 'client_education':
      return isMr ? 'गुंतवणूकदार जनजागृती व मार्गदर्शन पत्रके' : 'Bilingual Investor Handouts';
    case 'quotation':
      return isMr ? 'गुंतवणूक प्रस्ताव तयार करणे, A4 PDF व प्रिंट' : 'Investment Proposals, A4 PDF & Print';
  }
}
