import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MfToolkitState,
  MfQuotation,
  MfQuotationItem,
  MfQuotationStatus,
  MfAssetClass,
  MfInvestmentType,
  MfResearchScheme
} from '../types/mutualFund';
import {
  MF_RESEARCH_SCHEMES,
  calcSipFutureValue,
  calcLumpsumFutureValue,
  computeQuotationTotals,
  formatInr,
  formatInrLakhs
} from '../utils/mutualFundUtils';
import { exportElementToA4Pdf, tryNativePrintDialog } from '../utils/printHelper';
import {
  Plus,
  Trash2,
  Printer,
  Download,
  FileCheck2,
  CheckCircle2,
  Save,
  CopyPlus,
  Search,
  ChevronDown,
  X
} from 'lucide-react';
import { MutualFundQuotationCharts } from './MutualFundQuotationCharts';
import { MutualFundInfographicPoster } from './MutualFundInfographicPoster';
import { MutualFundComparisonPosters } from './MutualFundComparisonInfographicPoster';

const CUSTOM_RESEARCH_KEY = 'swami_samarth_mf_custom_schemes_v1';

interface MutualFundQuotationPanelProps {
  state: MfToolkitState;
  setState: React.Dispatch<React.SetStateAction<MfToolkitState>>;
  lang: 'mr' | 'en';
  onNotify: (msg: string) => void;
  prefillScheme?: MfResearchScheme | null;
  onClearPrefill?: () => void;
  schemesVersion?: number;
}

export const MutualFundQuotationPanel: React.FC<MutualFundQuotationPanelProps> = ({
  state,
  setState,
  lang,
  onNotify,
  prefillScheme,
  onClearPrefill,
  schemesVersion = 0
}) => {
  const isMr = lang === 'mr';
  const printRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);
  const plus30Str = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  // Draft quotation editor state (always starts fresh for a new quotation entry)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quoteNumber, setQuoteNumber] = useState(
    () => `QTN-${new Date().getFullYear()}-${String(state.quotations.length + 1).padStart(3, '0')}`
  );
  const [selectedClientId, setSelectedClientId] = useState<string>('WALK_IN');
  const [clientName, setClientName] = useState('');
  const [clientMobile, setClientMobile] = useState('');
  const [clientCity, setClientCity] = useState('');
  const [title, setTitle] = useState(
    isMr ? 'संपत्ती निर्माण व म्युच्युअल फंड / ETF गुंतवणूक कोटेशन' : 'Wealth Creation & Mutual Fund / ETF Proposal'
  );
  const [validUntil, setValidUntil] = useState(plus30Str);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<MfQuotationItem[]>([]);
  const [injectedSchemes, setInjectedSchemes] = useState<MfResearchScheme[]>([]);

  // Combine built-in 69 schemes + user-added custom schemes + any AI/prefilled scheme
  const allAvailableSchemes = useMemo<MfResearchScheme[]>(() => {
    let custom: MfResearchScheme[] = [];
    try {
      const raw = localStorage.getItem(CUSTOM_RESEARCH_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MfResearchScheme[];
        if (Array.isArray(parsed)) custom = parsed;
      }
    } catch {
      // ignore parse errors
    }
    const merged = [...injectedSchemes, ...custom, ...MF_RESEARCH_SCHEMES];
    const seen = new Set<string>();
    return merged.filter(s => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [schemesVersion, injectedSchemes]);

  // Auto-searchable fund dropdown state
  const [pickSchemeId, setPickSchemeId] = useState<string>('');
  const [schemeSearchQuery, setSchemeSearchQuery] = useState<string>('');
  const [isSchemeDropdownOpen, setIsSchemeDropdownOpen] = useState<boolean>(false);
  const schemeDropdownRef = useRef<HTMLDivElement>(null);

  const [itemInvType, setItemInvType] = useState<MfInvestmentType>('sip');
  const [itemAmount, setItemAmount] = useState<number>(5000);
  const [itemReturnPct, setItemReturnPct] = useState<number>(14);
  const [itemTenureYears, setItemTenureYears] = useState<number>(10);
  const [previewMode, setPreviewMode] = useState<'both' | 'poster' | 'standard'>('both');
  const [posterItemId, setPosterItemId] = useState<string>('COMPARE');
  const [lumpsumPosterAmount, setLumpsumPosterAmount] = useState<number>(100000);

  // Close auto-search dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (schemeDropdownRef.current && !schemeDropdownRef.current.contains(e.target as Node)) {
        setIsSchemeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!prefillScheme) return;
    setInjectedSchemes(prev =>
      prev.some(s => s.id === prefillScheme.id) ? prev : [prefillScheme, ...prev]
    );
    setPickSchemeId(prefillScheme.id);
    setSchemeSearchQuery(prefillScheme.schemeName);
    setIsSchemeDropdownOpen(false);
    const suggested =
      prefillScheme.assetClass === 'debt'
        ? Math.min(9, Math.max(6, Math.round(prefillScheme.cagr3Y * 10) / 10))
        : Math.min(18, Math.max(11, Math.round(prefillScheme.cagr3Y * 10) / 10));
    setItemReturnPct(suggested);
    onClearPrefill?.();
  }, [prefillScheme, onClearPrefill]);

  const filteredSchemes = useMemo(() => {
    const q = schemeSearchQuery.trim().toLowerCase();
    const selectedObj = allAvailableSchemes.find(s => s.id === pickSchemeId);
    // If input exactly matches selected scheme name, show full list on re-open so user can pick another
    if (!q || (selectedObj && q === selectedObj.schemeName.toLowerCase())) {
      return allAvailableSchemes;
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return allAvailableSchemes.filter(s => {
      const haystack = `${s.schemeName} ${s.amcName} ${s.subCategory} ${s.etfSymbol || ''}`.toLowerCase();
      return tokens.every(tok => haystack.includes(tok));
    });
  }, [allAvailableSchemes, schemeSearchQuery, pickSchemeId]);

  const totals = useMemo(() => computeQuotationTotals(items), [items]);
  const estimatedGain = Math.max(0, totals.totalProjectedMaturity - totals.totalProjectedInvested);

  const chartItems = useMemo<MfQuotationItem[]>(() => {
    if (items.length > 0) return items;
    if (!pickSchemeId) return [];
    const scheme = allAvailableSchemes.find(s => s.id === pickSchemeId);
    if (!scheme) return [];
    const amt = Math.max(100, itemAmount || 5000);
    const yrs = Math.max(1, itemTenureYears || 10);
    const proj =
      itemInvType === 'sip'
        ? calcSipFutureValue(amt, itemReturnPct, yrs)
        : calcLumpsumFutureValue(amt, itemReturnPct, yrs);
    return [
      {
        id: 'DRAFT-PREVIEW',
        schemeName: scheme.schemeName,
        amcName: scheme.amcName,
        assetClass: scheme.assetClass as MfAssetClass,
        investmentType: itemInvType,
        amount: amt,
        expectedReturnPct: itemReturnPct,
        tenureYears: yrs,
        projectedInvested: proj.invested,
        projectedValue: proj.totalValue,
        isEtf: scheme.isEtf,
        etfSymbol: scheme.etfSymbol
      }
    ];
  }, [items, allAvailableSchemes, pickSchemeId, itemInvType, itemAmount, itemReturnPct, itemTenureYears]);

  const isComparePosterActive = useMemo<boolean>(() => {
    if (chartItems.length < 2) return false;
    if (!posterItemId || posterItemId === 'COMPARE') return true;
    return !chartItems.some(it => it.id === posterItemId);
  }, [chartItems, posterItemId]);

  const posterTargetItem = useMemo<MfQuotationItem | null>(() => {
    if (chartItems.length === 0) return null;
    if (posterItemId && posterItemId !== 'COMPARE') {
      const matched = chartItems.find(it => it.id === posterItemId);
      if (matched) return matched;
    }
    return chartItems[0];
  }, [chartItems, posterItemId]);

  const posterSchemeMeta = useMemo<MfResearchScheme | undefined>(() => {
    if (!posterTargetItem) return undefined;
    return allAvailableSchemes.find(
      s => s.schemeName.toLowerCase() === posterTargetItem.schemeName.toLowerCase()
    );
  }, [allAvailableSchemes, posterTargetItem]);

  const sipPosterItem = useMemo<MfQuotationItem | null>(() => {
    if (!posterTargetItem) return null;
    if (posterTargetItem.investmentType === 'sip') return posterTargetItem;
    const defaultSipAmt = Math.max(500, posterSchemeMeta?.minSip || 5000);
    const yrs = Math.max(1, posterTargetItem.tenureYears || 10);
    const proj = calcSipFutureValue(defaultSipAmt, posterTargetItem.expectedReturnPct, yrs);
    return {
      ...posterTargetItem,
      id: `${posterTargetItem.id}-SIP`,
      investmentType: 'sip',
      amount: defaultSipAmt,
      projectedInvested: proj.invested,
      projectedValue: proj.totalValue
    };
  }, [posterTargetItem, posterSchemeMeta]);

  const lumpsumPosterItem = useMemo<MfQuotationItem | null>(() => {
    if (!posterTargetItem) return null;
    const targetAmt =
      posterTargetItem.investmentType === 'lumpsum' ? posterTargetItem.amount : lumpsumPosterAmount;
    const yrs = Math.max(1, posterTargetItem.tenureYears || 10);
    const proj = calcLumpsumFutureValue(targetAmt, posterTargetItem.expectedReturnPct, yrs);
    return {
      ...posterTargetItem,
      id: `${posterTargetItem.id}-LUMPSUM`,
      investmentType: 'lumpsum',
      amount: targetAmt,
      projectedInvested: proj.invested,
      projectedValue: proj.totalValue
    };
  }, [posterTargetItem, lumpsumPosterAmount]);

  const handleSelectClientDropdown = (cid: string) => {
    setSelectedClientId(cid);
    if (cid === 'WALK_IN') {
      setClientName('');
      setClientMobile('');
      setClientCity('');
      return;
    }
    const found = state.clients.find(c => c.id === cid);
    if (found) {
      setClientName(found.name);
      setClientMobile(found.mobile);
      setClientCity(found.city);
    }
  };

  const handlePickSchemeChange = (scheme: MfResearchScheme) => {
    setPickSchemeId(scheme.id);
    setSchemeSearchQuery(scheme.schemeName);
    setIsSchemeDropdownOpen(false);
    const suggestedReturn =
      scheme.assetClass === 'debt'
        ? Math.min(9, Math.max(6, Math.round(scheme.cagr3Y * 10) / 10))
        : Math.min(18, Math.max(11, Math.round(scheme.cagr3Y * 10) / 10));
    setItemReturnPct(suggestedReturn);
  };

  const handleClearSchemeSearch = () => {
    setPickSchemeId('');
    setSchemeSearchQuery('');
    setIsSchemeDropdownOpen(true);
  };

  const handleAddBasketItem = () => {
    const scheme = allAvailableSchemes.find(s => s.id === pickSchemeId);
    if (!scheme || itemAmount <= 0 || itemTenureYears <= 0) {
      onNotify(
        isMr
          ? 'कृपया ड्रॉपडाऊनमधून वैध फंड / ETF शोधा व रक्कम-मुदत भरा.'
          : 'Please search & select a valid fund/ETF and enter amount & tenure.'
      );
      return;
    }

    const projection =
      itemInvType === 'sip'
        ? calcSipFutureValue(itemAmount, itemReturnPct, itemTenureYears)
        : calcLumpsumFutureValue(itemAmount, itemReturnPct, itemTenureYears);

    const newItem: MfQuotationItem = {
      id: `QI-${Date.now()}-${Math.floor(Math.random() * 99)}`,
      schemeName: scheme.schemeName,
      amcName: scheme.amcName,
      assetClass: scheme.assetClass as MfAssetClass,
      investmentType: itemInvType,
      amount: itemAmount,
      expectedReturnPct: itemReturnPct,
      tenureYears: itemTenureYears,
      projectedInvested: projection.invested,
      projectedValue: projection.totalValue,
      isEtf: scheme.isEtf,
      etfSymbol: scheme.etfSymbol
    };

    setItems(prev => [...prev, newItem]);
    setPosterItemId('COMPARE');
    setPickSchemeId('');
    setSchemeSearchQuery('');
    setIsSchemeDropdownOpen(false);
  };

  const handleRemoveItem = (id: string) => {
    setItems(prev => prev.filter(it => it.id !== id));
  };

  const handleSaveQuotation = () => {
    if (!clientName.trim() || items.length === 0) {
      onNotify(isMr ? 'ग्राहकाचे नाव व किमान १ योजना कोटेशनमध्ये असणे आवश्यक आहे.' : 'Client name and at least 1 fund are required.');
      return;
    }

    const qtn: MfQuotation = {
      id: editingId || `QTN-${Date.now().toString().slice(-4)}`,
      quoteNumber: quoteNumber.trim() || `QTN-${Date.now().toString().slice(-4)}`,
      createdAt: todayStr,
      validUntil,
      clientId: selectedClientId !== 'WALK_IN' ? selectedClientId : undefined,
      clientName: clientName.trim(),
      clientMobile: clientMobile.trim() || '-',
      clientCity: clientCity.trim() || 'तुळजापूर',
      title: title.trim() || (isMr ? 'गुंतवणूक कोटेशन' : 'Investment Quotation'),
      notes: notes.trim(),
      items,
      ...totals,
      status: 'sent'
    };

    setState(prev => {
      const exists = prev.quotations.some(x => x.id === qtn.id);
      return {
        ...prev,
        quotations: exists
          ? prev.quotations.map(x => (x.id === qtn.id ? qtn : x))
          : [qtn, ...prev.quotations]
      };
    });

    setEditingId(qtn.id);
    onNotify(isMr ? `कोटेशन '${qtn.quoteNumber}' जतन झाले!` : `Quotation '${qtn.quoteNumber}' saved!`);
  };

  const handleStartNewQuote = () => {
    setEditingId(null);
    setSelectedClientId('WALK_IN');
    setClientName('');
    setClientMobile('');
    setClientCity('');
    setNotes('');
    setQuoteNumber(`QTN-${new Date().getFullYear()}-${String(state.quotations.length + 1).padStart(3, '0')}`);
    setItems([]);
    setPosterItemId('COMPARE');
    setPickSchemeId('');
    setSchemeSearchQuery('');
    setIsSchemeDropdownOpen(false);
    onNotify(isMr ? 'नवीन कोटेशन तयार करण्यासाठी सज्ज.' : 'Started fresh quotation draft.');
  };

  const handleLoadQuote = (q: MfQuotation) => {
    setEditingId(q.id);
    setQuoteNumber(q.quoteNumber);
    setSelectedClientId(q.clientId || 'WALK_IN');
    setClientName(q.clientName);
    setClientMobile(q.clientMobile);
    setClientCity(q.clientCity);
    setTitle(q.title);
    setValidUntil(q.validUntil);
    setNotes(q.notes);
    setItems(q.items);
    onNotify(isMr ? `कोटेशन '${q.quoteNumber}' लोड केले.` : `Loaded ${q.quoteNumber}`);
  };

  const handleUpdateQuoteStatus = (id: string, status: MfQuotationStatus) => {
    setState(prev => ({
      ...prev,
      quotations: prev.quotations.map(q => (q.id === id ? { ...q, status } : q))
    }));
  };

  const handleDeleteQuote = (id: string) => {
    setState(prev => ({
      ...prev,
      quotations: prev.quotations.filter(q => q.id !== id)
    }));
    if (editingId === id) setEditingId(null);
    onNotify(isMr ? 'कोटेशन काढून टाकले.' : 'Quotation deleted.');
  };

  const handleExportPdf = async () => {
    if (!printRef.current) return;
    setExporting(true);
    try {
      await exportElementToA4Pdf(
        printRef.current,
        `${quoteNumber || 'MF_Quotation'}_${(clientName || 'Client').replace(/\s+/g, '_')}.pdf`,
        { multiPage: true, marginMm: 8 }
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Builder & Live A4 Sheet Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Quotation Builder Form */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4 no-print">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="text-xs font-extrabold text-[#002a54] uppercase tracking-wider">
              {isMr ? 'कोटेशन तयार करा (Quote Builder)' : 'Quotation Builder'}
            </div>
            <button
              type="button"
              onClick={handleStartNewQuote}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#002a54] hover:underline cursor-pointer"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              <span>{isMr ? 'नवीन कोटेशन' : 'New Draft'}</span>
            </button>
          </div>

          {/* Client / Prospect Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {isMr ? 'नोंदणीकृत ग्राहक निवडा किंवा नवीन नाव भरा' : 'Select Existing Client or Walk-in'}
              </label>
              <select
                value={selectedClientId}
                onChange={e => handleSelectClientDropdown(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-semibold"
              >
                <option value="WALK_IN">{isMr ? '-- नवीन ग्राहक / Prospect (हाताने भरा) --' : '-- Walk-in / New Prospect --'}</option>
                {state.clients.map(c => (
                  <option key={c.id} value={c.id}>{c.name} ({c.mobile})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'ग्राहक नाव *' : 'Client Name *'}</label>
              <input
                type="text"
                value={clientName}
                onChange={e => setClientName(e.target.value)}
                placeholder={isMr ? 'ग्राहकाचे पूर्ण नाव' : 'Client Full Name'}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'मोबाईल क्र.' : 'Mobile'}</label>
              <input
                type="tel"
                value={clientMobile}
                onChange={e => setClientMobile(e.target.value)}
                placeholder="98xxxxxxxx"
                className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'कोटेशन क्रमांक' : 'Quote No.'}</label>
              <input
                type="text"
                value={quoteNumber}
                onChange={e => setQuoteNumber(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono font-bold bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'वैधता तारीख' : 'Valid Until'}</label>
              <input
                type="date"
                value={validUntil}
                onChange={e => setValidUntil(e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'प्रस्ताव विषय (Title)' : 'Proposal Title'}</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Add Mutual Fund / ETF to Quotation (Auto-Search Combobox) */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5 text-xs">
            <div className="font-bold text-slate-800">
              {isMr ? '+ कोटेशनमध्ये फंड किंवा ETF जोडा' : '+ Add Mutual Fund / ETF to Quote'}
            </div>

            <div ref={schemeDropdownRef} className="relative">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={schemeSearchQuery}
                  onFocus={() => setIsSchemeDropdownOpen(true)}
                  onChange={e => {
                    setSchemeSearchQuery(e.target.value);
                    setIsSchemeDropdownOpen(true);
                    if (pickSchemeId) setPickSchemeId('');
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Escape') setIsSchemeDropdownOpen(false);
                  }}
                  placeholder={isMr ? 'फंड किंवा ETF चे नाव टाईप करून शोधा (उदा. SBI Contra, Nifty, Small Cap)...' : 'Type to search Mutual Fund or ETF...'}
                  className="w-full pl-8 pr-12 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#002a54] focus:bg-white"
                />
                <div className="absolute right-1.5 flex items-center gap-0.5">
                  {(schemeSearchQuery || pickSchemeId) && (
                    <button
                      type="button"
                      onClick={handleClearSchemeSearch}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title={isMr ? 'साफ करा' : 'Clear'}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsSchemeDropdownOpen(o => !o)}
                    className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                    title={isMr ? 'यादी उघडा' : 'Toggle list'}
                  >
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isSchemeDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>

              {isSchemeDropdownOpen && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-xl max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {filteredSchemes.length === 0 ? (
                    <div className="px-3 py-4 text-center text-[11px] text-slate-500">
                      {isMr ? 'जुळणारा फंड किंवा ETF सापडला नाही.' : 'No matching fund or ETF found.'}
                    </div>
                  ) : (
                    filteredSchemes.map(s => {
                      const isPicked = s.id === pickSchemeId;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handlePickSchemeChange(s)}
                          className={`w-full text-left px-3 py-2 hover:bg-sky-50 transition cursor-pointer flex items-center justify-between gap-2 ${
                            isPicked ? 'bg-sky-50 border-l-4 border-[#002a54]' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-900 truncate">
                              {s.schemeName}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              <span className={`font-semibold ${s.isEtf ? 'text-amber-700' : 'text-[#002a54]'}`}>
                                {s.isEtf ? `ETF · ${s.etfSymbol}` : s.subCategory}
                              </span>
                              {' · '}
                              {s.amcName}
                            </div>
                          </div>
                          <div className="text-right shrink-0 font-mono text-[10px]">
                            <div className="font-extrabold text-emerald-700">3Y: {s.cagr3Y}%</div>
                            <div className="text-slate-400">5Y: {s.cagr5Y}%</div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{isMr ? 'प्रकार' : 'Mode'}</label>
                <select
                  value={itemInvType}
                  onChange={e => setItemInvType(e.target.value as MfInvestmentType)}
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
                >
                  <option value="sip">SIP (मासिक)</option>
                  <option value="lumpsum">Lumpsum (एकत्रित)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{isMr ? 'रक्कम (₹)' : 'Amount (₹)'}</label>
                <input
                  type="number"
                  min={100}
                  step={500}
                  value={itemAmount}
                  onChange={e => setItemAmount(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{isMr ? 'अपेक्षित दर %' : 'Return %'}</label>
                <input
                  type="number"
                  step={0.5}
                  min={3}
                  max={25}
                  value={itemReturnPct}
                  onChange={e => setItemReturnPct(Number(e.target.value))}
                  className="w-full px-2 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{isMr ? 'मुदत (वर्षे)' : 'Years'}</label>
                <input
                  type="number"
                  min={1}
                  max={35}
                  value={itemTenureYears}
                  onChange={e => setItemTenureYears(Math.max(1, Number(e.target.value)))}
                  className="w-full px-2 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddBasketItem}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#003a70] text-white font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-300" />
              <span>{isMr ? 'प्रस्तावात समाविष्ट करा' : 'Add to Quotation'}</span>
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'सल्लागार टीप (Advisor Notes)' : 'Advisor Notes'}</label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder={isMr ? 'उदा. दीर्घकालीन आर्थिक ध्येयासाठी संतुलित SIP नियोजन...' : 'Optional advisor recommendation note...'}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="button"
            onClick={handleSaveQuotation}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isMr ? 'कोटेशन जतन करा (Save Quotation)' : 'Save Quotation'}</span>
          </button>
        </div>

        {/* Right: Formal A4 Quotation Preview + Print / PDF */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ['both', isMr ? 'पोस्टर + A4 प्रस्ताव' : 'Poster + Proposal'],
                ['poster', isMr ? 'फक्त व्हिज्युअल पोस्टर' : 'Visual Poster Only'],
                ['standard', isMr ? 'मानक प्रस्ताव' : 'Standard Only']
              ] as const).map(([mKey, mLabel]) => (
                <button
                  key={mKey}
                  type="button"
                  onClick={() => setPreviewMode(mKey)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                    previewMode === mKey
                      ? 'bg-[#002a54] text-white border-[#002a54]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {mLabel}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => tryNativePrintDialog()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold border border-slate-300 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isMr ? 'प्रिंट करा' : 'Print'}</span>
              </button>
              <button
                type="button"
                disabled={exporting || chartItems.length === 0}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-amber-300" />
                <span>{exporting ? (isMr ? 'PDF तयार...' : 'Exporting...') : (isMr ? 'A4 PDF डाउनलोड' : 'Download A4 PDF')}</span>
              </button>
            </div>
          </div>

          {/* Printable A4 Sheet */}
          <div ref={printRef} className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 space-y-5">
            {/* Visual Journey & Drawdown Infographic Poster */}
            {(previewMode === 'both' || previewMode === 'poster') && (
              <div className="space-y-2.5">
                {chartItems.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 no-print bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2">
                    <span className="text-[11px] font-bold text-slate-600 mr-1">
                      {isMr ? 'पोस्टर मोड:' : 'Poster View:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPosterItemId('COMPARE')}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold border cursor-pointer ${
                        isComparePosterActive
                          ? 'bg-[#002a54] text-amber-300 border-[#002a54]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {isMr ? `★ सर्व फंडांची तुलना (${chartItems.length}) · SIP व Lumpsum` : `★ Compare All (${chartItems.length}) · SIP & Lumpsum`}
                    </button>
                    {chartItems.map((it, idx) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setPosterItemId(it.id)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer max-w-[170px] truncate ${
                          !isComparePosterActive && posterTargetItem?.id === it.id
                            ? 'bg-[#002a54] text-amber-300 border-[#002a54]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {idx + 1}. {it.schemeName}
                      </button>
                    ))}
                  </div>
                )}

                {isComparePosterActive ? (
                  <MutualFundComparisonPosters
                    items={chartItems}
                    allSchemes={allAvailableSchemes}
                    advisorConfig={state.advisorConfig}
                    quoteNumber={quoteNumber}
                    clientName={clientName}
                    defaultSipAmount={
                      chartItems.find(c => c.investmentType === 'sip')?.amount || itemAmount || 5000
                    }
                    defaultLumpsumAmount={lumpsumPosterAmount}
                    onChangeLumpsumAmount={setLumpsumPosterAmount}
                    lang={lang}
                  />
                ) : posterTargetItem && sipPosterItem && lumpsumPosterItem ? (
                  <div className="space-y-5">
                    {/* Poster 1: Monthly SIP Visual Journey */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#002a54]">
                          {isMr
                            ? `१) मासिक SIP व्हिज्युअल जर्नी कोटेशन (${formatInr(sipPosterItem.amount)}/महिना)`
                            : `1) Monthly SIP Visual Journey Quotation (${formatInr(sipPosterItem.amount)}/mo)`}
                        </span>
                      </div>
                      <MutualFundInfographicPoster
                        item={sipPosterItem}
                        schemeMeta={posterSchemeMeta}
                        advisorConfig={state.advisorConfig}
                        quoteNumber={quoteNumber}
                        clientName={clientName}
                        posterBadge={
                          isMr
                            ? `पोस्टर १ · मासिक SIP (${formatInr(sipPosterItem.amount)}/महिना)`
                            : `POSTER 1 · MONTHLY SIP (${formatInr(sipPosterItem.amount)}/mo)`
                        }
                        lang={lang}
                      />
                    </div>

                    {/* Poster 2: Lumpsum Visual Journey (Default ₹1,00,000) */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#002a54]">
                          {isMr
                            ? `२) एकत्रित (Lumpsum) व्हिज्युअल जर्नी कोटेशन (${formatInr(lumpsumPosterItem.amount)})`
                            : `2) One-Time Lumpsum Visual Journey Quotation (${formatInr(lumpsumPosterItem.amount)})`}
                        </span>
                        {posterTargetItem.investmentType === 'sip' && (
                          <div className="flex items-center gap-1 no-print">
                            <span className="text-[10px] font-bold text-slate-500">
                              {isMr ? 'Lumpsum रक्कम:' : 'Lumpsum:'}
                            </span>
                            {[100000, 500000, 1000000].map(amt => (
                              <button
                                key={amt}
                                type="button"
                                onClick={() => setLumpsumPosterAmount(amt)}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                                  lumpsumPosterAmount === amt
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
                      <MutualFundInfographicPoster
                        item={lumpsumPosterItem}
                        schemeMeta={posterSchemeMeta}
                        advisorConfig={state.advisorConfig}
                        quoteNumber={quoteNumber}
                        clientName={clientName}
                        posterBadge={
                          isMr
                            ? `पोस्टर २ · एकत्रित LUMPSUM (${formatInr(lumpsumPosterItem.amount)})`
                            : `POSTER 2 · ONE-TIME LUMPSUM (${formatInr(lumpsumPosterItem.amount)})`
                        }
                        lang={lang}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center bg-slate-50/70 space-y-1.5">
                    <div className="text-sm font-extrabold text-[#002a54]">
                      {isMr
                        ? 'फंड निवडताच येथे संपूर्ण व्हिज्युअल जर्नी कोटेशन पोस्टर तयार होईल'
                        : 'Select any Mutual Fund or ETF to generate the Visual Journey Poster'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {isMr
                        ? 'सुरुवात NAV, मिळालेले युनिट्स, ऐतिहासिक वाढ, प्रमुख घसरणी (Drawdowns) आणि रिकव्हरी कालावधी आपोआप दिसेल.'
                        : 'Shows Starting NAV, Units Allotted, Milestone Growth, Major Drawdowns & Recovery Time.'}
                    </div>
                  </div>
                )}
              </div>
            )}

            {previewMode !== 'poster' && (
              <>
            {/* Branded Letterhead */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#002a54] pb-3.5">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {state.advisorConfig.branchName}
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-[#002a54] mt-0.5">
                  {title || (isMr ? 'म्युच्युअल फंड व ETF गुंतवणूक कोटेशन' : 'Investment Quotation')}
                </h3>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {isMr ? 'सल्लागार' : 'Advisor'}: <b>{state.advisorConfig.advisorName}</b> · {state.advisorConfig.arnCode} · EUIN: {state.advisorConfig.euinCode}
                </div>
              </div>
              <div className="text-right text-[11px] font-mono text-slate-700 space-y-0.5">
                <div className="font-extrabold text-[#002a54] text-xs">{quoteNumber}</div>
                <div>{isMr ? 'दिनांक' : 'Date'}: {todayStr}</div>
                <div>{isMr ? 'वैधता' : 'Valid'}: {validUntil}</div>
              </div>
            </div>

            {/* Client Strip */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-slate-500">{isMr ? 'प्रस्तावित गुंतवणूकदार:' : 'Prepared For:'}</span>{' '}
                <strong className="text-slate-900">{clientName || (isMr ? 'ग्राहक नाव भरा' : 'Enter Client Name')}</strong>
              </div>
              <div className="font-mono text-[11px] text-slate-600">
                {clientMobile || '—'} · {clientCity || '—'}
              </div>
            </div>

            {/* Proposed Funds Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-[11px]">
                <thead className="bg-[#002a54] text-white">
                  <tr>
                    <th className="text-left px-2.5 py-2">{isMr ? 'प्रस्तावित फंड / ETF' : 'Proposed Fund / ETF'}</th>
                    <th className="text-left px-2 py-2">{isMr ? 'प्रकार' : 'Mode'}</th>
                    <th className="text-right px-2 py-2">{isMr ? 'रक्कम (₹)' : 'Amount'}</th>
                    <th className="text-right px-2 py-2">{isMr ? 'दर / मुदत' : 'Rate / Yrs'}</th>
                    <th className="text-right px-2 py-2">{isMr ? 'एकूण गुंतवणूक' : 'Outflow'}</th>
                    <th className="text-right px-2.5 py-2">{isMr ? 'अंदाजित मूल्य' : 'Est. Value'}</th>
                    <th className="px-1.5 py-2 no-print" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                        {isMr ? 'डाव्या बाजूने फंड किंवा ETF निवडून प्रस्तावात जोडा.' : 'Add Mutual Funds or ETFs from the left builder.'}
                      </td>
                    </tr>
                  ) : (
                    items.map(it => (
                      <tr key={it.id} className="hover:bg-slate-50">
                        <td className="px-2.5 py-2">
                          <div className="font-bold text-slate-900">
                            {it.schemeName}
                            {it.etfSymbol && (
                              <span className="ml-1.5 font-mono text-[10px] text-[#002a54]">[{it.etfSymbol}]</span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500">{it.amcName} · {it.assetClass.toUpperCase()}</div>
                        </td>
                        <td className="px-2 py-2 font-bold uppercase text-slate-700">{it.investmentType}</td>
                        <td className="px-2 py-2 text-right font-mono tabular-nums font-bold">
                          {formatInr(it.amount)}{it.investmentType === 'sip' ? '/m' : ''}
                        </td>
                        <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600">
                          {it.expectedReturnPct}% · {it.tenureYears}Y
                        </td>
                        <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-700">
                          {formatInr(it.projectedInvested)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums font-extrabold text-emerald-700">
                          {formatInr(it.projectedValue)}
                        </td>
                        <td className="px-1.5 py-2 text-right no-print">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(it.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title={isMr ? 'काढून टाका' : 'Remove'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-[10px] font-bold text-slate-500">{isMr ? 'मासिक SIP' : 'Monthly SIP'}</div>
                <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">{formatInr(totals.totalMonthlySip)}</div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-[10px] font-bold text-slate-500">{isMr ? 'एकत्रित Lumpsum' : 'One-Time Lumpsum'}</div>
                <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">{formatInr(totals.totalLumpsum)}</div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-[10px] font-bold text-slate-500">{isMr ? 'अंदाजित नफा (Gain)' : 'Estimated Gain'}</div>
                <div className="text-sm font-extrabold font-mono tabular-nums text-emerald-700 mt-0.5">+{formatInrLakhs(estimatedGain)}</div>
              </div>
              <div className="p-2.5 bg-[#002a54] text-white rounded-lg">
                <div className="text-[10px] font-bold text-sky-200">{isMr ? 'एकूण संभाव्य निधी' : 'Projected Corpus'}</div>
                <div className="text-sm font-extrabold font-mono tabular-nums text-amber-300 mt-0.5">{formatInrLakhs(totals.totalProjectedMaturity)}</div>
              </div>
            </div>

            {/* 2 Graphs: Past 5Y Returns & Future 5/10/15/20/25Y Projections */}
            <MutualFundQuotationCharts
              items={chartItems}
              isDraftPreview={items.length === 0}
              lang={lang}
            />

            {notes && (
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-[11px] text-slate-800">
                <b>{isMr ? 'टीप:' : 'Note:'}</b> {notes}
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
              <span>
                {isMr
                  ? 'टीप: वरील अंदाजित परतावा केवळ उदाहरणात्मक आहे. म्युच्युअल फंड व ETF गुंतवणूक बाजार जोखमीच्या अधीन आहे.'
                  : 'Disclaimer: Projected returns are illustrative only. Mutual Fund & ETF investments are subject to market risks.'}
              </span>
              <span className="font-bold text-slate-700">
                {state.advisorConfig.advisorName} ({state.advisorConfig.arnCode})
              </span>
            </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Saved Quotations Register */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1.5">
            <FileCheck2 className="w-4 h-4 text-[#002a54]" />
            <span>{isMr ? `जतन केलेली कोटेशन्स (${state.quotations.length})` : `Saved Quotations (${state.quotations.length})`}</span>
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left px-3 py-2 font-bold">{isMr ? 'क्र. / दिनांक' : 'Quote / Date'}</th>
                <th className="text-left px-3 py-2 font-bold">{isMr ? 'ग्राहक व प्रस्ताव' : 'Client & Title'}</th>
                <th className="text-right px-3 py-2 font-bold">{isMr ? 'मासिक SIP' : 'Monthly SIP'}</th>
                <th className="text-right px-3 py-2 font-bold">{isMr ? 'Lumpsum' : 'Lumpsum'}</th>
                <th className="text-right px-3 py-2 font-bold">{isMr ? 'अंदाजित निधी' : 'Projected Corpus'}</th>
                <th className="text-left px-3 py-2 font-bold">{isMr ? 'स्थिती' : 'Status'}</th>
                <th className="text-right px-3 py-2 font-bold">{isMr ? 'कृती' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.quotations.map(q => (
                <tr key={q.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono">
                    <div className="font-bold text-[#002a54]">{q.quoteNumber}</div>
                    <div className="text-[10px] text-slate-500">{q.createdAt}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-slate-900">{q.clientName} ({q.clientMobile})</div>
                    <div className="text-[11px] text-slate-500 line-clamp-1">{q.title} · {q.items.length} {isMr ? 'फंड' : 'funds'}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold">{formatInr(q.totalMonthlySip)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatInr(q.totalLumpsum)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-extrabold text-emerald-700">
                    {formatInrLakhs(q.totalProjectedMaturity)}
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={q.status}
                      onChange={e => handleUpdateQuoteStatus(q.id, e.target.value as MfQuotationStatus)}
                      className={`text-[11px] font-bold px-2 py-1 rounded border cursor-pointer ${
                        q.status === 'accepted'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : q.status === 'sent'
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <option value="draft">{isMr ? 'मसुदा (Draft)' : 'Draft'}</option>
                      <option value="sent">{isMr ? 'पाठवले (Sent)' : 'Sent'}</option>
                      <option value="accepted">{isMr ? 'मंजूर (Accepted)' : 'Accepted'}</option>
                    </select>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleLoadQuote(q)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#002a54] hover:bg-[#003a70] text-white text-[11px] font-bold rounded cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3 text-amber-300" />
                        <span>{isMr ? 'उघडा' : 'Open'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuote(q.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title={isMr ? 'काढून टाका' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
