import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  GraduationCap,
  TrendingUp,
  Layers,
  Target,
  Wallet,
  Printer,
  Download,
  CheckCircle2,
  BookOpen,
  ShieldAlert,
  Landmark,
  Search,
  ChevronDown,
  X
} from 'lucide-react';
import { MfResearchScheme } from '../types/mutualFund';
import {
  MF_RESEARCH_SCHEMES,
  calcSipFutureValue,
  calcStepUpSipFutureValue,
  calcLumpsumFutureValue,
  calcSwpProjection,
  calcGoalSipRequirement,
  formatInr,
  formatInrLakhs
} from '../utils/mutualFundUtils';
import { exportElementToA4Pdf, tryNativePrintDialog } from '../utils/printHelper';

const CUSTOM_RESEARCH_KEY = 'swami_samarth_mf_custom_schemes_v1';

interface MutualFundCalculatorsProps {
  lang: 'mr' | 'en';
}

type CalcMode = 'sip' | 'stepup' | 'lumpsum' | 'swp' | 'goal';

export const MutualFundCalculatorsPanel: React.FC<MutualFundCalculatorsProps> = ({ lang }) => {
  const isMr = lang === 'mr';
  const [mode, setMode] = useState<CalcMode>('sip');

  // SIP & Step-Up state
  const [monthlySip, setMonthlySip] = useState(5000);
  const [sipRate, setSipRate] = useState(12);
  const [sipYears, setSipYears] = useState(15);
  const [stepUpPct, setStepUpPct] = useState(10);

  // Lumpsum state
  const [lumpPrincipal, setLumpPrincipal] = useState(200000);
  const [lumpRate, setLumpRate] = useState(12);
  const [lumpYears, setLumpYears] = useState(10);

  // SWP state
  const [swpCorpus, setSwpCorpus] = useState(1500000);
  const [swpMonthly, setSwpMonthly] = useState(10000);
  const [swpRate, setSwpRate] = useState(8.5);
  const [swpYears, setSwpYears] = useState(15);

  // Goal Target state
  const [goalToday, setGoalToday] = useState(1500000);
  const [goalInflation, setGoalInflation] = useState(6);
  const [goalYears, setGoalYears] = useState(12);
  const [goalReturn, setGoalReturn] = useState(12);
  const [goalSaved, setGoalSaved] = useState(150000);

  const sipRes = useMemo(() => calcSipFutureValue(monthlySip, sipRate, sipYears), [monthlySip, sipRate, sipYears]);
  const stepUpRes = useMemo(
    () => calcStepUpSipFutureValue(monthlySip, stepUpPct, sipRate, sipYears),
    [monthlySip, stepUpPct, sipRate, sipYears]
  );
  const lumpRes = useMemo(() => calcLumpsumFutureValue(lumpPrincipal, lumpRate, lumpYears), [lumpPrincipal, lumpRate, lumpYears]);
  const swpRes = useMemo(() => calcSwpProjection(swpCorpus, swpMonthly, swpRate, swpYears), [swpCorpus, swpMonthly, swpRate, swpYears]);
  const goalRes = useMemo(
    () => calcGoalSipRequirement(goalToday, goalInflation, goalYears, goalReturn, goalSaved),
    [goalToday, goalInflation, goalYears, goalReturn, goalSaved]
  );

  const tabs: Array<{ id: CalcMode; mr: string; en: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'sip', mr: 'SIP कॅल्क्युलेटर', en: 'SIP Calculator', icon: TrendingUp },
    { id: 'stepup', mr: 'स्टेप-अप SIP', en: 'Step-Up SIP', icon: Layers },
    { id: 'lumpsum', mr: 'एकत्रित (Lumpsum)', en: 'Lumpsum', icon: Wallet },
    { id: 'swp', mr: 'नियमित उत्पन्न (SWP)', en: 'SWP Withdrawal', icon: Calculator },
    { id: 'goal', mr: 'ध्येय SIP टार्गेट', en: 'Goal Target SIP', icon: Target }
  ];

  const activeVisual =
    mode === 'sip'
      ? { invested: sipRes.invested, gain: sipRes.estimatedReturns, total: sipRes.totalValue }
      : mode === 'stepup'
        ? { invested: stepUpRes.invested, gain: stepUpRes.estimatedReturns, total: stepUpRes.totalValue }
        : mode === 'lumpsum'
          ? { invested: lumpRes.invested, gain: lumpRes.estimatedReturns, total: lumpRes.totalValue }
          : null;

  const investedRatio =
    activeVisual && activeVisual.total > 0 ? Math.round((activeVisual.invested / activeVisual.total) * 100) : 50;

  // Fund / ETF selector state (built-in + custom/bulk/AI saved schemes)
  const allAvailableSchemes = useMemo<MfResearchScheme[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_RESEARCH_KEY);
      if (raw) {
        const custom = JSON.parse(raw) as MfResearchScheme[];
        if (Array.isArray(custom) && custom.length > 0) {
          return [...custom, ...MF_RESEARCH_SCHEMES];
        }
      }
    } catch {
      // ignore storage errors
    }
    return MF_RESEARCH_SCHEMES;
  }, []);

  const [selectedSchemeId, setSelectedSchemeId] = useState<string>('');
  const [schemeQuery, setSchemeQuery] = useState<string>('');
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedScheme = useMemo(
    () => allAvailableSchemes.find(s => s.id === selectedSchemeId) || null,
    [allAvailableSchemes, selectedSchemeId]
  );

  const filteredSchemes = useMemo(() => {
    const q = schemeQuery.trim().toLowerCase();
    if (!q || (selectedScheme && q === selectedScheme.schemeName.toLowerCase())) {
      return allAvailableSchemes;
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return allAvailableSchemes.filter(s => {
      const hay = `${s.schemeName} ${s.amcName} ${s.subCategory} ${s.etfSymbol || ''}`.toLowerCase();
      return tokens.every(t => hay.includes(t));
    });
  }, [allAvailableSchemes, schemeQuery, selectedScheme]);

  const applyRateToCalculators = (ratePct: number, minSip?: number) => {
    const cleanRate = Math.min(35, Math.max(4, Math.round(ratePct * 10) / 10));
    setSipRate(cleanRate);
    setLumpRate(cleanRate);
    setGoalReturn(Math.min(35, Math.max(6, cleanRate)));
    setSwpRate(Math.min(18, Math.max(4, cleanRate)));
    if (minSip && minSip >= 500 && monthlySip < minSip) {
      setMonthlySip(minSip);
    }
  };

  const handleSelectScheme = (scheme: MfResearchScheme) => {
    setSelectedSchemeId(scheme.id);
    setSchemeQuery(scheme.schemeName);
    setIsDropdownOpen(false);
    const defaultRate = scheme.cagr5Y > 0 ? scheme.cagr5Y : scheme.cagr3Y > 0 ? scheme.cagr3Y : scheme.cagr1Y;
    if (defaultRate > 0) {
      applyRateToCalculators(defaultRate, scheme.minSip);
    }
  };

  const handleClearScheme = () => {
    setSelectedSchemeId('');
    setSchemeQuery('');
    setIsDropdownOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Sub-calculator selector */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = mode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#002a54] text-white border-[#002a54]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-300' : 'text-slate-500'}`} />
              <span>{isMr ? t.mr : t.en}</span>
            </button>
          );
        })}
      </div>

      {/* Fund / ETF Selector Bar */}
      <div className="bg-[#f8fbff] border border-[#002a54]/15 rounded-xl p-3.5 space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <div className="text-xs font-extrabold text-[#002a54] whitespace-nowrap">
            {isMr ? 'फंड / ETF निवडा (ऐच्छिक):' : 'Select Fund / ETF (Optional):'}
          </div>

          <div ref={dropdownRef} className="relative flex-1">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={schemeQuery}
                onFocus={() => setIsDropdownOpen(true)}
                onChange={e => {
                  setSchemeQuery(e.target.value);
                  setIsDropdownOpen(true);
                  if (selectedSchemeId) setSelectedSchemeId('');
                }}
                onKeyDown={e => {
                  if (e.key === 'Escape') setIsDropdownOpen(false);
                }}
                placeholder={
                  isMr
                    ? 'म्युच्युअल फंड किंवा ETF शोधा (उदा. SBI Contra, Small Cap, NIFTYBEES)...'
                    : 'Search Mutual Fund or ETF (e.g. SBI Contra, NIFTYBEES)...'
                }
                className="w-full pl-8 pr-12 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#002a54]"
              />
              <div className="absolute right-1.5 flex items-center gap-0.5">
                {(schemeQuery || selectedSchemeId) && (
                  <button
                    type="button"
                    onClick={handleClearScheme}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title={isMr ? 'साफ करा' : 'Clear'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(o => !o)}
                  className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  title={isMr ? 'यादी उघडा' : 'Toggle list'}
                >
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </div>

            {isDropdownOpen && (
              <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100">
                {filteredSchemes.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[11px] text-slate-500">
                    {isMr ? 'जुळणारा फंड किंवा ETF सापडला नाही.' : 'No matching fund or ETF found.'}
                  </div>
                ) : (
                  filteredSchemes.map(s => {
                    const isPicked = s.id === selectedSchemeId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectScheme(s)}
                        className={`w-full text-left px-3 py-2 hover:bg-sky-50 transition cursor-pointer flex items-center justify-between gap-2 ${
                          isPicked ? 'bg-sky-50 border-l-4 border-[#002a54]' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-900 truncate">{s.schemeName}</div>
                          <div className="text-[10px] text-slate-500 truncate">
                            <span className={`font-semibold ${s.isEtf ? 'text-amber-700' : 'text-[#002a54]'}`}>
                              {s.isEtf ? `ETF · ${s.etfSymbol || 'NSE'}` : s.subCategory}
                            </span>
                            {' · '}
                            {s.amcName}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono text-[10px]">
                          <div className="font-extrabold text-emerald-700">5Y: {s.cagr5Y}%</div>
                          <div className="text-slate-400">3Y: {s.cagr3Y}%</div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {selectedScheme && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 text-slate-700">
              <span className="px-2 py-0.5 rounded bg-[#002a54] text-amber-300 font-bold text-[10px]">
                {selectedScheme.isEtf ? 'ETF' : selectedScheme.subCategory}
              </span>
              <span className="font-bold text-slate-900">{selectedScheme.schemeName}</span>
              <span className="text-slate-400">•</span>
              <span className="font-mono font-semibold text-slate-700">NAV: ₹{selectedScheme.nav}</span>
              <span className="text-slate-400">•</span>
              <span className="font-mono font-semibold text-slate-700">Min SIP: {formatInr(selectedScheme.minSip)}</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-500">
                {isMr ? 'परतावा दर वापरा:' : 'Apply CAGR:'}
              </span>
              {([
                ['1Y', selectedScheme.cagr1Y],
                ['3Y', selectedScheme.cagr3Y],
                ['5Y', selectedScheme.cagr5Y]
              ] as const).map(([lbl, val]) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => applyRateToCalculators(val, selectedScheme.minSip)}
                  className="px-2 py-0.5 rounded-md bg-white hover:bg-emerald-600 hover:text-white text-emerald-800 border border-emerald-200 font-mono font-bold text-[10px] cursor-pointer transition-colors"
                >
                  {lbl}: {val}%
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Inputs */}
        <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          {(mode === 'sip' || mode === 'stepup') && (
            <>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{isMr ? 'मासिक SIP रक्कम (₹)' : 'Monthly SIP Amount (₹)'}</span>
                  <span className="font-mono tabular-nums text-[#002a54]">{formatInr(monthlySip)}</span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={100000}
                  step={500}
                  value={monthlySip}
                  onChange={e => setMonthlySip(Number(e.target.value))}
                  className="w-full accent-[#002a54]"
                />
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={monthlySip}
                  onChange={e => setMonthlySip(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                />
              </div>

              {mode === 'stepup' && (
                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                    <span>{isMr ? 'वार्षिक SIP वाढ (Step-Up %)' : 'Annual Step-Up (%)'}</span>
                    <span className="font-mono tabular-nums text-emerald-700">{stepUpPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    step={1}
                    value={stepUpPct}
                    onChange={e => setStepUpPct(Number(e.target.value))}
                    className="w-full accent-emerald-600"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{isMr ? 'अपेक्षित वार्षिक परतावा (%)' : 'Expected Annual Return (%)'}</span>
                  <span className="font-mono tabular-nums text-[#002a54]">{sipRate}%</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={35}
                  step={0.5}
                  value={sipRate}
                  onChange={e => setSipRate(Number(e.target.value))}
                  className="w-full accent-[#002a54]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{isMr ? 'गुंतवणूक कालावधी (वर्षे)' : 'Time Period (Years)'}</span>
                  <span className="font-mono tabular-nums text-[#002a54]">{sipYears} {isMr ? 'वर्षे' : 'Yrs'}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={35}
                  step={1}
                  value={sipYears}
                  onChange={e => setSipYears(Number(e.target.value))}
                  className="w-full accent-[#002a54]"
                />
              </div>
            </>
          )}

          {mode === 'lumpsum' && (
            <>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{isMr ? 'एकूण एकत्रित गुंतवणूक (₹)' : 'Total Lumpsum Investment (₹)'}</span>
                  <span className="font-mono tabular-nums text-[#002a54]">{formatInr(lumpPrincipal)}</span>
                </div>
                <input
                  type="range"
                  min={10000}
                  max={5000000}
                  step={10000}
                  value={lumpPrincipal}
                  onChange={e => setLumpPrincipal(Number(e.target.value))}
                  className="w-full accent-[#002a54]"
                />
                <input
                  type="number"
                  min={5000}
                  step={5000}
                  value={lumpPrincipal}
                  onChange={e => setLumpPrincipal(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{isMr ? 'अपेक्षित वार्षिक परतावा (%)' : 'Expected Return (%)'}</span>
                  <span className="font-mono tabular-nums text-[#002a54]">{lumpRate}%</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={35}
                  step={0.5}
                  value={lumpRate}
                  onChange={e => setLumpRate(Number(e.target.value))}
                  className="w-full accent-[#002a54]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{isMr ? 'कालावधी (वर्षे)' : 'Duration (Years)'}</span>
                  <span className="font-mono tabular-nums text-[#002a54]">{lumpYears} {isMr ? 'वर्षे' : 'Yrs'}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={30}
                  step={1}
                  value={lumpYears}
                  onChange={e => setLumpYears(Number(e.target.value))}
                  className="w-full accent-[#002a54]"
                />
              </div>
            </>
          )}

          {mode === 'swp' && (
            <>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{isMr ? 'सुरुवातीची गुंतवणूक रक्कम (₹)' : 'Initial Corpus (₹)'}</span>
                  <span className="font-mono tabular-nums text-[#002a54]">{formatInr(swpCorpus)}</span>
                </div>
                <input
                  type="range"
                  min={100000}
                  max={10000000}
                  step={50000}
                  value={swpCorpus}
                  onChange={e => setSwpCorpus(Number(e.target.value))}
                  className="w-full accent-[#002a54]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{isMr ? 'दरमहा पैसे काढणे (Monthly Withdrawal ₹)' : 'Monthly Withdrawal (₹)'}</span>
                  <span className="font-mono tabular-nums text-amber-700">{formatInr(swpMonthly)}</span>
                </div>
                <input
                  type="range"
                  min={1000}
                  max={100000}
                  step={1000}
                  value={swpMonthly}
                  onChange={e => setSwpMonthly(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isMr ? 'परतावा (% p.a.)' : 'Return (% p.a.)'}
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    min={3}
                    max={18}
                    value={swpRate}
                    onChange={e => setSwpRate(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isMr ? 'कालावधी (वर्षे)' : 'Tenure (Years)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={35}
                    value={swpYears}
                    onChange={e => setSwpYears(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'goal' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isMr ? 'आजच्या किमतीत ध्येय खर्च (₹)' : 'Goal Cost Today (₹)'}
                  </label>
                  <input
                    type="number"
                    step={50000}
                    min={50000}
                    value={goalToday}
                    onChange={e => setGoalToday(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isMr ? 'सध्याची उपलब्ध बचत (₹)' : 'Existing Saved Amount (₹)'}
                  </label>
                  <input
                    type="number"
                    step={10000}
                    min={0}
                    value={goalSaved}
                    onChange={e => setGoalSaved(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isMr ? 'महागाई दर (Inflation %)' : 'Inflation (% p.a.)'}
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={15}
                    value={goalInflation}
                    onChange={e => setGoalInflation(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {isMr ? 'कालावधी (वर्षे)' : 'Years to Goal'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={35}
                    value={goalYears}
                    onChange={e => setGoalYears(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                    <span>{isMr ? 'अपेक्षित फंड परतावा (%)' : 'Expected Return (%)'}</span>
                    <span className="font-mono tabular-nums text-[#002a54]">{goalReturn}%</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={35}
                    step={0.5}
                    value={goalReturn}
                    onChange={e => setGoalReturn(Number(e.target.value))}
                    className="w-full accent-[#002a54]"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Result Display */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
          {selectedScheme && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-emerald-950">
                {isMr ? 'निवडलेला फंड:' : 'Selected Fund:'} {selectedScheme.schemeName}
              </div>
              <div className="text-[11px] font-semibold text-emerald-800">
                {selectedScheme.amcName} · NAV ₹{selectedScheme.nav}
              </div>
            </div>
          )}
          {activeVisual && (
            <>
              <div className="space-y-3">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {isMr ? 'अंदाजित मॅच्युरिटी मूल्य (Maturity Value)' : 'Projected Maturity Value'}
                </div>
                <div className="flex items-baseline justify-between flex-wrap gap-2">
                  <span className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[#002a54]">
                    {formatInr(activeVisual.total)}
                  </span>
                  <span className="text-xs font-bold font-mono text-emerald-700">
                    {formatInrLakhs(activeVisual.total)}
                  </span>
                </div>

                {/* Proportion Bar */}
                <div className="w-full h-3.5 rounded-full overflow-hidden bg-slate-100 flex">
                  <div
                    className="bg-slate-400 h-full transition-all"
                    style={{ width: `${investedRatio}%` }}
                    title="Invested"
                  />
                  <div
                    className="bg-emerald-600 h-full transition-all"
                    style={{ width: `${100 - investedRatio}%` }}
                    title="Estimated Returns"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <div className="text-slate-500 font-semibold">{isMr ? 'एकूण गुंतवलेली रक्कम' : 'Total Invested'}</div>
                    <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatInr(activeVisual.invested)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-semibold">{isMr ? 'अंदाजित नफा (Returns)' : 'Estimated Gain'}</div>
                    <div className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                      +{formatInr(activeVisual.gain)}
                    </div>
                  </div>
                </div>
              </div>

              {mode === 'stepup' && stepUpRes.yearlySchedule.length > 0 && (
                <div className="border-t border-slate-200 pt-3">
                  <div className="text-[11px] font-bold text-slate-700 mb-2">
                    {isMr ? 'वार्षिक स्टेप-अप प्रगती (Milestone Years)' : 'Step-Up Growth Schedule'}
                  </div>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-[11px]">
                      <thead className="bg-slate-100 text-slate-600 sticky top-0">
                        <tr>
                          <th className="text-left px-2.5 py-1.5">{isMr ? 'वर्ष' : 'Yr'}</th>
                          <th className="text-right px-2.5 py-1.5">{isMr ? 'मासिक SIP' : 'Monthly SIP'}</th>
                          <th className="text-right px-2.5 py-1.5">{isMr ? 'गुंतवणूक' : 'Invested'}</th>
                          <th className="text-right px-2.5 py-1.5">{isMr ? 'एकूण निधी' : 'Corpus'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {stepUpRes.yearlySchedule.map(row => (
                          <tr key={row.year} className="hover:bg-slate-50">
                            <td className="px-2.5 py-1 text-slate-700 font-bold">#{row.year}</td>
                            <td className="px-2.5 py-1 text-right">{formatInr(row.monthlySip)}</td>
                            <td className="px-2.5 py-1 text-right text-slate-600">{formatInr(row.invested)}</td>
                            <td className="px-2.5 py-1 text-right font-bold text-emerald-700">{formatInr(row.corpus)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'swp' && (
            <div className="space-y-4">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {isMr ? 'SWP नियमित पेन्शन / उत्पन्न निष्कर्ष' : 'SWP Sustainability Summary'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-[11px] text-slate-500 font-semibold">{isMr ? 'मूळ निधी' : 'Initial Corpus'}</div>
                  <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 mt-1">{formatInr(swpRes.initialCorpus)}</div>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="text-[11px] text-amber-800 font-semibold">{isMr ? 'एकूण काढलेली रक्कम' : 'Total Withdrawn'}</div>
                  <div className="text-sm font-extrabold font-mono tabular-nums text-amber-900 mt-1">{formatInr(swpRes.totalWithdrawn)}</div>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <div className="text-[11px] text-emerald-800 font-semibold">{isMr ? 'शिल्लक निधी' : 'Final Balance'}</div>
                  <div className="text-sm font-extrabold font-mono tabular-nums text-emerald-900 mt-1">{formatInr(swpRes.finalCorpus)}</div>
                </div>
              </div>
              <div className={`p-3 rounded-lg border text-xs font-semibold ${
                swpRes.depletedAtMonth
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                {swpRes.depletedAtMonth
                  ? (isMr
                      ? `इशारा: हा निधी ${swpRes.depletedAtMonth} व्या महिन्यात (${(swpRes.depletedAtMonth / 12).toFixed(1)} वर्षांत) संपेल. मासिक रक्कम थोडी कमी करा.`
                      : `Alert: Corpus depletes at month ${swpRes.depletedAtMonth}. Consider lowering monthly withdrawal.`)
                  : (isMr
                      ? `उत्कृष्ट! ${swpYears} वर्षे दरमहा ${formatInr(swpMonthly)} काढल्यानंतरही ${formatInr(swpRes.finalCorpus)} शिल्लक राहतील.`
                      : `Sustainable: After ${swpYears} yrs of ${formatInr(swpMonthly)}/mo, ${formatInr(swpRes.finalCorpus)} remains.`)}
              </div>
            </div>
          )}

          {mode === 'goal' && (
            <div className="space-y-4">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {isMr ? 'महागाईनुसार ध्येय व आवश्यक मासिक SIP' : 'Inflation-Adjusted Goal & Monthly SIP'}
              </div>
              <div className="p-4 bg-[#002a54] text-white rounded-xl flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="text-[11px] text-sky-200 font-semibold">
                    {isMr ? 'दरमहा आवश्यक नवीन SIP' : 'Required Monthly SIP'}
                  </div>
                  <div className="text-2xl font-extrabold font-mono tabular-nums text-amber-300 mt-0.5">
                    {formatInr(goalRes.requiredMonthlySip)} <span className="text-xs font-normal text-sky-100">/ {isMr ? 'महिना' : 'mo'}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-sky-200">{isMr ? `${goalYears} वर्षांनंतर ध्येय रक्कम` : `Target in ${goalYears} Yrs`}</div>
                  <div className="text-base font-bold font-mono tabular-nums text-white">{formatInr(goalRes.inflatedTarget)}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500 font-semibold">{isMr ? 'सध्याच्या बचतीचे भावी मूल्य' : 'Existing Savings Growth'}</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 mt-1">{formatInr(goalRes.existingGrowth)}</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500 font-semibold">{isMr ? 'अतिरिक्त आवश्यक निधी' : 'Net Shortfall to Build'}</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">{formatInr(goalRes.shortfall)}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface EducationCard {
  id: string;
  titleMr: string;
  titleEn: string;
  summaryMr: string;
  summaryEn: string;
  pointsMr: string[];
  pointsEn: string[];
  exampleMr: string;
  exampleEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const EDUCATION_TOPICS: EducationCard[] = [
  {
    id: 'compounding',
    titleMr: 'चक्रवाढ व्याजाची ताकद (Power of Compounding)',
    titleEn: 'Power of Compounding',
    summaryMr: 'लवकर सुरू केलेली छोटी SIP दीर्घकाळात मोठा निधी तयार करते.',
    summaryEn: 'Starting a small SIP early creates exponential wealth over long horizons.',
    pointsMr: [
      '२५ व्या वर्षी ₹५,०००/महिना SIP (१२% दराने) ६० व्या वर्षी ~₹३.२४ कोटी होते.',
      '३५ व्या वर्षी सुरू केल्यास तीच SIP ~₹९४ लाख होते — १० वर्षांच्या उशिरामुळे ₹२.३० कोटींचा फरक!',
      'नफ्यावर पुन्हा नफा मिळतो, म्हणून वेळ बाजारापेक्षा महत्त्वाचा असतो.'
    ],
    pointsEn: [
      '₹5,000/mo SIP from age 25 to 60 at 12% grows to ~₹3.24 Cr.',
      'Starting at age 35 yields ~₹94 Lakhs — a 10-year delay costs ₹2.30 Cr.',
      'Time in the market beats timing the market.'
    ],
    exampleMr: 'सल्ला टीप: ग्राहकांना नेहमी किमान ७ ते १५ वर्षे SIP चालू ठेवण्याचे महत्त्व दाखवा.',
    exampleEn: 'Advisor Tip: Encourage clients to hold equity SIPs for at least 7–15 years.',
    icon: TrendingUp
  },
  {
    id: 'rupee_cost',
    titleMr: 'रुपी कॉस्ट अ‍ॅव्हरेजिंग (SIP विरुद्ध मार्केट टायमिंग)',
    titleEn: 'Rupee Cost Averaging',
    summaryMr: 'बाजार खाली असताना जास्त युनिट्स मिळतात आणि वर गेल्यावर फायदा होतो.',
    summaryEn: 'Automatic monthly SIP buys more units when markets dip and fewer at peaks.',
    pointsMr: [
      'बाजार पडल्यास घाबरून SIP बंद करू नये; उलट स्वस्त दरात जास्त युनिट्स जमा होतात.',
      'नियमित मासिक गुंतवणुकीमुळे भावनिक निर्णय टळतात.',
      'स्टेप-अप SIP (दरवर्षी १०% वाढ) महागाईवर मात करण्याचा सर्वोत्तम मार्ग आहे.'
    ],
    pointsEn: [
      'Never stop SIPs during market corrections — downturns accumulate extra units cheaply.',
      'Automated dates remove emotional investing bias.',
      '10% annual Step-Up SIP doubles wealth creation vs flat SIPs.'
    ],
    exampleMr: 'उदाहरण: NAV ₹100 वर ५० युनिट्स मिळतात, तर NAV ₹80 वर ६२.५ युनिट्स मिळतात.',
    exampleEn: 'Example: ₹5,000 buys 50 units at ₹100 NAV and 62.5 units at ₹80 NAV.',
    icon: Layers
  },
  {
    id: 'asset_mix',
    titleMr: 'मालमत्ता विभाजन (Asset Allocation: Equity / Debt / Gold)',
    titleEn: 'Asset Allocation Strategy',
    summaryMr: 'जोखीम क्षमता व कालावधीनुसार Equity, Debt आणि Gold मध्ये समतोल राखा.',
    summaryEn: 'Balance Equity, Debt, and Gold based on goal horizon and risk appetite.',
    pointsMr: [
      '१-३ वर्षांसाठी: Liquid / Short-Term Debt फंड सुरक्षित पर्याय.',
      '३-५ वर्षांसाठी: Hybrid किंवा Multi-Asset फंड उपयुक्त.',
      '५+ वर्षांसाठी: Large, Flexi आणि Mid-Cap Equity फंड महागाईपेक्षा जास्त परतावा देतात.'
    ],
    pointsEn: [
      '1–3 Years: Liquid or Short-Duration Debt funds for capital stability.',
      '3–5 Years: Hybrid / Multi-Asset funds for balanced risk.',
      '5+ Years: Flexi-Cap & Mid-Cap Equity for inflation-beating growth.'
    ],
    exampleMr: 'नियम: १०० वजा वय = इक्विटी प्रमाण (उदा. वय ३५ असल्यास ~६५% इक्विटी).',
    exampleEn: 'Thumb Rule: (100 - Age)% in Equity, balanced with Debt & Gold.',
    icon: Landmark
  },
  {
    id: 'tax_rules',
    titleMr: 'म्युच्युअल फंड कर नियम (ELSS 80C, STCG & LTCG)',
    titleEn: 'Mutual Fund Taxation Guide',
    summaryMr: 'कर बचत (८०सी) व भांडवली नफा कर यांची स्पष्ट माहिती.',
    summaryEn: 'Overview of ELSS 80C deductions and Equity/Debt capital gains taxation.',
    pointsMr: [
      'ELSS फंडात ₹१.५० लाखांपर्यंत कलम 80C अंतर्गत कर वजावट (३ वर्षे लॉक-इन).',
      'इक्विटी फंड १ वर्षापेक्षा जास्त ठेवल्यास LTCG ₹१.२५ लाखापर्यंत वार्षिक करमुक्त (त्यानंतर १२.५%).',
      '१ वर्षाच्या आत इक्विटी विकल्यास २०% STCG कर लागू होतो.'
    ],
    pointsEn: [
      'ELSS offers up to ₹1.50 Lakh deduction under Section 80C with lowest 3-year lock-in.',
      'Equity LTCG (>1 year) is tax-free up to ₹1.25 Lakh per financial year; 12.5% above that.',
      'Equity STCG (<1 year) is taxed at 20%.'
    ],
    exampleMr: 'ग्राहकांना मार्चपर्यंतची वाट न पाहता एप्रिलपासूनच ELSS SIP सुरू करण्यास सांगा.',
    exampleEn: 'Tip: Start ELSS SIP in April rather than rushing in March.',
    icon: BookOpen
  },
  {
    id: 'myths',
    titleMr: 'गुंतवणूकदारांचे गैरसमज आणि सत्य (Myths vs Facts)',
    titleEn: 'Investor Myths vs Facts',
    summaryMr: 'नवीन ग्राहकांच्या सामान्य शंकांचे सोप्या भाषेत निरसन.',
    summaryEn: 'Clear answers to common first-time mutual fund investor doubts.',
    pointsMr: [
      'गैरसमज: म्युच्युअल फंडसाठी मोठी रक्कम लागते. सत्य: फक्त ₹५०० पासून SIP सुरू करता येते.',
      'गैरसमज: पैसे कधीही अडकतात. सत्य: Open-ended फंडात १-३ कामकाजाच्या दिवसांत बँकेत पैसे जमा होतात.',
      'गैरसमज: म्युच्युअल फंड म्हणजे फक्त शेअर बाजार. सत्य: Debt व Liquid फंड बँक मुदत ठेवीसारखे स्थिर असतात.'
    ],
    pointsEn: [
      'Myth: Need huge capital. Fact: Start SIPs with just ₹500/month.',
      'Myth: Money is locked forever. Fact: Open-ended funds redeem in T+1 to T+3 business days.',
      'Myth: All funds are risky equities. Fact: Liquid & Debt funds offer low-volatility stability.'
    ],
    exampleMr: 'SEBI व AMFI नोंदणीकृत सल्लागाराकडून नेहमी नॉमिनी अद्ययावत ठेवा.',
    exampleEn: 'Always keep Nomination and CKYC verified via SEBI-compliant platforms.',
    icon: ShieldAlert
  }
];

export const MutualFundEducationPanel: React.FC<{ lang: 'mr' | 'en'; advisorName: string; arnCode: string }> = ({
  lang,
  advisorName,
  arnCode
}) => {
  const isMr = lang === 'mr';
  const [selectedId, setSelectedId] = useState<string>(EDUCATION_TOPICS[0].id);
  const handoutRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const selected = EDUCATION_TOPICS.find(t => t.id === selectedId) || EDUCATION_TOPICS[0];
  const Icon = selected.icon;

  const handleDownloadPdf = async () => {
    if (!handoutRef.current) return;
    setExporting(true);
    try {
      await exportElementToA4Pdf(handoutRef.current, `MF_Client_Guide_${selected.id}.pdf`, {
        multiPage: false,
        marginMm: 10
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 space-y-2">
        {EDUCATION_TOPICS.map(topic => {
          const TIcon = topic.icon;
          const active = topic.id === selected.id;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => setSelectedId(topic.id)}
              className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-start gap-2.5 ${
                active
                  ? 'bg-[#002a54] text-white border-[#002a54]'
                  : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <TIcon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-amber-300' : 'text-[#002a54]'}`} />
              <div>
                <div className="text-xs font-bold leading-snug">{isMr ? topic.titleMr : topic.titleEn}</div>
                <div className={`text-[11px] mt-0.5 line-clamp-2 ${active ? 'text-sky-100' : 'text-slate-500'}`}>
                  {isMr ? topic.summaryMr : topic.summaryEn}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-8 space-y-3">
        <div className="flex flex-wrap items-center justify-end gap-2 no-print">
          <button
            type="button"
            onClick={() => tryNativePrintDialog()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-300 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isMr ? 'प्रिंट हँडआउट' : 'Print Guide'}</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>{exporting ? (isMr ? 'PDF तयार होत आहे...' : 'Exporting...') : (isMr ? 'PDF डाउनलोड करा' : 'Download A4 PDF')}</span>
          </button>
        </div>

        <div ref={handoutRef} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#002a54] text-amber-300 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {isMr ? 'ग्राहक शिक्षण व गुंतवणूक मार्गदर्शन पत्रक' : 'Investor Awareness Handout'}
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
                  {isMr ? selected.titleMr : selected.titleEn}
                </h3>
              </div>
            </div>
            <GraduationCap className="w-6 h-6 text-slate-300 shrink-0" />
          </div>

          <p className="text-sm text-slate-700 font-medium leading-relaxed">
            {isMr ? selected.summaryMr : selected.summaryEn}
          </p>

          <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-extrabold text-[#002a54] uppercase tracking-wider">
              {isMr ? 'महत्त्वाचे मुद्दे (Key Takeaways)' : 'Key Takeaways'}
            </div>
            {(isMr ? selected.pointsMr : selected.pointsEn).map((pt, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{pt}</span>
              </div>
            ))}
          </div>

          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs font-semibold text-amber-950">
            {isMr ? selected.exampleMr : selected.exampleEn}
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>{isMr ? `वितरक: ${advisorName} · ${arnCode}` : `Distributor: ${advisorName} · ${arnCode}`}</span>
            <span>{isMr ? 'म्युच्युअल फंड गुंतवणूक ही बाजार जोखमीच्या अधीन असते.' : 'Mutual Fund investments are subject to market risks.'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
