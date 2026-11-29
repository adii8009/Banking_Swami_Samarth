import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  MfToolkitState,
  MfClient,
  MfInvestment,
  MfCommissionEntry,
  MfFinancialGoal,
  MfCrmTask,
  MfComplianceRecord,
  MfResearchScheme,
  MfAssetClass,
  MfRiskProfile,
  MfKycStatus,
  MfInvestmentStatus
} from '../types/mutualFund';
import {
  MF_RESEARCH_SCHEMES,
  BULK_FUND_TEMPLATE_ROWS,
  parseBulkFundsFromRows,
  BulkFundParseResult,
  computeClientPortfolioStats,
  calcGoalSipRequirement,
  computeComplianceScore,
  buildMfHoldingsCsv,
  formatInr,
  formatInrLakhs
} from '../utils/mutualFundUtils';
import { exportElementToA4Pdf, tryNativePrintDialog } from '../utils/printHelper';
import { AiStockFundResearchBox } from './AiStockFundResearchBox';
import {
  UserPlus,
  Search,
  Trash2,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  StopCircle,
  Plus,
  Download,
  Printer,
  FileSpreadsheet,
  ArrowRightLeft,
  Star,
  AlertTriangle,
  ShieldCheck,
  Upload,
  X
} from 'lucide-react';

interface PanelCommonProps {
  state: MfToolkitState;
  setState: React.Dispatch<React.SetStateAction<MfToolkitState>>;
  lang: 'mr' | 'en';
  onNotify: (msg: string) => void;
}

// ---------------------------------------------------------------------------
// 1. CLIENT ONBOARDING & KYC
// ---------------------------------------------------------------------------
export const ClientOnboardingPanel: React.FC<PanelCommonProps> = ({ state, setState, lang, onNotify }) => {
  const isMr = lang === 'mr';
  const [search, setSearch] = useState('');
  const [kycFilter, setKycFilter] = useState<'all' | MfKycStatus>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [pan, setPan] = useState('');
  const [aadhaarLast4, setAadhaarLast4] = useState('');
  const [city, setCity] = useState('तुळजापूर');
  const [bankName, setBankName] = useState('SBI तुळजापूर');
  const [accountLast4, setAccountLast4] = useState('');
  const [ifsc, setIfsc] = useState('SBIN0000493');
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('पत्नी');
  const [riskProfile, setRiskProfile] = useState<MfRiskProfile>('moderate');
  const [kycStatus, setKycStatus] = useState<MfKycStatus>('verified');

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.clients.filter(c => {
      if (kycFilter !== 'all' && c.kycStatus !== kycFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.mobile.includes(q) ||
        c.pan.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      );
    });
  }, [state.clients, search, kycFilter]);

  const handleAddClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^\d{10}$/.test(mobile.trim())) {
      onNotify(isMr ? 'कृपया पूर्ण नाव व १० अंकी मोबाईल नंबर भरा.' : 'Enter valid name and 10-digit mobile.');
      return;
    }
    const newId = `MFC-${100 + state.clients.length + Math.floor(Math.random() * 90 + 10)}`;
    const newClient: MfClient = {
      id: newId,
      name: name.trim(),
      mobile: mobile.trim(),
      email: '',
      pan: pan.trim().toUpperCase() || 'PENDINGPAN',
      aadhaarLast4: aadhaarLast4.trim().slice(-4) || '0000',
      city: city.trim() || 'तुळजापूर',
      bankName: bankName.trim() || 'SBI',
      accountLast4: accountLast4.trim().slice(-4) || '0000',
      ifsc: ifsc.trim().toUpperCase() || 'SBIN0000493',
      nomineeName: nomineeName.trim() || 'नॉमिनी अद्ययावत करा',
      nomineeRelation: nomineeRelation.trim() || 'कुटुंब',
      riskProfile,
      kycStatus,
      onboardedAt: new Date().toISOString().slice(0, 10)
    };
    const defaultCompliance: MfComplianceRecord = {
      clientId: newId,
      panAadhaarLinked: true,
      ckycValidated: kycStatus === 'verified',
      fatcaDeclared: kycStatus === 'verified',
      nomineeRegistered: Boolean(nomineeName.trim()),
      riskProfileValid: true,
      bankMandateActive: Boolean(accountLast4.trim()),
      lastAuditedDate: new Date().toISOString().slice(0, 10)
    };
    setState(prev => ({
      ...prev,
      clients: [newClient, ...prev.clients],
      compliance: { ...prev.compliance, [newId]: defaultCompliance }
    }));
    setName('');
    setMobile('');
    setPan('');
    setAadhaarLast4('');
    setAccountLast4('');
    setNomineeName('');
    setShowAddForm(false);
    onNotify(isMr ? `ग्राहक '${newClient.name}' KYC नोंदणीसह जोडले गेले!` : `Client '${newClient.name}' onboarded!`);
  };

  const handleUpdateKyc = (clientId: string, nextStatus: MfKycStatus) => {
    setState(prev => ({
      ...prev,
      clients: prev.clients.map(c => (c.id === clientId ? { ...c, kycStatus: nextStatus } : c))
    }));
    onNotify(isMr ? 'KYC स्थिती अद्ययावत केली.' : 'KYC status updated.');
  };

  const handleDeleteClient = (clientId: string) => {
    setState(prev => ({
      ...prev,
      clients: prev.clients.filter(c => c.id !== clientId),
      investments: prev.investments.filter(i => i.clientId !== clientId),
      goals: prev.goals.filter(g => g.clientId !== clientId),
      crmTasks: prev.crmTasks.filter(t => t.clientId !== clientId)
    }));
    onNotify(isMr ? 'ग्राहक नोंद काढून टाकली.' : 'Client removed.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={isMr ? 'नाव, मोबाईल किंवा PAN शोधा...' : 'Search name, mobile, PAN...'}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
          {(['all', 'verified', 'in_progress', 'pending'] as const).map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setKycFilter(st)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                kycFilter === st
                  ? 'bg-[#002a54] text-white border-[#002a54]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {st === 'all'
                ? isMr ? 'सर्व' : 'All'
                : st === 'verified'
                  ? isMr ? 'KYC पूर्ण' : 'Verified'
                  : st === 'in_progress'
                    ? isMr ? 'प्रक्रियेत' : 'In Progress'
                    : isMr ? 'प्रलंबित' : 'Pending'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(v => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5 text-amber-300" />
          <span>{showAddForm ? (isMr ? 'फॉर्म बंद करा' : 'Close Form') : (isMr ? '+ नवीन ग्राहक व KYC नोंदवा' : '+ Onboard Client')}</span>
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleAddClient} className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder={isMr ? 'ग्राहकाचे पूर्ण नाव *' : 'Client Full Name *'}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="tel"
            required
            maxLength={10}
            value={mobile}
            onChange={e => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder={isMr ? '१० अंकी मोबाईल *' : '10-digit Mobile *'}
            className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            maxLength={10}
            value={pan}
            onChange={e => setPan(e.target.value.toUpperCase())}
            placeholder={isMr ? 'PAN क्रमांक (ABCDE1234F)' : 'PAN Number'}
            className="px-3 py-2 text-xs font-mono uppercase bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            maxLength={4}
            value={aadhaarLast4}
            onChange={e => setAadhaarLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder={isMr ? 'आधार शेवटचे ४ अंक' : 'Aadhaar Last 4 Digits'}
            className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={city}
            onChange={e => setCity(e.target.value)}
            placeholder={isMr ? 'शहर / गाव' : 'City / Village'}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={bankName}
            onChange={e => setBankName(e.target.value)}
            placeholder={isMr ? 'बँक नाव' : 'Bank Name'}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            maxLength={4}
            value={accountLast4}
            onChange={e => setAccountLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder={isMr ? 'खाते शेवटचे ४ अंक' : 'Bank A/c Last 4'}
            className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={ifsc}
            onChange={e => setIfsc(e.target.value.toUpperCase())}
            placeholder="IFSC Code"
            className="px-3 py-2 text-xs font-mono uppercase bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={nomineeName}
            onChange={e => setNomineeName(e.target.value)}
            placeholder={isMr ? 'वारसदार (Nominee) नाव' : 'Nominee Name'}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={nomineeRelation}
            onChange={e => setNomineeRelation(e.target.value)}
            placeholder={isMr ? 'नाते (पत्नी/पुत्र)' : 'Relation'}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <select
            value={riskProfile}
            onChange={e => setRiskProfile(e.target.value as MfRiskProfile)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="conservative">{isMr ? 'सुरक्षित (Conservative)' : 'Conservative'}</option>
            <option value="moderate">{isMr ? 'संतुलित (Moderate)' : 'Moderate'}</option>
            <option value="aggressive">{isMr ? 'वाढीव (Aggressive)' : 'Aggressive'}</option>
          </select>
          <select
            value={kycStatus}
            onChange={e => setKycStatus(e.target.value as MfKycStatus)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="verified">{isMr ? 'KYC पूर्ण (Verified)' : 'KYC Verified'}</option>
            <option value="in_progress">{isMr ? 'KYC प्रक्रियेत' : 'KYC In Progress'}</option>
            <option value="pending">{isMr ? 'KYC प्रलंबित' : 'KYC Pending'}</option>
          </select>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              {isMr ? 'ग्राहक जतन करा' : 'Save Client'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
            <tr>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'ग्राहक व शहर' : 'Client'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'मोबाईल / PAN' : 'Mobile / PAN'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'बँक / वारसदार' : 'Bank / Nominee'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'जोखीम स्तर' : 'Risk'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'KYC स्थिती' : 'KYC Status'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'एकूण मूल्य' : 'Portfolio'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'कृती' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredClients.map(client => {
              const stats = computeClientPortfolioStats(client, state.investments);
              return (
                <tr key={client.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-slate-900">{client.name}</div>
                    <div className="text-[11px] text-slate-500">{client.id} · {client.city}</div>
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-[11px]">
                    <div className="font-bold text-slate-800">{client.mobile}</div>
                    <div className="text-slate-500">PAN: {client.pan}</div>
                  </td>
                  <td className="px-3 py-2.5 text-[11px]">
                    <div className="text-slate-800 font-semibold">{client.bankName} · ****{client.accountLast4}</div>
                    <div className="text-slate-500">{isMr ? 'वारसदार' : 'Nominee'}: {client.nomineeName}</div>
                  </td>
                  <td className="px-3 py-2.5 text-[11px] font-bold text-slate-700 capitalize">
                    {client.riskProfile === 'aggressive'
                      ? isMr ? 'वाढीव (Aggressive)' : 'Aggressive'
                      : client.riskProfile === 'moderate'
                        ? isMr ? 'संतुलित (Moderate)' : 'Moderate'
                        : isMr ? 'सुरक्षित (Conservative)' : 'Conservative'}
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={client.kycStatus}
                      onChange={e => handleUpdateKyc(client.id, e.target.value as MfKycStatus)}
                      className={`text-[11px] font-bold px-2 py-1 rounded border cursor-pointer ${
                        client.kycStatus === 'verified'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : client.kycStatus === 'in_progress'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      <option value="verified">{isMr ? 'KYC पूर्ण' : 'Verified'}</option>
                      <option value="in_progress">{isMr ? 'प्रक्रियेत' : 'In Progress'}</option>
                      <option value="pending">{isMr ? 'प्रलंबित' : 'Pending'}</option>
                    </select>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                    {formatInr(stats.totalValue)}
                    <div className="text-[10px] font-normal text-slate-500">{stats.activeSipsCount} SIP</div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteClient(client.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title={isMr ? 'काढून टाका' : 'Remove'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. SIP & INVESTMENT TRACKING
// ---------------------------------------------------------------------------
export const SipTrackingPanel: React.FC<
  PanelCommonProps & { prefillScheme?: MfResearchScheme | null; onClearPrefill?: () => void }
> = ({ state, setState, lang, onNotify, prefillScheme, onClearPrefill }) => {
  const isMr = lang === 'mr';
  const [filterType, setFilterType] = useState<'all' | 'sip' | 'lumpsum' | 'equity' | 'debt' | 'others'>('all');
  const [showAdd, setShowAdd] = useState(Boolean(prefillScheme));

  const [clientId, setClientId] = useState(state.clients[0]?.id || '');
  const [schemeName, setSchemeName] = useState(prefillScheme?.schemeName || MF_RESEARCH_SCHEMES[0].schemeName);
  const [amcName, setAmcName] = useState(prefillScheme?.amcName || MF_RESEARCH_SCHEMES[0].amcName);
  const [assetClass, setAssetClass] = useState<MfAssetClass>(prefillScheme?.assetClass || 'equity');
  const [invType, setInvType] = useState<'sip' | 'lumpsum'>('sip');
  const [amount, setAmount] = useState(5000);
  const [sipDay, setSipDay] = useState(5);

  const clientMap = useMemo(() => new Map(state.clients.map(c => [c.id, c])), [state.clients]);

  const rows = useMemo(() => {
    return state.investments.filter(inv => {
      if (filterType === 'sip' && inv.investmentType !== 'sip') return false;
      if (filterType === 'lumpsum' && inv.investmentType !== 'lumpsum') return false;
      if (filterType === 'equity' && inv.assetClass !== 'equity') return false;
      if (filterType === 'debt' && inv.assetClass !== 'debt') return false;
      if (filterType === 'others' && inv.assetClass !== 'others') return false;
      return true;
    });
  }, [state.investments, filterType]);

  const handleSelectPresetScheme = (schemeId: string) => {
    const found = MF_RESEARCH_SCHEMES.find(s => s.id === schemeId);
    if (!found) return;
    setSchemeName(found.schemeName);
    setAmcName(found.amcName);
    setAssetClass(found.assetClass);
  };

  const handleAddInvestment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId || !schemeName.trim() || amount <= 0) {
      onNotify(isMr ? 'ग्राहक, योजना व रक्कम तपासा.' : 'Check client, scheme and amount.');
      return;
    }
    const newInv: MfInvestment = {
      id: `INV-${Date.now().toString().slice(-4)}`,
      clientId,
      folioNumber: String(Math.floor(10000000 + Math.random() * 89999999)),
      amcName: amcName.trim() || 'SBI Mutual Fund',
      schemeName: schemeName.trim(),
      categoryLabel: assetClass.toUpperCase(),
      assetClass,
      investmentType: invType,
      monthlySipAmount: invType === 'sip' ? amount : 0,
      sipDay: invType === 'sip' ? sipDay : 1,
      installmentsPaid: 1,
      investedAmount: amount,
      currentValue: amount,
      status: 'active',
      startDate: new Date().toISOString().slice(0, 10),
      isElssTaxSaver: schemeName.toLowerCase().includes('elss')
    };
    setState(prev => ({
      ...prev,
      investments: [newInv, ...prev.investments]
    }));
    setShowAdd(false);
    onClearPrefill?.();
    onNotify(isMr ? 'नवीन गुंतवणूक / SIP यशस्वीरित्या सुरू झाली!' : 'Investment / SIP started!');
  };

  const handleStatusChange = (invId: string, nextStatus: MfInvestmentStatus) => {
    setState(prev => ({
      ...prev,
      investments: prev.investments.map(i => (i.id === invId ? { ...i, status: nextStatus } : i))
    }));
  };

  const handleRecordInstallment = (invId: string) => {
    setState(prev => ({
      ...prev,
      investments: prev.investments.map(i => {
        if (i.id !== invId) return i;
        const addAmt = i.investmentType === 'sip' ? i.monthlySipAmount : 5000;
        return {
          ...i,
          installmentsPaid: i.installmentsPaid + 1,
          investedAmount: i.investedAmount + addAmt,
          currentValue: i.currentValue + addAmt
        };
      })
    }));
    onNotify(isMr ? 'हप्ता व निधी मूल्य अद्ययावत केले.' : 'Installment recorded.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['all', isMr ? 'सर्व' : 'All'],
            ['sip', 'SIP'],
            ['lumpsum', 'Lumpsum'],
            ['equity', 'Equity'],
            ['debt', 'Debt'],
            ['others', 'Others / Hybrid']
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterType(key)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                filterType === key
                  ? 'bg-[#002a54] text-white border-[#002a54]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(v => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5 text-amber-300" />
          <span>{showAdd ? (isMr ? 'बंद करा' : 'Close') : (isMr ? '+ नवीन SIP / Lumpsum सुरू करा' : '+ New SIP / Lumpsum')}</span>
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAddInvestment} className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'ग्राहक निवडा' : 'Client'}</label>
            <select
              value={clientId}
              onChange={e => setClientId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              {state.clients.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.mobile})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'लोकप्रिय योजना निवडा' : 'Preset Scheme'}</label>
            <select
              onChange={e => handleSelectPresetScheme(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="">{isMr ? '-- यादीतून निवडा --' : '-- Choose Scheme --'}</option>
              {MF_RESEARCH_SCHEMES.map(s => (
                <option key={s.id} value={s.id}>{s.schemeName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'योजनेचे नाव' : 'Scheme Name'}</label>
            <input
              type="text"
              value={schemeName}
              onChange={e => setSchemeName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'प्रकार व वर्ग' : 'Type & Asset'}</label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={invType}
                onChange={e => setInvType(e.target.value as 'sip' | 'lumpsum')}
                className="px-2 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="sip">SIP</option>
                <option value="lumpsum">Lumpsum</option>
              </select>
              <select
                value={assetClass}
                onChange={e => setAssetClass(e.target.value as MfAssetClass)}
                className="px-2 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="equity">Equity</option>
                <option value="debt">Debt</option>
                <option value="others">Others</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'रक्कम (₹)' : 'Amount (₹)'}</label>
            <input
              type="number"
              min={500}
              step={500}
              value={amount}
              onChange={e => setAmount(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'SIP तारीख (१-२८)' : 'SIP Day'}</label>
            <input
              type="number"
              min={1}
              max={28}
              value={sipDay}
              onChange={e => setSipDay(Math.min(28, Math.max(1, Number(e.target.value))))}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2 flex items-end justify-end">
            <button
              type="submit"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              {isMr ? 'गुंतवणूक नोंद जतन करा' : 'Save Investment'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
            <tr>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'ग्राहक / फोलिओ' : 'Client / Folio'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'योजना व प्रकार' : 'Scheme'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'मासिक SIP' : 'Monthly SIP'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'गुंतवलेले' : 'Invested'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'सध्याचे मूल्य' : 'Current Val'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'स्थिती' : 'Status'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'कृती' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(inv => {
              const client = clientMap.get(inv.clientId);
              const gain = inv.currentValue - inv.investedAmount;
              return (
                <tr key={inv.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-slate-900">{client?.name || inv.clientId}</div>
                    <div className="text-[11px] font-mono text-slate-500">Folio: {inv.folioNumber}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-slate-900">{inv.schemeName}</div>
                    <div className="text-[11px] text-slate-500">
                      {inv.amcName} · {inv.assetClass.toUpperCase()} · {inv.investmentType.toUpperCase()}
                      {inv.investmentType === 'sip' && ` (${inv.sipDay} तारीख)`}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                    {inv.investmentType === 'sip' ? formatInr(inv.monthlySipAmount) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatInr(inv.investedAmount)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <div className="font-bold text-slate-900">{formatInr(inv.currentValue)}</div>
                    <div className={`text-[10px] font-bold ${gain >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {gain >= 0 ? '+' : ''}{formatInr(gain)}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-[11px] font-bold">
                    <span className={
                      inv.status === 'active'
                        ? 'text-emerald-700'
                        : inv.status === 'paused'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }>
                      {inv.status === 'active' ? (isMr ? 'सक्रिय' : 'Active') : inv.status === 'paused' ? (isMr ? 'थांबवलेले' : 'Paused') : (isMr ? 'बंद' : 'Stopped')}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleRecordInstallment(inv.id)}
                        className="px-2 py-1 text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded cursor-pointer"
                        title={isMr ? 'नवीन हप्ता जमा नोंदवा' : 'Log Installment'}
                      >
                        +₹
                      </button>
                      {inv.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(inv.id, 'paused')}
                          className="p-1 text-amber-600 hover:bg-amber-50 rounded cursor-pointer"
                          title={isMr ? 'तात्पुरते थांबवा' : 'Pause'}
                        >
                          <PauseCircle className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(inv.id, 'active')}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                          title={isMr ? 'पुन्हा सुरू करा' : 'Resume'}
                        >
                          <PlayCircle className="w-4 h-4" />
                        </button>
                      )}
                      {inv.status !== 'stopped' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(inv.id, 'stopped')}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                          title={isMr ? 'बंद करा' : 'Stop'}
                        >
                          <StopCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. COMMISSION TRACKING
// ---------------------------------------------------------------------------
export const CommissionTrackingPanel: React.FC<PanelCommonProps> = ({ state, setState, lang, onNotify }) => {
  const isMr = lang === 'mr';
  const [amcName, setAmcName] = useState('SBI Mutual Fund');
  const [schemeName, setSchemeName] = useState('');
  const [clientName, setClientName] = useState('');
  const [aumBase, setAumBase] = useState(250000);
  const [ratePercent, setRatePercent] = useState(0.9);
  const [payoutMonth, setPayoutMonth] = useState(new Date().toISOString().slice(0, 7));

  const totals = useMemo(() => {
    const received = state.commissions.filter(c => c.status === 'received').reduce((s, c) => s + c.amount, 0);
    const pending = state.commissions.filter(c => c.status === 'pending').reduce((s, c) => s + c.amount, 0);
    return { received, pending, total: received + pending };
  }, [state.commissions]);

  const handleAddCommission = (e: React.FormEvent) => {
    e.preventDefault();
    const monthlyTrail = Math.round((aumBase * (ratePercent / 100)) / 12);
    const entry: MfCommissionEntry = {
      id: `COM-${Date.now().toString().slice(-4)}`,
      amcName,
      schemeName: schemeName.trim() || `${amcName} Trail Brokerage`,
      clientName: clientName.trim() || 'सर्व पोर्टफोलिओ ग्राहक',
      commissionType: 'trail',
      aumBase,
      ratePercent,
      amount: monthlyTrail > 0 ? monthlyTrail : 500,
      payoutMonth,
      status: 'pending'
    };
    setState(prev => ({ ...prev, commissions: [entry, ...prev.commissions] }));
    setSchemeName('');
    setClientName('');
    onNotify(isMr ? 'नवीन कमिशन नोंद जोडली.' : 'Commission entry added.');
  };

  const toggleStatus = (id: string) => {
    setState(prev => ({
      ...prev,
      commissions: prev.commissions.map(c =>
        c.id === id ? { ...c, status: c.status === 'received' ? 'pending' : 'received' } : c
      )
    }));
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl">
          <div className="text-[11px] font-bold text-emerald-800">{isMr ? 'मिळालेले कमिशन (Received)' : 'Received Commission'}</div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-emerald-950 mt-1">{formatInr(totals.received)}</div>
        </div>
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="text-[11px] font-bold text-amber-800">{isMr ? 'येणे बाकी कमिशन (Pending)' : 'Pending Payout'}</div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-amber-950 mt-1">{formatInr(totals.pending)}</div>
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
          <div className="text-[11px] font-bold text-slate-600">{isMr ? 'एकूण ब्रोकरेज उत्पन्न' : 'Total Brokerage'}</div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-[#002a54] mt-1">{formatInr(totals.total)}</div>
        </div>
      </div>

      <form onSubmit={handleAddCommission} className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-end">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">AMC</label>
          <select value={amcName} onChange={e => setAmcName(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg">
            <option>SBI Mutual Fund</option>
            <option>HDFC Mutual Fund</option>
            <option>ICICI Pru MF</option>
            <option>Parag Parikh MF</option>
            <option>Nippon India MF</option>
            <option>Mirae Asset MF</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'योजना / तपशील' : 'Scheme'}</label>
          <input value={schemeName} onChange={e => setSchemeName(e.target.value)} placeholder={isMr ? 'उदा. Bluechip Trail' : 'Scheme'} className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'AUM आधार (₹)' : 'AUM Base (₹)'}</label>
          <input type="number" step={10000} value={aumBase} onChange={e => setAumBase(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'ट्रेल दर (% p.a.)' : 'Trail Rate %'}</label>
          <input type="number" step={0.05} value={ratePercent} onChange={e => setRatePercent(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'महिना' : 'Month'}</label>
          <input type="month" value={payoutMonth} onChange={e => setPayoutMonth(e.target.value)} className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" />
        </div>
        <button type="submit" className="px-3 py-2 bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold rounded-lg cursor-pointer">
          {isMr ? '+ नोंदवा' : '+ Add Entry'}
        </button>
      </form>

      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
            <tr>
              <th className="text-left px-3 py-2.5 font-bold">AMC / {isMr ? 'योजना' : 'Scheme'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'ग्राहक गट' : 'Clients'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'AUM आधार' : 'AUM Base'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'दर %' : 'Rate %'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'कमिशन (₹)' : 'Payout'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'महिना' : 'Month'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'स्थिती' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.commissions.map(c => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-3 py-2.5">
                  <div className="font-bold text-slate-900">{c.amcName}</div>
                  <div className="text-[11px] text-slate-500">{c.schemeName}</div>
                </td>
                <td className="px-3 py-2.5 text-slate-700">{c.clientName}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatInr(c.aumBase)}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.ratePercent.toFixed(2)}%</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-[#002a54]">{formatInr(c.amount)}</td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600">{c.payoutMonth}</td>
                <td className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleStatus(c.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                      c.status === 'received'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {c.status === 'received' ? (isMr ? 'जमा झाले' : 'Received') : (isMr ? 'प्रलंबित (जमा करा)' : 'Pending')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. PORTFOLIO REVIEW
// ---------------------------------------------------------------------------
export const PortfolioReviewPanel: React.FC<PanelCommonProps & { onOpenReportsForClient: (clientId: string) => void }> = ({
  state,
  lang,
  onOpenReportsForClient
}) => {
  const isMr = lang === 'mr';
  const [selectedClientId, setSelectedClientId] = useState(state.clients[0]?.id || '');
  const client = state.clients.find(c => c.id === selectedClientId) || state.clients[0];

  if (!client) {
    return <div className="text-xs text-slate-500 p-4">{isMr ? 'कोणताही ग्राहक उपलब्ध नाही.' : 'No clients found.'}</div>;
  }

  const stats = computeClientPortfolioStats(client, state.investments);
  const equityDiff = stats.actualMix.equity - stats.targetMix.equity;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
        <div className="flex items-center gap-2.5">
          <label className="text-xs font-bold text-slate-700">{isMr ? 'ग्राहक निवडा:' : 'Select Client:'}</label>
          <select
            value={client.id}
            onChange={e => setSelectedClientId(e.target.value)}
            className="px-3 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-lg"
          >
            {state.clients.map(c => (
              <option key={c.id} value={c.id}>{c.name} ({c.mobile})</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => onOpenReportsForClient(client.id)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 text-amber-300" />
          <span>{isMr ? 'पोर्टफोलिओ स्टेटमेंट PDF काढा' : 'Export Client Statement'}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white border border-slate-200 rounded-xl">
          <div className="text-[11px] font-bold text-slate-500">{isMr ? 'सध्याचे पोर्टफोलिओ मूल्य' : 'Current Value'}</div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-[#002a54] mt-1">{formatInr(stats.totalValue)}</div>
        </div>
        <div className="p-3.5 bg-white border border-slate-200 rounded-xl">
          <div className="text-[11px] font-bold text-slate-500">{isMr ? 'एकूण गुंतवणूक' : 'Total Invested'}</div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-1">{formatInr(stats.totalInvested)}</div>
        </div>
        <div className="p-3.5 bg-white border border-slate-200 rounded-xl">
          <div className="text-[11px] font-bold text-slate-500">{isMr ? 'एकूण नफा व परतावा' : 'Total Gain & Return'}</div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
            +{formatInr(stats.gain)} ({stats.returnPct.toFixed(1)}%)
          </div>
        </div>
        <div className="p-3.5 bg-white border border-slate-200 rounded-xl">
          <div className="text-[11px] font-bold text-slate-500">{isMr ? 'सक्रिय SIP बुक' : 'Active Monthly SIP'}</div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-1">
            {formatInr(stats.monthlySip)} <span className="text-xs font-normal text-slate-500">({stats.activeSipsCount})</span>
          </div>
        </div>
      </div>

      {/* Actual vs Target Asset Allocation */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold text-slate-900">
            {isMr ? 'प्रत्यक्ष विरुद्ध लक्ष्य मालमत्ता विभाजन (Rebalancing Review)' : 'Actual vs Target Asset Allocation'}
          </h4>
          <span className="text-[11px] font-bold text-slate-600">
            {isMr ? 'जोखीम स्तर' : 'Risk Profile'}: <span className="uppercase text-[#002a54]">{client.riskProfile}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {([
            ['Equity', stats.actualMix.equity, stats.targetMix.equity, 'bg-blue-600'],
            ['Debt', stats.actualMix.debt, stats.targetMix.debt, 'bg-emerald-600'],
            ['Others (Hybrid/Gold)', stats.actualMix.others, stats.targetMix.others, 'bg-amber-500']
          ] as const).map(([label, actual, target, barColor]) => (
            <div key={label} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div className="flex justify-between font-bold">
                <span>{label}</span>
                <span className="font-mono tabular-nums">{actual}% / {target}%</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div className={`h-full ${barColor}`} style={{ width: `${Math.min(100, actual)}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium">
          {Math.abs(equityDiff) <= 8
            ? (isMr
                ? 'समीक्षा निष्कर्ष: ग्राहकाचे पोर्टफोलिओ त्यांच्या जोखीम क्षमतेनुसार संतुलित आहे.'
                : 'Review Note: Portfolio allocation is well balanced with target risk profile.')
            : equityDiff > 8
              ? (isMr
                  ? `समीक्षा सल्ला: Equity प्रमाण लक्ष्यापेक्षा ${equityDiff}% जास्त आहे — नवीन SIP चा काही भाग Short-Term Debt किंवा Hybrid मध्ये वळवावा.`
                  : `Rebalance Advisory: Equity is ${equityDiff}% overweight vs target — consider routing fresh inflows to Debt/Hybrid.`)
              : (isMr
                  ? `समीक्षा सल्ला: Equity प्रमाण लक्ष्यापेक्षा ${Math.abs(equityDiff)}% कमी आहे — दीर्घकालीन वाढीसाठी Flexi/Large Cap SIP वाढवावी.`
                  : `Rebalance Advisory: Equity is ${Math.abs(equityDiff)}% underweight — consider stepping up Equity SIPs.`)}
        </div>
      </div>

      {/* Holdings Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
            <tr>
              <th className="text-left px-3 py-2 font-bold">{isMr ? 'फंड योजना' : 'Scheme'}</th>
              <th className="text-left px-3 py-2 font-bold">{isMr ? 'वर्ग' : 'Asset'}</th>
              <th className="text-right px-3 py-2 font-bold">{isMr ? 'मासिक SIP' : 'SIP'}</th>
              <th className="text-right px-3 py-2 font-bold">{isMr ? 'गुंतवणूक' : 'Invested'}</th>
              <th className="text-right px-3 py-2 font-bold">{isMr ? 'सध्याचे मूल्य' : 'Value'}</th>
              <th className="text-right px-3 py-2 font-bold">{isMr ? 'नफा' : 'Gain'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {stats.holdings.map(h => {
              const g = h.currentValue - h.investedAmount;
              return (
                <tr key={h.id}>
                  <td className="px-3 py-2">
                    <div className="font-bold text-slate-900">{h.schemeName}</div>
                    <div className="text-[11px] font-mono text-slate-500">Folio: {h.folioNumber}</div>
                  </td>
                  <td className="px-3 py-2 font-bold uppercase text-[11px] text-slate-600">{h.assetClass}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{h.monthlySipAmount > 0 ? formatInr(h.monthlySipAmount) : 'Lumpsum'}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatInr(h.investedAmount)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-slate-900">{formatInr(h.currentValue)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-emerald-700">+{formatInr(g)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. FINANCIAL & GOAL PLANNING
// ---------------------------------------------------------------------------
export const GoalPlanningPanel: React.FC<PanelCommonProps> = ({ state, setState, lang, onNotify }) => {
  const isMr = lang === 'mr';
  const [clientId, setClientId] = useState(state.clients[0]?.id || '');
  const [goalName, setGoalName] = useState('');
  const [goalCategory, setGoalCategory] = useState<MfFinancialGoal['goalCategory']>('education');
  const [targetToday, setTargetToday] = useState(1200000);
  const [targetYear, setTargetYear] = useState(2035);
  const [currentSaved, setCurrentSaved] = useState(100000);
  const [linkedSip, setLinkedSip] = useState(8000);

  const clientMap = useMemo(() => new Map(state.clients.map(c => [c.id, c])), [state.clients]);
  const currentYear = new Date().getFullYear();

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalName.trim() || !clientId) return;
    const goal: MfFinancialGoal = {
      id: `GOAL-${Date.now().toString().slice(-4)}`,
      clientId,
      goalName: goalName.trim(),
      goalCategory,
      targetAmountToday: targetToday,
      targetYear: Math.max(currentYear + 1, targetYear),
      inflationPercent: 6,
      expectedReturnPercent: 12,
      currentSaved,
      linkedMonthlySip: linkedSip
    };
    setState(prev => ({ ...prev, goals: [goal, ...prev.goals] }));
    setGoalName('');
    onNotify(isMr ? 'नवीन आर्थिक ध्येय जतन केले!' : 'Financial goal saved!');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleAddGoal} className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'ग्राहक' : 'Client'}</label>
          <select value={clientId} onChange={e => setClientId(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg">
            {state.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'ध्येय नाव (शिक्षण/निवृत्ती/घर)' : 'Goal Name'}</label>
          <input value={goalName} onChange={e => setGoalName(e.target.value)} required placeholder={isMr ? 'उदा. मुलीचे उच्च शिक्षण' : 'Goal title'} className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'आजचा खर्च (₹)' : 'Target Today (₹)'}</label>
          <input type="number" step={50000} value={targetToday} onChange={e => setTargetToday(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'लक्ष्य वर्ष' : 'Target Year'}</label>
          <input type="number" min={currentYear + 1} max={2060} value={targetYear} onChange={e => setTargetYear(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'जोडलेली मासिक SIP (₹)' : 'Linked SIP (₹)'}</label>
          <div className="flex gap-1.5">
            <input type="number" step={500} value={linkedSip} onChange={e => setLinkedSip(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" />
            <button type="submit" className="px-3 py-2 bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold rounded-lg cursor-pointer shrink-0">+</button>
          </div>
        </div>
        <input type="hidden" value={goalCategory} onChange={() => setGoalCategory('education')} />
        <input type="hidden" value={currentSaved} onChange={() => setCurrentSaved(100000)} />
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {state.goals.map(goal => {
          const yearsLeft = Math.max(1, goal.targetYear - currentYear);
          const calc = calcGoalSipRequirement(
            goal.targetAmountToday,
            goal.inflationPercent,
            yearsLeft,
            goal.expectedReturnPercent,
            goal.currentSaved
          );
          const client = clientMap.get(goal.clientId);
          const progressPct = Math.min(100, Math.round((goal.currentSaved / Math.max(1, calc.inflatedTarget)) * 100));
          const isSipSufficient = goal.linkedMonthlySip >= calc.requiredMonthlySip;

          return (
            <div key={goal.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-slate-500">
                    {client?.name || goal.clientId} · {isMr ? `लक्ष्य वर्ष ${goal.targetYear}` : `Target ${goal.targetYear}`} ({yearsLeft} {isMr ? 'वर्षे' : 'Yrs'})
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 mt-0.5">{goal.goalName}</h4>
                </div>
                <span className={`text-[11px] font-bold ${isSipSufficient ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {isSipSufficient ? (isMr ? 'नियोजन ट्रॅकवर' : 'On Track') : (isMr ? 'SIP वाढवावी लागेल' : 'Top-Up Needed')}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono tabular-nums">
                  <span className="text-slate-600">{isMr ? 'सध्याचे साठवलेले:' : 'Saved:'} <b>{formatInr(goal.currentSaved)}</b></span>
                  <span className="text-[#002a54] font-bold">{isMr ? 'महागाईनुसार लक्ष्य:' : 'Future Target:'} {formatInrLakhs(calc.inflatedTarget)}</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#002a54]" style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                <div>
                  <span className="text-slate-500">{isMr ? 'आवश्यक मासिक SIP:' : 'Required SIP:'}</span>{' '}
                  <span className="font-mono font-bold text-slate-900">{formatInr(calc.requiredMonthlySip)}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">{isMr ? 'सध्याची SIP:' : 'Current SIP:'}</span>{' '}
                  <span className="font-mono font-bold text-emerald-700">{formatInr(goal.linkedMonthlySip)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. FUND RESEARCH & COMPARISON
// ---------------------------------------------------------------------------
const CUSTOM_RESEARCH_KEY = 'swami_samarth_mf_custom_schemes_v1';

export const FundResearchPanel: React.FC<{
  lang: 'mr' | 'en';
  onStartSipFromScheme: (scheme: MfResearchScheme) => void;
  onSchemesUpdated?: () => void;
}> = ({ lang, onStartSipFromScheme, onSchemesUpdated }) => {
  const isMr = lang === 'mr';
  const [catFilter, setCatFilter] = useState<'all' | MfAssetClass | 'etf'>('all');
  const [subCatFilter, setSubCatFilter] = useState<string>('ALL');
  const [amcFilter, setAmcFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'cagr5Y' | 'cagr3Y' | 'cagr1Y' | 'aum' | 'expense' | 'rating'>('cagr5Y');
  const [query, setQuery] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>(['SCH-01', 'SCH-51', 'SCH-61']);
  const [showAddScheme, setShowAddScheme] = useState(false);
  const [showExcelUpload, setShowExcelUpload] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkFundParseResult | null>(null);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);

  const [customSchemes, setCustomSchemes] = useState<MfResearchScheme[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_RESEARCH_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore parse errors
    }
    return [];
  });

  // Add custom fund form state
  const [newAmc, setNewAmc] = useState('SBI Mutual Fund');
  const [newName, setNewName] = useState('');
  const [newAsset, setNewAsset] = useState<MfAssetClass>('equity');
  const [newSubCat, setNewSubCat] = useState('Flexi Cap');
  const [newNav, setNewNav] = useState(50);
  const [new1Y, setNew1Y] = useState(18);
  const [new3Y, setNew3Y] = useState(17);
  const [new5Y, setNew5Y] = useState(19);
  const [newMinSip, setNewMinSip] = useState(500);
  const [newIsEtf, setNewIsEtf] = useState(false);
  const [newEtfSymbol, setNewEtfSymbol] = useState('');

  const allSchemes = useMemo(() => [...customSchemes, ...MF_RESEARCH_SCHEMES], [customSchemes]);

  const uniqueAmcs = useMemo(
    () => Array.from(new Set(allSchemes.map(s => s.amcName))).sort(),
    [allSchemes]
  );

  const uniqueSubCats = useMemo(() => {
    const base =
      catFilter === 'all'
        ? allSchemes
        : catFilter === 'etf'
          ? allSchemes.filter(s => s.isEtf)
          : allSchemes.filter(s => s.assetClass === catFilter);
    return Array.from(new Set(base.map(s => s.subCategory))).sort();
  }, [allSchemes, catFilter]);

  const schemes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = allSchemes.filter(s => {
      if (catFilter === 'etf' && !s.isEtf) return false;
      if (catFilter !== 'all' && catFilter !== 'etf' && s.assetClass !== catFilter) return false;
      if (subCatFilter !== 'ALL' && s.subCategory !== subCatFilter) return false;
      if (amcFilter !== 'ALL' && s.amcName !== amcFilter) return false;
      if (!q) return true;
      return (
        s.schemeName.toLowerCase().includes(q) ||
        s.amcName.toLowerCase().includes(q) ||
        s.subCategory.toLowerCase().includes(q) ||
        (s.etfSymbol && s.etfSymbol.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'cagr5Y':
          return b.cagr5Y - a.cagr5Y;
        case 'cagr3Y':
          return b.cagr3Y - a.cagr3Y;
        case 'cagr1Y':
          return b.cagr1Y - a.cagr1Y;
        case 'aum':
          return b.aumCrores - a.aumCrores;
        case 'expense':
          return a.expenseRatio - b.expenseRatio;
        case 'rating':
          return b.rating - a.rating || b.cagr5Y - a.cagr5Y;
      }
    });
  }, [allSchemes, catFilter, subCatFilter, amcFilter, sortBy, query]);

  const compared = useMemo(
    () => allSchemes.filter(s => compareIds.includes(s.id)),
    [allSchemes, compareIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleAddCustomScheme = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created: MfResearchScheme = {
      id: `SCH-CUST-${Date.now().toString().slice(-4)}`,
      amcName: newAmc.trim() || 'Custom AMC',
      schemeName: newName.trim(),
      assetClass: newAsset,
      subCategory: newSubCat.trim() || 'Flexi Cap',
      nav: Math.max(1, newNav),
      aumCrores: 2500,
      cagr1Y: new1Y,
      cagr3Y: new3Y,
      cagr5Y: new5Y,
      expenseRatio: newIsEtf ? 0.15 : 1.35,
      riskometer: newAsset === 'debt' ? 'Moderate' : 'Very High',
      minSip: Math.max(100, newMinSip),
      rating: 4,
      isElss: newSubCat.toLowerCase().includes('elss'),
      isEtf: newIsEtf || newSubCat.toLowerCase().includes('etf') || newName.toLowerCase().includes('etf'),
      etfSymbol: newEtfSymbol.trim().toUpperCase() || undefined
    };
    const next = [created, ...customSchemes];
    setCustomSchemes(next);
    try {
      localStorage.setItem(CUSTOM_RESEARCH_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    onSchemesUpdated?.();
    setNewName('');
    setNewEtfSymbol('');
    setNewIsEtf(false);
    setShowAddScheme(false);
  };

  const handleDownloadSampleExcel = () => {
    const ws = XLSX.utils.json_to_sheet(BULK_FUND_TEMPLATE_ROWS);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'MutualFunds');
    XLSX.writeFile(wb, 'MutualFund_Bulk_Import_Template.xlsx');
  };

  const handleExcelFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkError(null);
    setBulkFeedback(null);
    setBulkFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setBulkError(isMr ? 'एक्सेल फाईलमध्ये कोणतीही शीट आढळली नाही.' : 'No sheet found in Excel file.');
        setBulkResult(null);
        return;
      }
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], {
        defval: ''
      });
      if (rows.length === 0) {
        setBulkError(isMr ? 'एक्सेल फाईल रिकामी आहे.' : 'Excel sheet has no rows.');
        setBulkResult(null);
        return;
      }

      const existingNames = new Set(allSchemes.map(s => s.schemeName.trim().toLowerCase()));
      const parsed = parseBulkFundsFromRows(rows, existingNames);
      setBulkResult(parsed);
      if (parsed.parsedSchemes.length === 0) {
        setBulkError(
          isMr
            ? `नवीन वैध फंड आढळले नाहीत (डुप्लिकेट: ${parsed.skippedDuplicates}, अपूर्ण ओळी: ${parsed.invalidRows}).`
            : `No new valid schemes found (Duplicates: ${parsed.skippedDuplicates}, Invalid: ${parsed.invalidRows}).`
        );
      }
    } catch (err) {
      console.error('Bulk fund excel parse error:', err);
      setBulkError(isMr ? 'एक्सेल फाईल वाचताना त्रुटी आली. कृपया .xlsx किंवा .csv तपासा.' : 'Failed to parse Excel/CSV file.');
      setBulkResult(null);
    } finally {
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const handleConfirmBulkImport = () => {
    if (!bulkResult || bulkResult.parsedSchemes.length === 0) return;
    const next = [...bulkResult.parsedSchemes, ...customSchemes];
    setCustomSchemes(next);
    try {
      localStorage.setItem(CUSTOM_RESEARCH_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    onSchemesUpdated?.();
    const count = bulkResult.parsedSchemes.length;
    setBulkFeedback(
      isMr
        ? `${count} नवीन फंड यशस्वीरीत्या फंड संशोधन व कोटेशन यादीत जोडले गेले!`
        : `${count} funds imported into Fund Research & Quotation!`
    );
    setBulkResult(null);
    setBulkFileName('');
    setShowExcelUpload(false);
  };

  const handleDeleteCustomScheme = (id: string) => {
    const next = customSchemes.filter(s => s.id !== id);
    setCustomSchemes(next);
    setCompareIds(prev => prev.filter(x => x !== id));
    try {
      localStorage.setItem(CUSTOM_RESEARCH_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    onSchemesUpdated?.();
  };

  const handleAddAiScheme = (scheme: MfResearchScheme) => {
    const normalized = scheme.schemeName.trim().toLowerCase();
    const exists = allSchemes.some(s => s.schemeName.trim().toLowerCase() === normalized);
    if (exists) {
      setBulkFeedback(
        isMr
          ? `"${scheme.schemeName}" हा फंड आधीपासूनच यादीत उपलब्ध आहे.`
          : `"${scheme.schemeName}" is already in the Fund Research list.`
      );
      return;
    }
    const next = [scheme, ...customSchemes];
    setCustomSchemes(next);
    try {
      localStorage.setItem(CUSTOM_RESEARCH_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    onSchemesUpdated?.();
    setBulkFeedback(
      isMr
        ? `"${scheme.schemeName}" यशस्वीरीत्या फंड संशोधन व कोटेशन यादीत जतन झाला!`
        : `"${scheme.schemeName}" saved to Fund Research & Quotation list!`
    );
  };

  return (
    <div className="space-y-4">
      {/* Live AI Stock, Mutual Fund & ETF Research Box */}
      <AiStockFundResearchBox
        lang={lang}
        onSaveSchemeToResearch={handleAddAiScheme}
        onCreateQuoteFromScheme={onStartSipFromScheme}
      />

      {/* Top Category Tabs & Search & Custom Add */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['all', `${isMr ? 'सर्व फंड' : 'All Funds'} (${allSchemes.length})`],
            ['equity', `Equity (${allSchemes.filter(s => s.assetClass === 'equity').length})`],
            ['debt', `Debt (${allSchemes.filter(s => s.assetClass === 'debt').length})`],
            ['etf', `ETF (${allSchemes.filter(s => s.isEtf).length})`],
            ['others', `Hybrid / Gold (${allSchemes.filter(s => s.assetClass === 'others').length})`]
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setCatFilter(key);
                setSubCatFilter('ALL');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                catFilter === key ? 'bg-[#002a54] text-white border-[#002a54]' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={isMr ? 'फंड, ETF सिम्बॉल किंवा AMC शोधा...' : 'Search scheme, ETF symbol or AMC...'}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg min-w-[210px]"
          />
          <button
            type="button"
            onClick={() => {
              setShowExcelUpload(v => !v);
              setShowAddScheme(false);
              setBulkError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-amber-200" />
            <span>{showExcelUpload ? (isMr ? 'एक्सेल बंद करा' : 'Close Excel') : (isMr ? 'एक्सेल अपलोड (Bulk)' : 'Bulk Excel Upload')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddScheme(v => !v);
              setShowExcelUpload(false);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-amber-300" />
            <span>{showAddScheme ? (isMr ? 'बंद करा' : 'Close') : (isMr ? '+ नवीन फंड जोडा' : '+ Add Fund')}</span>
          </button>
        </div>
      </div>

      {bulkFeedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{bulkFeedback}</span>
          </span>
          <button type="button" onClick={() => setBulkFeedback(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bulk Excel Upload Panel */}
      {showExcelUpload && (
        <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2.5">
            <div>
              <div className="font-extrabold text-[#002a54] flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                <span>{isMr ? 'एक्सेल / CSV द्वारे बल्क फंड अपलोड (Bulk Fund Import)' : 'Bulk Fund Import via Excel / CSV'}</span>
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {isMr
                  ? 'Scheme Name, AMC Name, Asset Class, Sub Category, NAV, 1Y/3Y/5Y CAGR %, Min SIP, ETF Symbol असलेली Excel (.xlsx / .xls / .csv) फाईल निवडा.'
                  : 'Upload an Excel (.xlsx / .xls / .csv) file with Scheme Name, AMC, Asset Class, NAV, 1Y/3Y/5Y CAGR, and Min SIP.'}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadSampleExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-[#002a54] border border-slate-300 font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              <span>{isMr ? 'नमुना एक्सेल टेम्पलेट डाउनलोड (.xlsx)' : 'Download Sample Template (.xlsx)'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelFileSelected}
              className="hidden"
              id="bulk-mf-excel-input"
            />
            <label
              htmlFor="bulk-mf-excel-input"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#002a54] hover:bg-[#003a70] text-white font-bold cursor-pointer"
            >
              <Upload className="w-4 h-4 text-amber-300" />
              <span>{isMr ? 'एक्सेल फाईल निवडा (.xlsx / .csv)' : 'Choose Excel / CSV File'}</span>
            </label>
            {bulkFileName && (
              <span className="font-mono text-[11px] font-bold text-slate-700 bg-white px-2.5 py-1 rounded border border-slate-200">
                {bulkFileName}
              </span>
            )}
          </div>

          {bulkError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
              {bulkError}
            </div>
          )}

          {bulkResult && bulkResult.parsedSchemes.length > 0 && (
            <div className="space-y-2.5 bg-white border border-slate-200 rounded-xl p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-slate-800">
                  {isMr
                    ? `तयार फंड: ${bulkResult.parsedSchemes.length} · डुप्लिकेट वगळले: ${bulkResult.skippedDuplicates}`
                    : `Ready to import: ${bulkResult.parsedSchemes.length} · Skipped duplicates: ${bulkResult.skippedDuplicates}`}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBulkResult(null);
                      setBulkFileName('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    {isMr ? 'रद्द करा' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmBulkImport}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isMr
                        ? `सर्व ${bulkResult.parsedSchemes.length} फंड इम्पोर्ट करा`
                        : `Import All ${bulkResult.parsedSchemes.length} Funds`}
                    </span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-52 overflow-y-auto border border-slate-200 rounded-lg">
                <table className="w-full text-[11px]">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0">
                    <tr>
                      <th className="text-left px-2.5 py-1.5">Scheme Name</th>
                      <th className="text-left px-2 py-1.5">AMC / Category</th>
                      <th className="text-right px-2 py-1.5">NAV</th>
                      <th className="text-right px-2 py-1.5">1Y / 3Y / 5Y %</th>
                      <th className="text-right px-2.5 py-1.5">Min SIP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bulkResult.parsedSchemes.map(ps => (
                      <tr key={ps.id}>
                        <td className="px-2.5 py-1.5 font-bold text-slate-900">
                          {ps.schemeName} {ps.etfSymbol ? `[${ps.etfSymbol}]` : ''}
                        </td>
                        <td className="px-2 py-1.5 text-slate-600">
                          {ps.amcName} · {ps.subCategory}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono">₹{ps.nav.toFixed(2)}</td>
                        <td className="px-2 py-1.5 text-right font-mono text-emerald-700 font-bold">
                          {ps.cagr1Y}% / {ps.cagr3Y}% / {ps.cagr5Y}%
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono">₹{ps.minSip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-Category, AMC & Sort Filter Strip */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={subCatFilter}
            onChange={e => setSubCatFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-700"
          >
            <option value="ALL">{isMr ? 'सर्व उप-श्रेणी (All Categories)' : 'All Sub-Categories'}</option>
            {uniqueSubCats.map(sc => (
              <option key={sc} value={sc}>{sc}</option>
            ))}
          </select>

          <select
            value={amcFilter}
            onChange={e => setAmcFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-700"
          >
            <option value="ALL">{isMr ? 'सर्व फंड हाऊस (All AMCs)' : 'All AMCs'}</option>
            {uniqueAmcs.map(amc => (
              <option key={amc} value={amc}>{amc}</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as 'cagr5Y' | 'cagr3Y' | 'cagr1Y' | 'aum' | 'expense' | 'rating')}
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-700"
          >
            <option value="cagr5Y">{isMr ? 'क्रम: ५ वर्षे परतावा (जास्त प्रथम)' : 'Sort: 5Y Return High-Low'}</option>
            <option value="cagr3Y">{isMr ? 'क्रम: ३ वर्षे परतावा (जास्त प्रथम)' : 'Sort: 3Y Return High-Low'}</option>
            <option value="cagr1Y">{isMr ? 'क्रम: १ वर्ष परतावा (जास्त प्रथम)' : 'Sort: 1Y Return High-Low'}</option>
            <option value="aum">{isMr ? 'क्रम: मोठा AUM (Cr) प्रथम' : 'Sort: Highest AUM'}</option>
            <option value="expense">{isMr ? 'क्रम: कमी Expense Ratio प्रथम' : 'Sort: Lowest Expense'}</option>
            <option value="rating">{isMr ? 'क्रम: रेटिंगनुसार' : 'Sort: Top Rated'}</option>
          </select>
        </div>

        <div className="font-mono tabular-nums font-bold text-slate-600">
          {isMr ? `दाखवलेले फंड: ${schemes.length} / ${allSchemes.length}` : `Showing ${schemes.length} of ${allSchemes.length} funds`}
        </div>
      </div>

      {/* Add Custom Fund Form */}
      {showAddScheme && (
        <form onSubmit={handleAddCustomScheme} className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder={isMr ? 'फंड योजनेचे पूर्ण नाव *' : 'Scheme Full Name *'}
            className="lg:col-span-2 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={newAmc}
            onChange={e => setNewAmc(e.target.value)}
            placeholder={isMr ? 'AMC नाव (उदा. SBI MF)' : 'AMC Name'}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <select
            value={newAsset}
            onChange={e => setNewAsset(e.target.value as MfAssetClass)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="equity">Equity</option>
            <option value="debt">Debt</option>
            <option value="others">Hybrid / Gold / Others</option>
          </select>
          <input
            type="text"
            value={newSubCat}
            onChange={e => setNewSubCat(e.target.value)}
            placeholder={isMr ? 'उप-श्रेणी (उदा. Large Cap)' : 'Sub Category'}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="number"
            step="0.01"
            value={newNav}
            onChange={e => setNewNav(Number(e.target.value))}
            placeholder="NAV ₹"
            className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
          />
          <div className="grid grid-cols-3 gap-1.5">
            <input type="number" step="0.1" value={new1Y} onChange={e => setNew1Y(Number(e.target.value))} placeholder="1Y %" className="px-2 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" title="1Y Return %" />
            <input type="number" step="0.1" value={new3Y} onChange={e => setNew3Y(Number(e.target.value))} placeholder="3Y %" className="px-2 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" title="3Y Return %" />
            <input type="number" step="0.1" value={new5Y} onChange={e => setNew5Y(Number(e.target.value))} placeholder="5Y %" className="px-2 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" title="5Y Return %" />
          </div>
          <div className="flex gap-2">
            <input type="number" step="100" value={newMinSip} onChange={e => setNewMinSip(Number(e.target.value))} placeholder="Min SIP ₹" className="w-28 px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" />
            <button type="submit" className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg cursor-pointer">
              {isMr ? 'फंड जोडा' : 'Save Fund'}
            </button>
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3 pt-1 border-t border-slate-200 text-xs">
            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newIsEtf}
                onChange={e => setNewIsEtf(e.target.checked)}
                className="accent-[#002a54]"
              />
              <span>{isMr ? 'हा ETF फंड आहे (Exchange Traded Fund)' : 'This is an ETF'}</span>
            </label>
            {newIsEtf && (
              <input
                type="text"
                value={newEtfSymbol}
                onChange={e => setNewEtfSymbol(e.target.value.toUpperCase())}
                placeholder={isMr ? 'NSE सिम्बॉल (उदा. NIFTYBEES)' : 'NSE Symbol (e.g. NIFTYBEES)'}
                className="px-3 py-1.5 text-xs font-mono uppercase bg-white border border-slate-300 rounded-lg"
              />
            )}
          </div>
        </form>
      )}

      {compared.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#002a54]">
            <span className="inline-flex items-center gap-1.5">
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>{isMr ? `फंड तुलना (Compare: ${compared.length}/3)` : `Side-by-Side Comparison (${compared.length}/3)`}</span>
            </span>
            <span className="text-[11px] font-normal text-slate-500">
              {isMr ? 'तुलनेसाठी खालील यादीतून कोणतेही ३ फंड निवडा' : 'Select up to 3 schemes below'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {compared.map(s => (
              <div key={s.id} className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs">
                <div className="font-bold text-slate-900 line-clamp-1">{s.schemeName}</div>
                <div className="text-[11px] text-slate-500">
                  {s.subCategory}
                  {s.etfSymbol ? ` · NSE: ${s.etfSymbol}` : ''} · Risk: {s.riskometer}
                </div>
                <div className="grid grid-cols-3 gap-1 pt-1 font-mono tabular-nums text-[11px]">
                  <div><span className="text-slate-400">1Y</span> <b className="text-emerald-700">{s.cagr1Y}%</b></div>
                  <div><span className="text-slate-400">3Y</span> <b className="text-emerald-700">{s.cagr3Y}%</b></div>
                  <div><span className="text-slate-400">5Y</span> <b className="text-[#002a54]">{s.cagr5Y}%</b></div>
                </div>
                <div className="text-[11px] font-mono text-slate-600">NAV: ₹{s.nav.toFixed(2)} · Exp: {s.expenseRatio}% · Min SIP: ₹{s.minSip}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white max-h-[540px] overflow-y-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 sticky top-0 z-10">
            <tr>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'तुलना' : 'Cmp'}</th>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'फंड योजना' : 'Scheme'}</th>
              <th className="text-right px-3 py-2.5 font-bold">NAV (₹)</th>
              <th className="text-right px-3 py-2.5 font-bold">1Y %</th>
              <th className="text-right px-3 py-2.5 font-bold">3Y %</th>
              <th className="text-right px-3 py-2.5 font-bold">5Y %</th>
              <th className="text-right px-3 py-2.5 font-bold">Exp %</th>
              <th className="text-right px-3 py-2.5 font-bold">AUM (Cr)</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'कृती' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {schemes.map(s => {
              const selected = compareIds.includes(s.id);
              return (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleCompare(s.id)}
                      className="cursor-pointer accent-[#002a54]"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-slate-900">
                      {s.schemeName}
                      {s.etfSymbol && (
                        <span className="ml-2 font-mono text-[10px] font-extrabold text-[#002a54]">
                          [{s.etfSymbol}]
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 inline-flex items-center gap-1 flex-wrap">
                      <span>
                        {s.amcName} · {s.subCategory}
                        {s.isEtf ? ' (ETF)' : ''} · Min SIP ₹{s.minSip} ·
                      </span>
                      <span className="inline-flex items-center text-amber-600 font-bold">
                        {s.rating}<Star className="w-3 h-3 fill-amber-500 ml-0.5" />
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">₹{s.nav.toFixed(2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700">{s.cagr1Y}%</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700">{s.cagr3Y}%</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-[#002a54]">{s.cagr5Y}%</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">{s.expenseRatio.toFixed(2)}%</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">₹{s.aumCrores.toLocaleString('en-IN')}</td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onStartSipFromScheme(s)}
                        className="px-2.5 py-1 bg-[#002a54] hover:bg-[#003a70] text-white text-[11px] font-bold rounded cursor-pointer whitespace-nowrap"
                      >
                        {isMr ? '+ कोटेशन बनवा' : '+ Create Quote'}
                      </button>
                      {(s.id.startsWith('SCH-CUST-') || s.id.startsWith('SCH-XLS-')) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomScheme(s.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title={isMr ? 'कस्टम फंड काढा' : 'Remove custom fund'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 7. CLIENT CRM & FOLLOW-UPS
// ---------------------------------------------------------------------------
export const ClientCrmPanel: React.FC<PanelCommonProps> = ({ state, setState, lang, onNotify }) => {
  const isMr = lang === 'mr';
  const [clientId, setClientId] = useState(state.clients[0]?.id || '');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<MfCrmTask['priority']>('high');
  const [stage, setStage] = useState<MfCrmTask['stage']>('review_due');
  const [notes, setNotes] = useState('');

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const c = state.clients.find(x => x.id === clientId);
    const task: MfCrmTask = {
      id: `CRM-${Date.now().toString().slice(-4)}`,
      clientId,
      clientName: c?.name || 'ग्राहक',
      stage,
      priority,
      dueDate,
      title: title.trim(),
      notes: notes.trim() || '-'
    };
    setState(prev => ({ ...prev, crmTasks: [task, ...prev.crmTasks] }));
    setTitle('');
    setNotes('');
    onNotify(isMr ? 'नवीन CRM फॉलो-अप नोंद जोडली.' : 'CRM task added.');
  };

  const toggleComplete = (id: string) => {
    setState(prev => ({
      ...prev,
      crmTasks: prev.crmTasks.map(t =>
        t.id === id ? { ...t, stage: t.stage === 'completed' ? 'active' : 'completed' } : t
      )
    }));
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleAddTask} className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'ग्राहक' : 'Client'}</label>
          <select value={clientId} onChange={e => setClientId(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg">
            {state.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'फॉलो-अप विषय' : 'Task Title'}</label>
          <input value={title} onChange={e => setTitle(e.target.value)} required placeholder={isMr ? 'उदा. SIP वाढीबाबत कॉल' : 'Call client'} className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">{isMr ? 'देय तारीख' : 'Due Date'}</label>
          <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg" />
        </div>
        <div className="flex gap-1.5">
          <select value={priority} onChange={e => setPriority(e.target.value as MfCrmTask['priority'])} className="px-2 py-2 text-xs bg-white border border-slate-300 rounded-lg">
            <option value="high">{isMr ? 'तातडीचे' : 'High'}</option>
            <option value="medium">{isMr ? 'मध्यम' : 'Medium'}</option>
            <option value="low">{isMr ? 'सामान्य' : 'Low'}</option>
          </select>
          <button type="submit" className="px-3 py-2 bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold rounded-lg cursor-pointer shrink-0">
            {isMr ? '+ जोडा' : '+ Add'}
          </button>
        </div>
        <div className="sm:col-span-2 lg:col-span-5 grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select value={stage} onChange={e => setStage(e.target.value as MfCrmTask['stage'])} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg">
            <option value="prospect">{isMr ? 'नवीन संभाव्य (Prospect)' : 'Prospect'}</option>
            <option value="active">{isMr ? 'सक्रिय संवाद' : 'Active'}</option>
            <option value="review_due">{isMr ? 'समीक्षा बाकी' : 'Review Due'}</option>
          </select>
          <input
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder={isMr ? 'संक्षिप्त टिप्पणी / कॉल तपशील (ऐच्छिक)' : 'Call notes (optional)'}
            className="sm:col-span-3 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
          />
        </div>
      </form>

      <div className="space-y-2.5">
        {state.crmTasks.map(task => (
          <div
            key={task.id}
            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              task.stage === 'completed' ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-white border-slate-200'
            }`}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-extrabold text-slate-900">{task.clientName}</span>
                <span className="text-slate-300">·</span>
                <span className={`font-bold ${
                  task.priority === 'high' ? 'text-rose-700' : task.priority === 'medium' ? 'text-amber-700' : 'text-slate-600'
                }`}>
                  {task.priority.toUpperCase()}
                </span>
                <span className="text-slate-300">·</span>
                <span className="font-mono text-[11px] text-slate-500">{task.dueDate}</span>
              </div>
              <div className={`text-xs font-bold ${task.stage === 'completed' ? 'line-through text-slate-500' : 'text-slate-800'}`}>
                {task.title}
              </div>
              <div className="text-[11px] text-slate-500">{task.notes}</div>
            </div>

            <button
              type="button"
              onClick={() => toggleComplete(task.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer shrink-0 ${
                task.stage === 'completed'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-[#002a54] text-white border-[#002a54]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{task.stage === 'completed' ? (isMr ? 'पूर्ण झाले' : 'Completed') : (isMr ? 'पूर्ण नोंदवा' : 'Mark Done')}</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 8. COMPLIANCE TOOLS (SEBI / AMFI CHECKLIST)
// ---------------------------------------------------------------------------
export const ComplianceToolsPanel: React.FC<PanelCommonProps> = ({ state, setState, lang, onNotify }) => {
  const isMr = lang === 'mr';
  const [arn, setArn] = useState(state.advisorConfig.arnCode);
  const [euin, setEuin] = useState(state.advisorConfig.euinCode);

  const toggleCheck = (clientId: string, field: keyof Omit<MfComplianceRecord, 'clientId' | 'lastAuditedDate'>) => {
    setState(prev => {
      const existing: MfComplianceRecord = prev.compliance[clientId] || {
        clientId,
        panAadhaarLinked: false,
        ckycValidated: false,
        fatcaDeclared: false,
        nomineeRegistered: false,
        riskProfileValid: false,
        bankMandateActive: false,
        lastAuditedDate: new Date().toISOString().slice(0, 10)
      };
      return {
        ...prev,
        compliance: {
          ...prev.compliance,
          [clientId]: {
            ...existing,
            [field]: !existing[field],
            lastAuditedDate: new Date().toISOString().slice(0, 10)
          }
        }
      };
    });
  };

  const handleSaveAdvisorCodes = (e: React.FormEvent) => {
    e.preventDefault();
    setState(prev => ({
      ...prev,
      advisorConfig: {
        ...prev.advisorConfig,
        arnCode: arn.trim().toUpperCase(),
        euinCode: euin.trim().toUpperCase()
      }
    }));
    onNotify(isMr ? 'ARN व EUIN नोंदणी क्रमांक जतन केले!' : 'ARN & EUIN saved!');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSaveAdvisorCodes} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-end gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">AMFI ARN Code</label>
            <input value={arn} onChange={e => setArn(e.target.value.toUpperCase())} className="px-3 py-1.5 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">EUIN Code</label>
            <input value={euin} onChange={e => setEuin(e.target.value.toUpperCase())} className="px-3 py-1.5 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg" />
          </div>
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#002a54] text-white text-xs font-bold rounded-lg cursor-pointer">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
          <span>{isMr ? 'ARN/EUIN जतन करा' : 'Save ARN/EUIN'}</span>
        </button>
      </form>

      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
            <tr>
              <th className="text-left px-3 py-2.5 font-bold">{isMr ? 'ग्राहक' : 'Client'}</th>
              <th className="text-center px-2 py-2.5 font-bold">PAN-Aadhaar</th>
              <th className="text-center px-2 py-2.5 font-bold">CKYC</th>
              <th className="text-center px-2 py-2.5 font-bold">FATCA</th>
              <th className="text-center px-2 py-2.5 font-bold">{isMr ? 'नॉमिनी' : 'Nominee'}</th>
              <th className="text-center px-2 py-2.5 font-bold">{isMr ? 'जोखीम फॉर्म' : 'Risk Prof.'}</th>
              <th className="text-center px-2 py-2.5 font-bold">{isMr ? 'बँक मँडेट' : 'Mandate'}</th>
              <th className="text-right px-3 py-2.5 font-bold">{isMr ? 'अनुपालन %' : 'Score'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.clients.map(c => {
              const rec = state.compliance[c.id];
              const score = computeComplianceScore(rec);
              return (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-slate-900">{c.name}</div>
                    <div className="text-[11px] font-mono text-slate-500">{c.pan}</div>
                  </td>
                  {(
                    [
                      'panAadhaarLinked',
                      'ckycValidated',
                      'fatcaDeclared',
                      'nomineeRegistered',
                      'riskProfileValid',
                      'bankMandateActive'
                    ] as const
                  ).map(field => (
                    <td key={field} className="px-2 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(rec?.[field])}
                        onChange={() => toggleCheck(c.id, field)}
                        className="w-4 h-4 cursor-pointer accent-emerald-600"
                      />
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-extrabold">
                    <span className={score === 100 ? 'text-emerald-700' : score >= 65 ? 'text-amber-700' : 'text-rose-700'}>
                      {score}%
                    </span>
                    {score < 100 && <AlertTriangle className="w-3.5 h-3.5 inline ml-1 text-amber-600" />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 9. REPORTS & TEMPLATES (A4 PDF & CSV EXPORT)
// ---------------------------------------------------------------------------
export const ReportsTemplatesPanel: React.FC<{
  state: MfToolkitState;
  lang: 'mr' | 'en';
  initialClientId?: string;
}> = ({ state, lang, initialClientId }) => {
  const isMr = lang === 'mr';
  const [scopeClientId, setScopeClientId] = useState<string>(initialClientId || 'ALL');
  const [templateType, setTemplateType] = useState<'valuation' | 'sip_book' | 'elss_tax'>('valuation');
  const [exporting, setExporting] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const clientMap = useMemo(() => new Map(state.clients.map(c => [c.id, c])), [state.clients]);

  const filteredHoldings = useMemo(() => {
    return state.investments.filter(inv => {
      if (scopeClientId !== 'ALL' && inv.clientId !== scopeClientId) return false;
      if (templateType === 'sip_book' && !(inv.investmentType === 'sip' && inv.status === 'active')) return false;
      if (templateType === 'elss_tax' && !inv.isElssTaxSaver) return false;
      return true;
    });
  }, [state.investments, scopeClientId, templateType]);

  const totalInvested = filteredHoldings.reduce((s, h) => s + h.investedAmount, 0);
  const totalValue = filteredHoldings.reduce((s, h) => s + h.currentValue, 0);
  const totalMonthlySip = filteredHoldings.reduce((s, h) => s + (h.status === 'active' ? h.monthlySipAmount : 0), 0);

  const handleExportPdf = async () => {
    if (!printRef.current) return;
    setExporting(true);
    try {
      await exportElementToA4Pdf(printRef.current, `MF_Report_${templateType}_${scopeClientId}.pdf`, {
        multiPage: true,
        marginMm: 8
      });
    } finally {
      setExporting(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildMfHoldingsCsv(state.clients, filteredHoldings);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MutualFund_${templateType}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={templateType}
            onChange={e => setTemplateType(e.target.value as 'valuation' | 'sip_book' | 'elss_tax')}
            className="px-3 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-lg"
          >
            <option value="valuation">{isMr ? 'पोर्टफोलिओ मूल्यांकन अहवाल' : 'Portfolio Valuation Report'}</option>
            <option value="sip_book">{isMr ? 'सक्रिय SIP रजिस्टर' : 'Active SIP Book Register'}</option>
            <option value="elss_tax">{isMr ? 'ELSS कर बचत (80C) सारांश' : 'ELSS Tax (80C) Summary'}</option>
          </select>

          <select
            value={scopeClientId}
            onChange={e => setScopeClientId(e.target.value)}
            className="px-3 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">{isMr ? 'सर्व ग्राहक एकत्रित (All Clients)' : 'All Clients'}</option>
            {state.clients.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>CSV / Excel</span>
          </button>
          <button
            type="button"
            onClick={() => tryNativePrintDialog()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold border border-slate-300 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isMr ? 'प्रिंट' : 'Print'}</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#002a54] hover:bg-[#003a70] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>{exporting ? (isMr ? 'PDF तयार...' : 'Exporting...') : (isMr ? 'A4 PDF डाउनलोड' : 'Download PDF')}</span>
          </button>
        </div>
      </div>

      {/* A4 Print Preview Canvas */}
      <div ref={printRef} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#002a54] pb-3">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {state.advisorConfig.branchName}
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#002a54]">
              {templateType === 'valuation'
                ? (isMr ? 'म्युच्युअल फंड पोर्टफोलिओ मूल्यांकन अहवाल' : 'Mutual Fund Portfolio Valuation Statement')
                : templateType === 'sip_book'
                  ? (isMr ? 'सक्रिय SIP गुंतवणूक रजिस्टर' : 'Active SIP Book Statement')
                  : (isMr ? 'ELSS (कलम 80C) कर बचत गुंतवणूक प्रमाणपत्र सारांश' : 'ELSS 80C Tax Saving Summary')}
            </h3>
          </div>
          <div className="text-right text-[11px] font-mono text-slate-600">
            <div>ARN: <b>{state.advisorConfig.arnCode}</b> · EUIN: <b>{state.advisorConfig.euinCode}</b></div>
            <div>{isMr ? 'तारीख' : 'Date'}: {new Date().toLocaleDateString('en-IN')}</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-slate-500 font-semibold">{isMr ? 'एकूण गुंतवणूक' : 'Invested'}</div>
            <div className="text-base font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">{formatInr(totalInvested)}</div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-slate-500 font-semibold">{isMr ? 'सध्याचे मूल्य' : 'Current Value'}</div>
            <div className="text-base font-extrabold font-mono tabular-nums text-[#002a54] mt-0.5">{formatInr(totalValue)}</div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-slate-500 font-semibold">{isMr ? 'मासिक SIP बेरीज' : 'Monthly SIP'}</div>
            <div className="text-base font-extrabold font-mono tabular-nums text-emerald-700 mt-0.5">{formatInr(totalMonthlySip)}</div>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-[11px]">
            <thead className="bg-slate-100 text-slate-800 border-b border-slate-200">
              <tr>
                <th className="text-left px-2.5 py-2">{isMr ? 'ग्राहक / फोलिओ' : 'Client / Folio'}</th>
                <th className="text-left px-2.5 py-2">{isMr ? 'योजना' : 'Scheme'}</th>
                <th className="text-right px-2.5 py-2">SIP (₹)</th>
                <th className="text-right px-2.5 py-2">{isMr ? 'गुंतवणूक' : 'Invested'}</th>
                <th className="text-right px-2.5 py-2">{isMr ? 'सध्याचे मूल्य' : 'Value'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHoldings.map(h => {
                const c = clientMap.get(h.clientId);
                return (
                  <tr key={h.id}>
                    <td className="px-2.5 py-1.5">
                      <div className="font-bold text-slate-900">{c?.name || h.clientId}</div>
                      <div className="font-mono text-[10px] text-slate-500">{h.folioNumber}</div>
                    </td>
                    <td className="px-2.5 py-1.5 text-slate-800">{h.schemeName}</td>
                    <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">{h.monthlySipAmount > 0 ? formatInr(h.monthlySipAmount) : '—'}</td>
                    <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">{formatInr(h.investedAmount)}</td>
                    <td className="px-2.5 py-1.5 text-right font-mono tabular-nums font-bold text-[#002a54]">{formatInr(h.currentValue)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
