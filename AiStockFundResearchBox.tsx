import React, { useState } from 'react';
import {
  Sparkles,
  Search,
  Loader2,
  TrendingUp,
  ShieldAlert,
  CheckCircle2,
  Building2,
  ExternalLink,
  Plus,
  FileText,
  X,
  AlertCircle
} from 'lucide-react';
import { MfAssetClass, MfResearchScheme } from '../types/mutualFund';

export interface AiResearchResultData {
  entityType: 'mutual_fund' | 'etf' | 'stock';
  name: string;
  symbolOrCode: string;
  amcOrSector: string;
  subCategory: string;
  assetClass: MfAssetClass;
  currentPriceOrNav: number;
  priceLabel: string;
  marketCapOrAum: string;
  aumCroresNumeric: number;
  returns: {
    y1: string;
    y3: string;
    y5: string;
    y1Num: number;
    y3Num: number;
    y5Num: number;
  };
  expenseRatioNum: number;
  minSipNum: number;
  riskometer: 'Low' | 'Moderate' | 'Moderately High' | 'High' | 'Very High';
  keyMetrics: Array<{ label: string; value: string }>;
  topHoldingsOrPeers: string[];
  summary: string;
  strengths: string[];
  risks: string[];
  investorSuitability: string;
  asOfNote: string;
}

export interface AiResearchSource {
  title: string;
  url: string;
}

interface AiStockFundResearchBoxProps {
  lang: 'mr' | 'en';
  onSaveSchemeToResearch?: (scheme: MfResearchScheme) => void;
  onCreateQuoteFromScheme?: (scheme: MfResearchScheme) => void;
}

const QUICK_SUGGESTIONS = [
  'Tata Motors',
  'SBI Contra Fund',
  'Reliance Industries',
  'Parag Parikh Flexi Cap',
  'HDFC Bank',
  'NIFTYBEES'
];

const VALID_RISKOMETER = new Set<MfResearchScheme['riskometer']>([
  'Low',
  'Moderate',
  'Moderately High',
  'High',
  'Very High'
]);

function mapAiResultToResearchScheme(data: AiResearchResultData): MfResearchScheme {
  const isEtf = data.entityType === 'etf';
  const nav = Number(data.currentPriceOrNav) > 0 ? Number(data.currentPriceOrNav) : 100;
  const cagr1Y = Number.isFinite(Number(data.returns?.y1Num)) ? Number(data.returns.y1Num) : 14;
  const cagr3Y = Number.isFinite(Number(data.returns?.y3Num)) ? Number(data.returns.y3Num) : 15;
  const cagr5Y = Number.isFinite(Number(data.returns?.y5Num)) ? Number(data.returns.y5Num) : 16;
  const riskometer: MfResearchScheme['riskometer'] = VALID_RISKOMETER.has(data.riskometer)
    ? data.riskometer
    : data.assetClass === 'debt'
      ? 'Moderate'
      : 'Very High';

  return {
    id: `SCH-AI-${Date.now().toString().slice(-5)}`,
    amcName: data.amcOrSector || 'Mutual Fund',
    schemeName: data.name,
    assetClass: data.assetClass === 'debt' || data.assetClass === 'others' ? data.assetClass : 'equity',
    subCategory: data.subCategory || (isEtf ? 'Index ETF' : 'Equity Fund'),
    nav: Number(nav.toFixed(2)),
    aumCrores: Number(data.aumCroresNumeric) > 0 ? Math.round(Number(data.aumCroresNumeric)) : 5000,
    cagr1Y: Number(cagr1Y.toFixed(2)),
    cagr3Y: Number(cagr3Y.toFixed(2)),
    cagr5Y: Number(cagr5Y.toFixed(2)),
    expenseRatio:
      Number(data.expenseRatioNum) > 0
        ? Number(Number(data.expenseRatioNum).toFixed(2))
        : isEtf
          ? 0.15
          : 1.25,
    riskometer,
    minSip: Number(data.minSipNum) >= 100 ? Math.round(Number(data.minSipNum)) : 500,
    rating: 4,
    isElss: (data.subCategory || '').toLowerCase().includes('elss') || data.name.toLowerCase().includes('elss'),
    isEtf,
    etfSymbol: isEtf ? (data.symbolOrCode || undefined) : undefined
  };
}

const sessionResearchCache = new Map<
  string,
  { result: AiResearchResultData; sources: AiResearchSource[]; notice: string | null }
>();

export const AiStockFundResearchBox: React.FC<AiStockFundResearchBoxProps> = ({
  lang,
  onSaveSchemeToResearch,
  onCreateQuoteFromScheme
}) => {
  const isMr = lang === 'mr';
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AiResearchResultData | null>(null);
  const [sources, setSources] = useState<AiResearchSource[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const runSearch = async (rawQuery: string) => {
    const clean = rawQuery.trim();
    if (clean.length < 2) {
      setErrorMsg(
        isMr
          ? 'कृपया किमान २ अक्षरांचे स्टॉक, म्युच्युअल फंड किंवा ETF नाव टाका.'
          : 'Please enter at least 2 characters for a stock, mutual fund, or ETF name.'
      );
      return;
    }

    setSearchInput(clean);
    setErrorMsg(null);
    setSavedNotice(false);

    const cacheKey = `${clean.toLowerCase()}::${lang}`;
    const cached = sessionResearchCache.get(cacheKey);
    if (cached) {
      setResult(cached.result);
      setSources(cached.sources);
      setNotice(cached.notice);
      return;
    }

    setLoading(true);
    setNotice(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 18000);

    try {
      const resp = await fetch('/api/mf/research-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: clean, lang }),
        signal: controller.signal
      });

      const data = (await resp.json().catch(() => ({}))) as {
        result?: AiResearchResultData;
        sources?: AiResearchSource[];
        notice?: string;
        error?: string;
      };

      if (!resp.ok || !data.result) {
        setErrorMsg(
          data.error ||
            (isMr
              ? 'माहिती शोधताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
              : 'Failed to retrieve research details. Please try again.')
        );
        setResult(null);
        setSources([]);
        setNotice(null);
        return;
      }

      const nextSources = Array.isArray(data.sources) ? data.sources : [];
      const nextNotice = data.notice || null;
      sessionResearchCache.set(cacheKey, {
        result: data.result,
        sources: nextSources,
        notice: nextNotice
      });
      setResult(data.result);
      setSources(nextSources);
      setNotice(nextNotice);
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setErrorMsg(
        isAbort
          ? isMr
            ? 'माहिती शोधण्यास नेहमीपेक्षा जास्त वेळ लागला. कृपया पुन्हा प्रयत्न करा.'
            : 'Request timed out. Please try again.'
          : isMr
            ? 'नेटवर्क त्रुटी: सर्व्हरशी संपर्क होऊ शकला नाही.'
            : 'Network error: Unable to reach the research server.'
      );
      setResult(null);
      setSources([]);
      setNotice(null);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(searchInput);
  };

  const handleSaveScheme = () => {
    if (!result || result.entityType === 'stock' || !onSaveSchemeToResearch) return;
    const mapped = mapAiResultToResearchScheme(result);
    onSaveSchemeToResearch(mapped);
    setSavedNotice(true);
  };

  const handleQuoteFromResult = () => {
    if (!result || result.entityType === 'stock' || !onCreateQuoteFromScheme) return;
    const mapped = mapAiResultToResearchScheme(result);
    onCreateQuoteFromScheme(mapped);
  };

  const entityBadge = (entityType: AiResearchResultData['entityType']) => {
    if (entityType === 'etf') {
      return {
        label: 'ETF',
        cls: 'bg-indigo-100 text-indigo-800 border-indigo-200'
      };
    }
    if (entityType === 'mutual_fund') {
      return {
        label: isMr ? 'म्युच्युअल फंड' : 'MUTUAL FUND',
        cls: 'bg-emerald-100 text-emerald-800 border-emerald-200'
      };
    }
    return {
      label: isMr ? 'स्टॉक / शेअर' : 'STOCK',
      cls: 'bg-amber-100 text-amber-900 border-amber-200'
    };
  };

  return (
    <div className="bg-gradient-to-br from-[#f8fbff] via-white to-[#fffdf5] border border-[#002a54]/15 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Header + Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#002a54]">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>
              {isMr
                ? 'AI स्टॉक, म्युच्युअल फंड व ETF लाईव्ह रिसर्च (Web Search)'
                : 'AI Stock, Mutual Fund & ETF Live Research (Web Search)'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {isMr
              ? 'कोणत्याही कंपनीचा शेअर (Stock), म्युच्युअल फंड किंवा ETF चे नाव टाका — लाईव्ह किंमत/NAV, परतावा, प्रमुख गुणोत्तरे व सविस्तर विश्लेषण मिळवा.'
              : 'Enter any Indian Stock, Mutual Fund, or ETF name to fetch live Price/NAV, returns, key ratios, holdings, and analysis.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto lg:min-w-[430px]">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              placeholder={
                isMr
                  ? 'उदा. Tata Motors, SBI Contra, NIFTYBEES...'
                  : 'e.g. Tata Motors, SBI Contra, NIFTYBEES...'
              }
              className="w-full pl-9 pr-8 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002a54]/20 focus:border-[#002a54]"
            />
            {searchInput && !loading && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#002a54] hover:bg-[#003a70] disabled:opacity-60 text-white text-xs font-bold rounded-xl cursor-pointer whitespace-nowrap shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                <span>{isMr ? 'शोधत आहे...' : 'Searching...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>{isMr ? 'AI माहिती शोधा' : 'Search with AI'}</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Quick Suggestion Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-slate-500 mr-1">
          {isMr ? 'झटपट शोधा:' : 'Quick search:'}
        </span>
        {QUICK_SUGGESTIONS.map(chip => (
          <button
            key={chip}
            type="button"
            disabled={loading}
            onClick={() => void runSearch(chip)}
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white hover:bg-[#002a54] hover:text-white text-slate-700 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Loading Indicator */}
      {loading && (
        <div className="p-4 rounded-xl bg-white border border-slate-200 flex items-center gap-3 text-xs text-slate-700">
          <Loader2 className="w-5 h-5 animate-spin text-[#002a54] shrink-0" />
          <div>
            <div className="font-bold text-[#002a54]">
              {isMr
                ? `"${searchInput}" ची लाईव्ह माहिती वेबवरून शोधत आहे...`
                : `Searching live market data for "${searchInput}"...`}
            </div>
            <div className="text-[11px] text-slate-500">
              {isMr
                ? 'किंमत/NAV, मागील परतावा, प्रमुख गुणोत्तरे व सल्लागार विश्लेषण तयार होत आहे.'
                : 'Fetching Price/NAV, historical CAGR, financial ratios, and key insights.'}
            </div>
          </div>
        </div>
      )}

      {/* Error State */}
      {errorMsg && !loading && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold">{isMr ? 'माहिती मिळू शकली नाही' : 'Lookup Failed'}</div>
            <div className="text-[11px] mt-0.5 text-rose-800">{errorMsg}</div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-500 hover:text-rose-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Result Card */}
      {result && !loading && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
          {notice && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900 flex items-center justify-between gap-2">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-amber-700 hover:text-amber-900 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {/* Result Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                    entityBadge(result.entityType).cls
                  }`}
                >
                  {entityBadge(result.entityType).label}
                </span>
                {result.symbolOrCode && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                    {result.symbolOrCode}
                  </span>
                )}
                {result.riskometer && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-50 text-slate-600 border border-slate-200">
                    {isMr ? 'जोखीम:' : 'Risk:'} {result.riskometer}
                  </span>
                )}
              </div>
              <h4 className="text-base sm:text-lg font-extrabold text-[#002a54]">{result.name}</h4>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  {result.amcOrSector}
                </span>
                {result.subCategory && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span>{result.subCategory}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {result.entityType !== 'stock' && onSaveSchemeToResearch && (
                <button
                  type="button"
                  onClick={handleSaveScheme}
                  disabled={savedNotice}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                    savedNotice
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-700'
                  }`}
                >
                  {savedNotice ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isMr ? 'यादीत जतन झाले' : 'Saved'}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isMr ? 'फंड संशोधनात जतन करा' : 'Save to Research'}</span>
                    </>
                  )}
                </button>
              )}

              {result.entityType !== 'stock' && onCreateQuoteFromScheme && (
                <button
                  type="button"
                  onClick={handleQuoteFromResult}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#002a54] hover:bg-[#003a70] text-white cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isMr ? 'कोटेशन बनवा' : 'Create Quote'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setSources([]);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                title={isMr ? 'बंद करा' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Highlight Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 rounded-xl bg-[#f8fbff] border border-slate-200">
              <div className="text-[10px] font-bold text-slate-500 uppercase">
                {result.entityType === 'stock'
                  ? isMr
                    ? 'सध्याचा भाव (CMP)'
                    : 'Current Price'
                  : isMr
                    ? 'सध्याचे NAV / किंमत'
                    : 'Current NAV / Price'}
              </div>
              <div className="text-sm font-extrabold text-[#002a54] mt-0.5">
                {result.priceLabel || '-'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#f8fbff] border border-slate-200">
              <div className="text-[10px] font-bold text-slate-500 uppercase">
                {result.entityType === 'stock'
                  ? isMr
                    ? 'मार्केट कॅप'
                    : 'Market Cap'
                  : isMr
                    ? 'फंड आकार (AUM)'
                    : 'Fund AUM'}
              </div>
              <div className="text-sm font-extrabold text-slate-800 mt-0.5">
                {result.marketCapOrAum || '-'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
              <div className="text-[10px] font-bold text-emerald-800 uppercase">
                {isMr ? '१ वर्ष परतावा' : '1Y Return'}
              </div>
              <div className="text-sm font-extrabold text-emerald-700 mt-0.5">
                {result.returns?.y1 || '-'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
              <div className="text-[10px] font-bold text-emerald-800 uppercase">
                {isMr ? '३ वर्ष CAGR' : '3Y CAGR'}
              </div>
              <div className="text-sm font-extrabold text-emerald-700 mt-0.5">
                {result.returns?.y3 || '-'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
              <div className="text-[10px] font-bold text-emerald-800 uppercase">
                {isMr ? '५ वर्ष CAGR' : '5Y CAGR'}
              </div>
              <div className="text-sm font-extrabold text-emerald-700 mt-0.5">
                {result.returns?.y5 || '-'}
              </div>
            </div>
          </div>

          {/* Summary */}
          {result.summary && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 leading-relaxed">
              <div className="font-extrabold text-[#002a54] mb-1 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isMr ? 'सविस्तर आढावा (Overview)' : 'Detailed Overview'}</span>
              </div>
              <p>{result.summary}</p>
            </div>
          )}

          {/* Key Ratios / Metrics */}
          {Array.isArray(result.keyMetrics) && result.keyMetrics.length > 0 && (
            <div>
              <div className="text-xs font-extrabold text-[#002a54] mb-2">
                {isMr ? 'प्रमुख आर्थिक गुणोत्तरे व माहिती' : 'Key Financial Ratios & Details'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {result.keyMetrics.map((m, idx) => (
                  <div
                    key={`${m.label}-${idx}`}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80"
                  >
                    <div className="text-[10px] font-semibold text-slate-500">{m.label}</div>
                    <div className="text-xs font-bold text-slate-900 mt-0.5">{m.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Strengths & Risks */}
          {(result.strengths?.length > 0 || result.risks?.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {result.strengths?.length > 0 && (
                <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-1.5">
                  <div className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isMr ? 'मजबूत बाजू (Strengths)' : 'Key Strengths'}</span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {result.strengths.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.risks?.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-1.5">
                  <div className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                    <span>{isMr ? 'जोखीम व दक्षता (Risks)' : 'Key Risks'}</span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {result.risks.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Top Holdings / Peers + Suitability */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Array.isArray(result.topHoldingsOrPeers) && result.topHoldingsOrPeers.length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="text-xs font-extrabold text-[#002a54]">
                  {result.entityType === 'stock'
                    ? isMr
                      ? 'प्रमुख स्पर्धक कंपन्या (Peers)'
                      : 'Top Sector Peers'
                    : isMr
                      ? 'प्रमुख शेअर्स होल्डिंग्स (Top Holdings)'
                      : 'Top Portfolio Holdings'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.topHoldingsOrPeers.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white border border-slate-200 text-slate-700"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {result.investorSuitability && (
              <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-1">
                <div className="text-xs font-extrabold text-[#002a54]">
                  {isMr ? 'कोणासाठी योग्य? (Investor Suitability)' : 'Investor Suitability'}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{result.investorSuitability}</p>
              </div>
            )}
          </div>

          {/* Grounded Web Sources & Note */}
          {(sources.length > 0 || result.asOfNote) && (
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              {sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-500 mr-1">
                    {isMr ? 'वेब संदर्भ (Sources):' : 'Web Sources:'}
                  </span>
                  {sources.map((src, idx) => (
                    <a
                      key={`${src.url}-${idx}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 hover:bg-slate-200 text-[#002a54] border border-slate-200 max-w-[240px] truncate"
                      title={src.title}
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
              {result.asOfNote && (
                <div className="text-[10px] text-slate-500">{result.asOfNote}</div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
