import React, { useState, useEffect, useMemo } from 'react';
import {
  Banknote, Plus, Minus, RotateCcw, CheckCircle2,
  AlertTriangle, ChevronDown, ChevronUp, Calculator, Coins, Printer, Trash2, Pencil,
  Save, Calendar, History, Wallet
} from 'lucide-react';
import { REPORT_DATE_DEFAULT } from '../data/mockKioskTransactions';
import {
  CashPlannerPanel,
  CashPlannerStore,
  PlannerTotalsSummary,
  loadCashPlannerStore
} from './CashPlannerPanel';
import { ByCashPrintModal } from './ByCashPrintModal';

export interface DenominationCounts {
  n500: number;
  n200: number;
  n100: number;
  n50: number;
  n20: number;
  n10: number;
  coinsAmount: number;
  openingCash: number;
}

export interface OtherCashAccount {
  id: string;
  name: string;
  amount: number;
}

interface ByCashDateRecord {
  denoms: DenominationCounts;
  otherAccounts: OtherCashAccount[];
  extraAnamatAccounts: OtherCashAccount[];
  savedAt?: string;
}

const EMPTY_DENOMS: DenominationCounts = {
  n500: 0,
  n200: 0,
  n100: 0,
  n50: 0,
  n20: 0,
  n10: 0,
  coinsAmount: 0,
  openingCash: 0
};

const DEFAULT_OTHER_ACCOUNT_NAMES: string[] = [
  'KO CASH',
  'AIRTEL ACOUNT',
  'MOSS od AND MULANI',
  'SBI ACOUNT',
  'PAPA AC',
  'AAI AC',
  'shilpa didi rupa',
  'air pay',
  'swami juice TTTT',
  'ram jamadade AND MY INDEX',
  'baban dada'
];

const DEFAULT_ANAMAT_NAMES: string[] = [
  'जादा अनामत १ (ग्राहक / ठेव)',
  'जादा अनामत २ (अतिरिक्त रक्कम)'
];

// Initial sheet snapshot for the default sample date (10-11-2026) matching the operator's register
const SAMPLE_SHEET_DENOMS: DenominationCounts = {
  n500: 166,
  n200: 2,
  n100: 198,
  n50: 8,
  n20: 80,
  n10: 131,
  coinsAmount: 0,
  openingCash: 0
};

const SAMPLE_SHEET_ACCOUNTS: OtherCashAccount[] = [
  { id: 'acc-1', name: 'KO CASH', amount: 115500 },
  { id: 'acc-2', name: 'AIRTEL ACOUNT', amount: 18100 },
  { id: 'acc-3', name: 'MOSS od AND MULANI', amount: 5800 },
  { id: 'acc-4', name: 'SBI ACOUNT', amount: 2500 },
  { id: 'acc-5', name: 'PAPA AC', amount: 17200 },
  { id: 'acc-6', name: 'AAI AC', amount: 81000 },
  { id: 'acc-7', name: 'shilpa didi rupa', amount: 6200 },
  { id: 'acc-8', name: 'air pay', amount: 81900 },
  { id: 'acc-9', name: 'swami juice TTTT', amount: 31200 },
  { id: 'acc-10', name: 'ram jamadade AND MY INDEX', amount: 13000 },
  { id: 'acc-11', name: 'baban dada', amount: 11000 }
];

const STORAGE_KEY_BY_CASH_V2 = 'swami_samarth_kiosk_by_cash_v2';
const LEGACY_STORAGE_KEY_V1 = 'swami_samarth_kiosk_by_cash_v1';

const HIGH_ACCOUNT_THRESHOLD = 10000; // रक्कम 10,000 पेक्षा जास्त असल्यास ठळक दाखवा

const DENOMINATIONS: Array<{
  key: keyof Omit<DenominationCounts, 'coinsAmount' | 'openingCash'>;
  value: number;
  label: string;
  badgeClass: string;
}> = [
  { key: 'n500', value: 500, label: '500', badgeClass: 'bg-stone-700 text-amber-100 border-stone-800' },
  { key: 'n200', value: 200, label: '200', badgeClass: 'bg-orange-500 text-white border-orange-600' },
  { key: 'n100', value: 100, label: '100', badgeClass: 'bg-purple-600 text-white border-purple-700' },
  { key: 'n50', value: 50, label: '50', badgeClass: 'bg-cyan-600 text-white border-cyan-700' },
  { key: 'n20', value: 20, label: '20', badgeClass: 'bg-lime-600 text-white border-lime-700' },
  { key: 'n10', value: 10, label: '10', badgeClass: 'bg-amber-800 text-amber-50 border-amber-900' }
];

interface ByCashDenominationMenuProps {
  activeDateKey: string;
  netCashChange: number;
  cashInAmount: number;
  cashOutAmount: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onDailyCashSaved?: (info: {
    dateKey: string;
    denoCashTotal: number;
    otherAccountsTotal: number;
    totalCashGrand: number;
    anamatTotal: number;
    netOwnCash: number;
  }) => void;
  lang?: 'mr' | 'en';
}

export function getTodayDDMMYYYY(date: Date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function ddmmyyyyToIsoInput(dk: string): string {
  const m = dk.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function isoInputToDdmmyyyy(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function dateSortKey(dk: string): string {
  const m = dk.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : dk;
}

function buildZeroAccountsFromNames(names: string[], prefix: string): OtherCashAccount[] {
  return names.map((name, idx) => ({
    id: `${prefix}-${Date.now()}-${idx}`,
    name,
    amount: 0
  }));
}

function computeRecordTotals(rec: ByCashDateRecord) {
  const d = rec.denoms || EMPTY_DENOMS;
  const denoCash =
    (d.n500 || 0) * 500 +
    (d.n200 || 0) * 200 +
    (d.n100 || 0) * 100 +
    (d.n50 || 0) * 50 +
    (d.n20 || 0) * 20 +
    (d.n10 || 0) * 10 +
    (d.coinsAmount || 0);
  const otherTotal = (rec.otherAccounts || []).reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const anamatTotal = (rec.extraAnamatAccounts || []).reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const totalCash = denoCash + otherTotal;
  const netOwnCash = totalCash - anamatTotal;
  return { denoCash, otherTotal, anamatTotal, totalCash, netOwnCash };
}

function loadInitialByCashStore(): Record<string, ByCashDateRecord> {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_BY_CASH_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (parsed && typeof parsed === 'object') {
        const normalized: Record<string, ByCashDateRecord> = {};
        for (const [dk, rec] of Object.entries(parsed)) {
          if (dk === 'all') continue; // never store invalid 'all' key as a date
          const r = rec as Partial<ByCashDateRecord>;
          normalized[dk] = {
            denoms: { ...EMPTY_DENOMS, ...(r.denoms || {}) },
            otherAccounts: Array.isArray(r.otherAccounts)
              ? r.otherAccounts
              : buildZeroAccountsFromNames(DEFAULT_OTHER_ACCOUNT_NAMES, 'acc'),
            extraAnamatAccounts: Array.isArray(r.extraAnamatAccounts)
              ? r.extraAnamatAccounts
              : buildZeroAccountsFromNames(DEFAULT_ANAMAT_NAMES, 'anamat'),
            savedAt: r.savedAt
          };
        }
        if (Object.keys(normalized).length > 0) return normalized;
      }
    }

    // Migrate v1 denoms if present
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawV1) {
      const v1 = JSON.parse(rawV1) as Record<string, DenominationCounts>;
      if (v1 && typeof v1 === 'object') {
        const migrated: Record<string, ByCashDateRecord> = {};
        for (const [dk, denoms] of Object.entries(v1)) {
          if (dk === 'all') continue;
          migrated[dk] = {
            denoms: { ...EMPTY_DENOMS, ...denoms },
            otherAccounts:
              dk === REPORT_DATE_DEFAULT
                ? SAMPLE_SHEET_ACCOUNTS.map(a => ({ ...a }))
                : buildZeroAccountsFromNames(DEFAULT_OTHER_ACCOUNT_NAMES, 'acc'),
            extraAnamatAccounts: buildZeroAccountsFromNames(DEFAULT_ANAMAT_NAMES, 'anamat')
          };
        }
        if (!migrated[REPORT_DATE_DEFAULT]) {
          migrated[REPORT_DATE_DEFAULT] = {
            denoms: { ...SAMPLE_SHEET_DENOMS },
            otherAccounts: SAMPLE_SHEET_ACCOUNTS.map(a => ({ ...a })),
            extraAnamatAccounts: buildZeroAccountsFromNames(DEFAULT_ANAMAT_NAMES, 'anamat'),
            savedAt: '2026-11-10T18:30:00.000Z'
          };
        }
        return migrated;
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    [REPORT_DATE_DEFAULT]: {
      denoms: { ...SAMPLE_SHEET_DENOMS },
      otherAccounts: SAMPLE_SHEET_ACCOUNTS.map(a => ({ ...a })),
      extraAnamatAccounts: buildZeroAccountsFromNames(DEFAULT_ANAMAT_NAMES, 'anamat'),
      savedAt: '2026-11-10T18:30:00.000Z'
    }
  };
}

export const ByCashDenominationMenu: React.FC<ByCashDenominationMenuProps> = ({
  activeDateKey,
  netCashChange,
  cashInAmount,
  cashOutAmount,
  isExpanded,
  onToggleExpand,
  onDailyCashSaved,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const todayKey = getTodayDDMMYYYY();

  const [byDateMap, setByDateMap] = useState<Record<string, ByCashDateRecord>>(() =>
    loadInitialByCashStore()
  );

  // Specific date edited inside Cash Menu (never 'all')
  const [cashDateKey, setCashDateKey] = useState<string>(() =>
    activeDateKey && activeDateKey !== 'all' ? activeDateKey : todayKey
  );

  // Sync when operator switches date pill in parent KioskTransactionsView
  useEffect(() => {
    if (activeDateKey && activeDateKey !== 'all') {
      setCashDateKey(activeDateKey);
    }
  }, [activeDateKey]);

  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [showSavedHistory, setShowSavedHistory] = useState(false);
  const [justSavedNotice, setJustSavedNotice] = useState<string | null>(null);
  const [unsavedEditsSinceLastSave, setUnsavedEditsSinceLastSave] = useState(false);
  const [plannerTotals, setPlannerTotals] = useState<PlannerTotalsSummary | null>(null);
  const [plannerStore, setPlannerStore] = useState<CashPlannerStore>(() => loadCashPlannerStore());

  // Reset dirty badge when switching dates
  useEffect(() => {
    setUnsavedEditsSinceLastSave(false);
    setJustSavedNotice(null);
  }, [cashDateKey]);

  // Latest custom account names templates for brand-new dates
  const latestOtherNames = useMemo(() => {
    const firstExisting = Object.values(byDateMap).find(
      r => Array.isArray(r.otherAccounts) && r.otherAccounts.length > 0
    );
    return firstExisting ? firstExisting.otherAccounts.map(a => a.name) : DEFAULT_OTHER_ACCOUNT_NAMES;
  }, [byDateMap]);

  const latestAnamatNames = useMemo(() => {
    const firstExisting = Object.values(byDateMap).find(
      r => Array.isArray(r.extraAnamatAccounts) && r.extraAnamatAccounts.length > 0
    );
    return firstExisting ? firstExisting.extraAnamatAccounts.map(a => a.name) : DEFAULT_ANAMAT_NAMES;
  }, [byDateMap]);

  const currentRecord: ByCashDateRecord = useMemo(() => {
    const found = byDateMap[cashDateKey];
    if (found) {
      return {
        denoms: { ...EMPTY_DENOMS, ...found.denoms },
        otherAccounts:
          Array.isArray(found.otherAccounts) && found.otherAccounts.length > 0
            ? found.otherAccounts
            : buildZeroAccountsFromNames(latestOtherNames, 'acc'),
        extraAnamatAccounts: Array.isArray(found.extraAnamatAccounts)
          ? found.extraAnamatAccounts
          : buildZeroAccountsFromNames(latestAnamatNames, 'anamat'),
        savedAt: found.savedAt
      };
    }
    return {
      denoms: { ...EMPTY_DENOMS },
      otherAccounts: buildZeroAccountsFromNames(latestOtherNames, 'acc'),
      extraAnamatAccounts: buildZeroAccountsFromNames(latestAnamatNames, 'anamat')
    };
  }, [byDateMap, cashDateKey, latestOtherNames, latestAnamatNames]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BY_CASH_V2, JSON.stringify(byDateMap));
      window.dispatchEvent(new CustomEvent('by-cash-updated'));
    } catch {
      // ignore storage errors
    }
  }, [byDateMap]);

  const commitDateRecord = (updater: (rec: ByCashDateRecord) => ByCashDateRecord) => {
    setByDateMap(prev => {
      const existing: ByCashDateRecord = prev[cashDateKey] || {
        denoms: { ...EMPTY_DENOMS },
        otherAccounts: buildZeroAccountsFromNames(latestOtherNames, 'acc'),
        extraAnamatAccounts: buildZeroAccountsFromNames(latestAnamatNames, 'anamat')
      };
      return {
        ...prev,
        [cashDateKey]: updater(existing)
      };
    });
    setUnsavedEditsSinceLastSave(true);
    setJustSavedNotice(null);
  };

  const updateDenomField = (field: keyof DenominationCounts, nextVal: number) => {
    const sanitized = Math.max(0, Math.floor(Number.isFinite(nextVal) ? nextVal : 0));
    commitDateRecord(rec => ({
      ...rec,
      denoms: {
        ...rec.denoms,
        [field]: sanitized
      }
    }));
  };

  const updateOtherAccount = (id: string, patch: Partial<OtherCashAccount>) => {
    commitDateRecord(rec => ({
      ...rec,
      otherAccounts: rec.otherAccounts.map(acc =>
        acc.id === id
          ? {
              ...acc,
              ...patch,
              amount:
                patch.amount !== undefined
                  ? Math.max(0, Math.floor(Number.isFinite(patch.amount) ? patch.amount : 0))
                  : acc.amount
            }
          : acc
      )
    }));
  };

  const handleAddOtherAccount = () => {
    const newId = `acc-${Date.now()}`;
    commitDateRecord(rec => ({
      ...rec,
      otherAccounts: [
        ...rec.otherAccounts,
        { id: newId, name: `नवीन खाते ${rec.otherAccounts.length + 1}`, amount: 0 }
      ]
    }));
  };

  const handleRemoveOtherAccount = (id: string) => {
    commitDateRecord(rec => ({
      ...rec,
      otherAccounts: rec.otherAccounts.filter(acc => acc.id !== id)
    }));
  };

  // Extra Anamat (जादा अनामत रक्कम) handlers
  const updateAnamatAccount = (id: string, patch: Partial<OtherCashAccount>) => {
    commitDateRecord(rec => ({
      ...rec,
      extraAnamatAccounts: (rec.extraAnamatAccounts || []).map(acc =>
        acc.id === id
          ? {
              ...acc,
              ...patch,
              amount:
                patch.amount !== undefined
                  ? Math.max(0, Math.floor(Number.isFinite(patch.amount) ? patch.amount : 0))
                  : acc.amount
            }
          : acc
      )
    }));
  };

  const handleAddAnamatAccount = () => {
    const newId = `anamat-${Date.now()}`;
    commitDateRecord(rec => {
      const list = rec.extraAnamatAccounts || [];
      return {
        ...rec,
        extraAnamatAccounts: [
          ...list,
          { id: newId, name: `जादा अनामत ${list.length + 1}`, amount: 0 }
        ]
      };
    });
  };

  const handleRemoveAnamatAccount = (id: string) => {
    commitDateRecord(rec => ({
      ...rec,
      extraAnamatAccounts: (rec.extraAnamatAccounts || []).filter(acc => acc.id !== id)
    }));
  };

  const handleZeroAmountsOnly = () => {
    commitDateRecord(rec => ({
      ...rec,
      denoms: { ...EMPTY_DENOMS },
      otherAccounts: rec.otherAccounts.map(acc => ({ ...acc, amount: 0 })),
      extraAnamatAccounts: (rec.extraAnamatAccounts || []).map(acc => ({ ...acc, amount: 0 }))
    }));
  };

  const handleZeroAnamatOnly = () => {
    commitDateRecord(rec => ({
      ...rec,
      extraAnamatAccounts: (rec.extraAnamatAccounts || []).map(acc => ({ ...acc, amount: 0 }))
    }));
  };

  const {
    denoCashTotal,
    totalNoteCount,
    otherAccountsTotal,
    anamatTotal,
    totalCashGrand,
    netOwnCash,
    highValueAccountsCount,
    highAnamatCount,
    expectedDrawerCash,
    drawerVariance
  } = useMemo(() => {
    const d = currentRecord.denoms;
    const notesSum =
      d.n500 * 500 +
      d.n200 * 200 +
      d.n100 * 100 +
      d.n50 * 50 +
      d.n20 * 20 +
      d.n10 * 10;

    const noteCount = d.n500 + d.n200 + d.n100 + d.n50 + d.n20 + d.n10;
    const denoCash = notesSum + (d.coinsAmount || 0);

    const otherSum = currentRecord.otherAccounts.reduce(
      (sum, acc) => sum + (Number(acc.amount) || 0),
      0
    );
    const anamatSum = (currentRecord.extraAnamatAccounts || []).reduce(
      (sum, acc) => sum + (Number(acc.amount) || 0),
      0
    );

    const totalCash = denoCash + otherSum;
    const netOwn = totalCash - anamatSum;

    const highCount =
      (denoCash > HIGH_ACCOUNT_THRESHOLD ? 1 : 0) +
      currentRecord.otherAccounts.filter(a => (Number(a.amount) || 0) > HIGH_ACCOUNT_THRESHOLD).length;
    const highAnamat = (currentRecord.extraAnamatAccounts || []).filter(
      a => (Number(a.amount) || 0) > HIGH_ACCOUNT_THRESHOLD
    ).length;

    const expDrawer = (d.openingCash || 0) + netCashChange;
    const diff = denoCash - expDrawer;

    return {
      denoCashTotal: denoCash,
      totalNoteCount: noteCount,
      otherAccountsTotal: otherSum,
      anamatTotal: anamatSum,
      totalCashGrand: totalCash,
      netOwnCash: netOwn,
      highValueAccountsCount: highCount,
      highAnamatCount: highAnamat,
      expectedDrawerCash: expDrawer,
      drawerVariance: diff
    };
  }, [currentRecord, netCashChange]);

  // Explicit "Save Daily Entry" action
  const handleSaveDailyEntry = () => {
    const nowIso = new Date().toISOString();
    setByDateMap(prev => ({
      ...prev,
      [cashDateKey]: {
        ...currentRecord,
        savedAt: nowIso
      }
    }));
    setUnsavedEditsSinceLastSave(false);
    setJustSavedNotice(
      isMr
        ? `तारीख ${cashDateKey} चा दैनंदिन रोख व अनामत व्यवहार सुरक्षित सेव झाला!`
        : `Daily cash & deposit register saved for ${cashDateKey}!`
    );
    onDailyCashSaved?.({
      dateKey: cashDateKey,
      denoCashTotal,
      otherAccountsTotal,
      totalCashGrand,
      anamatTotal,
      netOwnCash
    });
  };

  // List of all saved dates sorted newest-first
  const savedHistoryRows = useMemo(() => {
    return Object.entries(byDateMap)
      .filter(([dk]) => /^\d{2}-\d{2}-\d{4}$/.test(dk))
      .map(([dateKey, rec]) => ({
        dateKey,
        savedAt: rec.savedAt,
        ...computeRecordTotals(rec)
      }))
      .sort((a, b) => dateSortKey(b.dateKey).localeCompare(dateSortKey(a.dateKey)));
  }, [byDateMap]);

  const handleDeleteSavedCashDate = (dk: string) => {
    setByDateMap(prev => {
      const next = { ...prev };
      delete next[dk];
      return next;
    });
  };

  const hasOpeningCash = (currentRecord.denoms.openingCash || 0) > 0;
  const totalHighItems = highValueAccountsCount + highAnamatCount;

  return (
    <div className="bg-white rounded-2xl border-2 border-emerald-600/40 shadow-sm overflow-hidden">
      {/* BY CASH & OTHER ACCOUNTS Menu Header Bar */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div
          onClick={onToggleExpand}
          className="flex items-center gap-2.5 cursor-pointer select-none flex-1 min-w-[240px]"
        >
          <span className="p-2 bg-emerald-400/20 text-emerald-300 rounded-xl border border-emerald-400/30">
            <Banknote className="w-5 h-5" />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black tracking-wide text-white">
                {isMr ? 'रोख रक्कम मेनू (BY CASH • CASH DENO, OTHER व जादा अनामत)' : 'BY CASH • Cash Deno, Other & Extra Deposits'}
              </h2>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">
                {cashDateKey}
              </span>
              {currentRecord.savedAt && !unsavedEditsSinceLastSave && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500 text-white border border-emerald-300">
                  ✓ सेव केलेले
                </span>
              )}
              {totalHighItems > 0 && (
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-rose-600 text-white border border-rose-400">
                  ₹10,000+ नोंदी: {totalHighItems}
                </span>
              )}
            </div>
            <p className="text-[11px] text-emerald-100/90 mt-0.5">
              {isMr
                ? 'दररोजचा रोख व्यवहार तारीखानुसार सेव करा • नोटा, इतर सर्व खाती व जादा अनामत रक्कम (₹10,000+ ठळक)'
                : 'Save daily cash register by date • Denominations, Other Accounts & Extra Deposits (>₹10k highlighted)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="bg-white/15 border border-white/25 rounded-xl px-3 py-1.5 flex items-center gap-3">
            <div>
              <div className="text-[10px] text-emerald-200 font-semibold">DENO CASH</div>
              <div className="text-sm font-mono font-black text-white">
                ₹{denoCashTotal.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="h-6 w-px bg-white/20" />
            <div>
              <div className="text-[10px] text-amber-200 font-semibold">TOTAL CASH</div>
              <div className="text-sm font-mono font-black text-amber-300">
                ₹{totalCashGrand.toLocaleString('en-IN')}
              </div>
            </div>
            {anamatTotal > 0 && (
              <>
                <div className="h-6 w-px bg-white/20" />
                <div>
                  <div className="text-[10px] text-purple-200 font-semibold">जादा अनामत</div>
                  <div className="text-sm font-mono font-black text-purple-200">
                    ₹{anamatTotal.toLocaleString('en-IN')}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsPrintModalOpen(true)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border border-blue-400/50 shadow-xs transition"
            title={isMr ? 'संपूर्ण रोख रक्कम मेनू A4 प्रिंट व PDF पहा' : 'Open Complete Cash Menu A4 Print & PDF'}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isMr ? 'संपूर्ण प्रिंट' : 'Full Print'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleExpand}
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border border-white/20 transition"
          >
            <span>{isExpanded ? (isMr ? 'संक्षिप्त करा' : 'Collapse') : (isMr ? 'मेनू उघडा' : 'Open')}</span>
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 sm:p-5 space-y-4 bg-slate-50/70 animate-in fade-in">
          {/* DAILY DATE SELECTION & SAVE TOOLBAR */}
          <div className="bg-white rounded-xl border border-slate-300 p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Calendar className="w-4 h-4 text-emerald-700" />
                <span>{isMr ? 'व्यवहार तारीख:' : 'Register Date:'}</span>
              </div>

              <input
                type="date"
                value={ddmmyyyyToIsoInput(cashDateKey)}
                onChange={e => {
                  const next = isoInputToDdmmyyyy(e.target.value);
                  if (next) setCashDateKey(next);
                }}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                aria-label="Select Cash Register Date"
              />

              <button
                type="button"
                onClick={() => setCashDateKey(todayKey)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  cashDateKey === todayKey
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                }`}
              >
                {isMr ? `आज (${todayKey})` : `Today (${todayKey})`}
              </button>

              <button
                type="button"
                onClick={() => setShowSavedHistory(prev => !prev)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 flex items-center gap-1.5 cursor-pointer transition"
              >
                <History className="w-3.5 h-3.5" />
                <span>
                  {isMr
                    ? `दररोज सेव केलेले (${savedHistoryRows.length})`
                    : `Saved Days (${savedHistoryRows.length})`}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentRecord.savedAt && (
                <span className="text-[11px] font-mono text-slate-500">
                  {isMr ? 'शेवटचे सेव: ' : 'Saved: '}
                  {new Date(currentRecord.savedAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}
                </span>
              )}

              <button
                type="button"
                onClick={handleSaveDailyEntry}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs transition ${
                  unsavedEditsSinceLastSave || !currentRecord.savedAt
                    ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isMr
                    ? `दररोज सेव करा (${cashDateKey})`
                    : `Save Daily Register (${cashDateKey})`}
                </span>
              </button>
            </div>
          </div>

          {justSavedNotice && (
            <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{justSavedNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setJustSavedNotice(null)}
                className="text-emerald-700 hover:text-emerald-950 font-black px-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* SAVED DAILY REGISTER HISTORY TABLE */}
          {showSavedHistory && (
            <div className="bg-white rounded-xl border-2 border-indigo-200 overflow-hidden shadow-xs animate-in fade-in">
              <div className="bg-indigo-50 px-4 py-2 border-b border-indigo-200 flex items-center justify-between">
                <span className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-indigo-700" />
                  <span>{isMr ? 'दररोज सेव केलेल्या रोख व्यवहारांची यादी (तारीखनुसार)' : 'Daily Saved Cash Register History'}</span>
                </span>
                <span className="text-[11px] text-indigo-700 font-semibold">
                  {isMr ? 'तारीख उघडण्यासाठी क्लिक करा' : 'Click a date row to load'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">तारीख</th>
                      <th className="px-3 py-2 text-right">DENO CASH</th>
                      <th className="px-3 py-2 text-right">OTHER खाती</th>
                      <th className="px-3 py-2 text-right">TOTAL CASH</th>
                      <th className="px-3 py-2 text-right">जादा अनामत</th>
                      <th className="px-3 py-2 text-right">निव्वळ स्वतःची रोख</th>
                      <th className="px-3 py-2">सेव वेळ</th>
                      <th className="px-3 py-2 text-center">कृती</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {savedHistoryRows.map(row => {
                      const isRowActive = row.dateKey === cashDateKey;
                      return (
                        <tr
                          key={row.dateKey}
                          onClick={() => setCashDateKey(row.dateKey)}
                          className={`cursor-pointer transition ${
                            isRowActive ? 'bg-emerald-50/90 font-bold' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-3 py-2 font-mono font-bold text-slate-900">
                            {row.dateKey}
                            {isRowActive && (
                              <span className="ml-1.5 text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded">
                                सक्रिय
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-mono">₹{row.denoCash.toLocaleString('en-IN')}</td>
                          <td className="px-3 py-2 text-right font-mono">₹{row.otherTotal.toLocaleString('en-IN')}</td>
                          <td className="px-3 py-2 text-right font-mono font-black text-slate-900">
                            ₹{row.totalCash.toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-purple-800">
                            ₹{row.anamatTotal.toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-black text-emerald-800">
                            ₹{row.netOwnCash.toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-500">
                            {row.savedAt
                              ? new Date(row.savedAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')
                              : 'ऑटो-सेव्ह'}
                          </td>
                          <td className="px-3 py-2 text-center" onClick={e => e.stopPropagation()}>
                            {savedHistoryRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSavedCashDate(row.dateKey)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                title="हटवा"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ROW 1: TWO-COLUMN SPREADSHEET LAYOUT: LEFT = CASH DENO, RIGHT = OTHER */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT PANEL: CASH DENO (500, 200, 100, 50, 20, 10) */}
            <div className="lg:col-span-5 bg-white rounded-xl border-2 border-slate-300 shadow-xs overflow-hidden">
              <div className="bg-indigo-100 border-b-2 border-slate-300 px-3 py-2 text-center font-black text-sm text-slate-900 tracking-wide">
                CASH DENO
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-emerald-50 border-b border-slate-300 text-slate-800 font-black">
                      <th className="py-2 px-3 border-r border-slate-300 text-center w-24">DENO</th>
                      <th className="py-2 px-3 border-r border-slate-300 text-center">COUNT</th>
                      <th className="py-2 px-3 text-right w-28">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {DENOMINATIONS.map(denom => {
                      const count = currentRecord.denoms[denom.key] || 0;
                      const subtotal = count * denom.value;
                      return (
                        <tr key={denom.key} className="hover:bg-slate-50/80">
                          <td className="py-2 px-2.5 border-r border-slate-200 bg-orange-50/70 text-center">
                            <span
                              className={`inline-block w-14 py-1 rounded-md text-xs font-black border ${denom.badgeClass}`}
                            >
                              ₹{denom.label}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 border-r border-slate-200">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => updateDenomField(denom.key, count - 1)}
                                disabled={count <= 0}
                                className="w-6 h-7 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-35 text-slate-700 flex items-center justify-center cursor-pointer"
                                aria-label={`Decrease ${denom.label}`}
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={count === 0 ? '' : count}
                                placeholder="0"
                                onFocus={e => e.target.select()}
                                onChange={e => updateDenomField(denom.key, parseInt(e.target.value || '0', 10))}
                                className="w-16 h-7 px-1.5 text-center font-mono font-black text-sm bg-slate-50 border border-slate-300 rounded text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-600"
                                aria-label={`₹${denom.label} note count`}
                              />
                              <button
                                type="button"
                                onClick={() => updateDenomField(denom.key, count + 1)}
                                className="w-6 h-7 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-center cursor-pointer"
                                aria-label={`Increase ${denom.label}`}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-black text-sm text-slate-900">
                            {subtotal.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      );
                    })}

                    {/* Optional Coins row */}
                    <tr className="bg-slate-50/70">
                      <td className="py-2 px-2.5 border-r border-slate-200 text-center font-sans text-[11px] font-bold text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5 text-amber-600" />
                          <span>नाणी (₹)</span>
                        </span>
                      </td>
                      <td className="py-1.5 px-2 border-r border-slate-200 text-center">
                        <input
                          type="number"
                          min={0}
                          value={currentRecord.denoms.coinsAmount === 0 ? '' : currentRecord.denoms.coinsAmount}
                          placeholder="0"
                          onFocus={e => e.target.select()}
                          onChange={e => updateDenomField('coinsAmount', parseInt(e.target.value || '0', 10))}
                          className="w-24 h-7 px-2 text-center font-mono font-bold text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-emerald-600"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-slate-700">
                        {(currentRecord.denoms.coinsAmount || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-400">
                      <td colSpan={2} className="bg-emerald-700 text-white py-2.5 px-3 font-sans font-black text-xs">
                        DENO CASH ({totalNoteCount} नोटा)
                      </td>
                      <td className="bg-white py-2.5 px-3 text-right font-mono font-black text-base text-slate-950 border-l border-slate-300">
                        {denoCashTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Opening Drawer Cash & Kiosk Reconciliation helper */}
              <div className="border-t border-slate-200 p-3 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Calculator className="w-3.5 h-3.5 text-blue-600" />
                    <span>{isMr ? 'सुरुवातीची रोख (Opening Cash ₹):' : 'Opening Drawer Cash (₹):'}</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={currentRecord.denoms.openingCash === 0 ? '' : currentRecord.denoms.openingCash}
                    placeholder="उदा. 100000"
                    onFocus={e => e.target.select()}
                    onChange={e => updateDenomField('openingCash', parseInt(e.target.value || '0', 10))}
                    className="w-28 px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold text-xs text-right text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-1">
                  <span>जमा (+): ₹{cashInAmount.toLocaleString('en-IN')} | वाटप (-): ₹{cashOutAmount.toLocaleString('en-IN')}</span>
                  <span className={`font-mono font-bold ${netCashChange < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    व्यवहार फरक: {netCashChange < 0 ? '-' : netCashChange > 0 ? '+' : ''}₹{Math.abs(netCashChange).toLocaleString('en-IN')}
                  </span>
                </div>

                {hasOpeningCash && (
                  <div
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border flex items-center gap-1.5 ${
                      drawerVariance === 0
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : drawerVariance > 0
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                  >
                    {drawerVariance === 0 ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      अपेक्षित गल्ला: ₹{expectedDrawerCash.toLocaleString('en-IN')} •{' '}
                      {drawerVariance === 0
                        ? 'ताळमेळ बरोबर ✓'
                        : drawerVariance > 0
                          ? `+₹${drawerVariance.toLocaleString('en-IN')} जास्त`
                          : `-₹${Math.abs(drawerVariance).toLocaleString('en-IN')} कमी`}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT PANEL: OTHER (ALL ACCOUNTS + AUTO DENO CASH + TOTAL CASH) */}
            <div className="lg:col-span-7 bg-white rounded-xl border-2 border-slate-300 shadow-xs overflow-hidden">
              <div className="bg-red-600 text-white px-4 py-2 flex items-center justify-between border-b-2 border-slate-300">
                <span className="font-black text-sm tracking-wider">OTHER (इतर सर्व खाते व एकूण रोख)</span>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="bg-black/25 px-2 py-0.5 rounded font-bold">
                    ₹10,000 पेक्षा जास्त रक्कम ठळक
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <tbody className="divide-y divide-slate-200">
                    {/* Row 1: Auto-linked DENO CASH from left CASH DENO table */}
                    {(() => {
                      const isDenoHigh = denoCashTotal > HIGH_ACCOUNT_THRESHOLD;
                      return (
                        <tr className={isDenoHigh ? 'bg-amber-100/80 border-l-4 border-l-rose-600' : 'bg-slate-50'}>
                          <td className={`py-2 px-3 border-r border-slate-200 ${isDenoHigh ? 'font-black text-sm text-slate-950' : 'font-bold text-slate-800'}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span>DENO CASH</span>
                              <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded border border-emerald-200">
                                नोटांमधून आपोआप
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right w-44">
                            <div className="flex items-center justify-end gap-1.5">
                              {isDenoHigh && (
                                <span className="text-[10px] font-black bg-rose-600 text-white px-1.5 py-0.5 rounded">
                                  &gt;10k
                                </span>
                              )}
                              <span
                                className={`font-mono ${
                                  isDenoHigh
                                    ? 'text-base font-black text-rose-900'
                                    : 'text-sm font-bold text-slate-900'
                                }`}
                              >
                                {denoCashTotal.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </td>
                          <td className="w-9 text-center text-slate-300">-</td>
                        </tr>
                      );
                    })()}

                    {/* Editable Other Accounts */}
                    {currentRecord.otherAccounts.map(acc => {
                      const amt = Number(acc.amount) || 0;
                      const isHigh = amt > HIGH_ACCOUNT_THRESHOLD;
                      return (
                        <tr
                          key={acc.id}
                          className={`transition ${
                            isHigh
                              ? 'bg-amber-100/90 border-l-4 border-l-rose-600 hover:bg-amber-200/70'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          {/* Editable Account Name */}
                          <td className="py-1.5 px-2.5 border-r border-slate-200">
                            <div className="flex items-center gap-1.5">
                              <Pencil className={`w-3 h-3 shrink-0 ${isHigh ? 'text-rose-600' : 'text-slate-300'}`} />
                              <input
                                type="text"
                                value={acc.name}
                                onChange={e => updateOtherAccount(acc.id, { name: e.target.value })}
                                className={`w-full bg-transparent px-1.5 py-1 rounded border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none transition ${
                                  isHigh
                                    ? 'font-black text-sm text-slate-950'
                                    : 'font-semibold text-xs text-slate-800'
                                }`}
                                placeholder="खात्याचे नाव लिहा..."
                                aria-label="Account Name"
                              />
                            </div>
                          </td>

                          {/* Amount Input + >10,000 Bold Indicator */}
                          <td className="py-1.5 px-2.5 text-right w-44">
                            <div className="flex items-center justify-end gap-1.5">
                              {isHigh && (
                                <span className="text-[10px] font-black bg-rose-600 text-white px-1.5 py-0.5 rounded shrink-0">
                                  &gt;10k
                                </span>
                              )}
                              <input
                                type="number"
                                min={0}
                                value={amt === 0 ? '' : amt}
                                placeholder="0"
                                onFocus={e => e.target.select()}
                                onChange={e => updateOtherAccount(acc.id, { amount: parseInt(e.target.value || '0', 10) })}
                                className={`w-28 px-2 py-1 text-right font-mono rounded border focus:outline-none transition ${
                                  isHigh
                                    ? 'font-black text-base text-rose-950 bg-rose-50 border-rose-400 focus:border-rose-600 shadow-2xs'
                                    : 'font-bold text-xs text-slate-900 bg-slate-50 border-slate-300 focus:bg-white focus:border-blue-500'
                                }`}
                                aria-label={`${acc.name} amount`}
                              />
                            </div>
                          </td>

                          {/* Delete row */}
                          <td className="py-1.5 px-1.5 text-center w-9">
                            <button
                              type="button"
                              onClick={() => handleRemoveOtherAccount(acc.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer transition"
                              title="हे खाते काढून टाका"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot>
                    {/* Sub-row Add Account + Action Controls */}
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td colSpan={3} className="py-2 px-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={handleAddOtherAccount}
                            className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer shadow-2xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isMr ? 'नवीन खाते जोडा' : 'Add Account'}</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-500 font-mono">
                              इतर खाती बेरीज: ₹{otherAccountsTotal.toLocaleString('en-IN')}
                            </span>
                            <button
                              type="button"
                              onClick={() => setIsPrintModalOpen(true)}
                              className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold rounded-lg border border-slate-300 flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              <span>{isMr ? 'संपूर्ण प्रिंट (A4)' : 'Full Print (A4)'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleZeroAmountsOnly}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold rounded-lg border border-rose-200 flex items-center gap-1 cursor-pointer"
                              title="सर्व खात्यांची नावे तशीच ठेवून रक्कम शून्य करा"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>रक्कम ० करा</span>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>

                    {/* TOTAL CASH FOOTER ROW */}
                    <tr className="border-t-2 border-slate-400">
                      <td className="bg-lime-400 py-2.5 px-3 font-black text-sm text-slate-950 border-r border-slate-300">
                        TOTAL CASH (एकूण रोख रक्कम)
                      </td>
                      <td className="bg-lime-300 py-2.5 px-3 text-right font-mono font-black text-lg text-slate-950">
                        ₹{totalCashGrand.toLocaleString('en-IN')}
                      </td>
                      <td className="bg-lime-300" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

          {/* ROW 2: EXTRA ANAMAT TABLE (जादा अनामत रक्कम) + NET CASH RECONCILIATION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* EXTRA ANAMAT / DEPOSIT TABLE */}
            <div className="lg:col-span-7 bg-white rounded-xl border-2 border-purple-300 shadow-xs overflow-hidden">
              <div className="bg-purple-700 text-white px-4 py-2 flex items-center justify-between border-b-2 border-purple-300">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-amber-300" />
                  <span className="font-black text-sm tracking-wide">
                    {isMr ? 'जादा अनामत रक्कम (EXTRA ANAMAT / ठेवलेली रक्कम)' : 'EXTRA ANAMAT / EXCESS DEPOSITS KEPT'}
                  </span>
                </div>
                <span className="text-[10px] bg-black/25 px-2 py-0.5 rounded font-bold">
                  ₹10,000+ ठळक
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-purple-50 border-b border-purple-200 text-purple-950 font-black">
                      <th className="py-2 px-3 border-r border-purple-200 text-left">
                        {isMr ? 'व्यक्ती / अनामत तपशील नाव (बदलता येते)' : 'Depositor / Anamat Name (Editable)'}
                      </th>
                      <th className="py-2 px-3 text-right w-44">
                        {isMr ? 'ठेवलेली रक्कम (₹)' : 'Deposit Amount (₹)'}
                      </th>
                      <th className="py-2 px-1.5 text-center w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(currentRecord.extraAnamatAccounts || []).length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-4 px-3 text-center text-xs text-slate-400">
                          {isMr
                            ? 'कोणतीही जादा अनामत रक्कम नोंदवलेली नाही. खालील बटनाने नवीन अनामत जोडा.'
                            : 'No excess deposits recorded. Click Add Anamat below.'}
                        </td>
                      </tr>
                    ) : (
                      (currentRecord.extraAnamatAccounts || []).map(acc => {
                        const amt = Number(acc.amount) || 0;
                        const isHigh = amt > HIGH_ACCOUNT_THRESHOLD;
                        return (
                          <tr
                            key={acc.id}
                            className={`transition ${
                              isHigh
                                ? 'bg-amber-100/90 border-l-4 border-l-rose-600 hover:bg-amber-200/70'
                                : 'hover:bg-purple-50/40'
                            }`}
                          >
                            <td className="py-1.5 px-2.5 border-r border-slate-200">
                              <div className="flex items-center gap-1.5">
                                <Pencil className={`w-3 h-3 shrink-0 ${isHigh ? 'text-rose-600' : 'text-purple-300'}`} />
                                <input
                                  type="text"
                                  value={acc.name}
                                  onChange={e => updateAnamatAccount(acc.id, { name: e.target.value })}
                                  className={`w-full bg-transparent px-1.5 py-1 rounded border border-transparent hover:border-purple-300 focus:border-purple-600 focus:bg-white focus:outline-none transition ${
                                    isHigh
                                      ? 'font-black text-sm text-slate-950'
                                      : 'font-semibold text-xs text-slate-800'
                                  }`}
                                  placeholder="व्यक्ती किंवा अनामत नाव लिहा..."
                                  aria-label="Anamat Depositor Name"
                                />
                              </div>
                            </td>

                            <td className="py-1.5 px-2.5 text-right w-44">
                              <div className="flex items-center justify-end gap-1.5">
                                {isHigh && (
                                  <span className="text-[10px] font-black bg-rose-600 text-white px-1.5 py-0.5 rounded shrink-0">
                                    &gt;10k
                                  </span>
                                )}
                                <input
                                  type="number"
                                  min={0}
                                  value={amt === 0 ? '' : amt}
                                  placeholder="0"
                                  onFocus={e => e.target.select()}
                                  onChange={e => updateAnamatAccount(acc.id, { amount: parseInt(e.target.value || '0', 10) })}
                                  className={`w-28 px-2 py-1 text-right font-mono rounded border focus:outline-none transition ${
                                    isHigh
                                      ? 'font-black text-base text-rose-950 bg-rose-50 border-rose-400 focus:border-rose-600 shadow-2xs'
                                      : 'font-bold text-xs text-slate-900 bg-slate-50 border-slate-300 focus:bg-white focus:border-purple-600'
                                  }`}
                                  aria-label={`${acc.name} deposit amount`}
                                />
                              </div>
                            </td>

                            <td className="py-1.5 px-1.5 text-center w-9">
                              <button
                                type="button"
                                onClick={() => handleRemoveAnamatAccount(acc.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer transition"
                                title="ही अनामत नोंद काढून टाका"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>

                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td colSpan={3} className="py-2 px-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={handleAddAnamatAccount}
                            className="px-2.5 py-1 bg-purple-700 hover:bg-purple-600 text-white text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer shadow-2xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isMr ? 'नवीन अनामत जोडा' : 'Add Anamat'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleZeroAnamatOnly}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold rounded-lg border border-rose-200 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{isMr ? 'अनामत ० करा' : 'Zero Anamat'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>

                    <tr className="border-t-2 border-purple-400">
                      <td className="bg-purple-200 py-2.5 px-3 font-black text-sm text-purple-950 border-r border-purple-300">
                        TOTAL ANAMAT (एकूण जादा अनामत)
                      </td>
                      <td className="bg-purple-100 py-2.5 px-3 text-right font-mono font-black text-lg text-purple-950">
                        ₹{anamatTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="bg-purple-100" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* RIGHT SUMMARY CARD: TOTAL CASH VS EXTRA ANAMAT = NET OWN CASH */}
            <div className="lg:col-span-5 bg-white rounded-xl border-2 border-slate-300 shadow-xs overflow-hidden">
              <div className="bg-slate-900 text-white px-4 py-2 font-black text-sm tracking-wide flex items-center justify-between">
                <span>{isMr ? 'दैनिक रोख व अनामत हिशोब सारांश' : 'Daily Cash & Deposit Summary'}</span>
                <span className="text-[11px] font-mono bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-bold">
                  {cashDateKey}
                </span>
              </div>

              <div className="p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="font-bold text-slate-700">1. DENO CASH (नोटा व नाणी एकूण)</span>
                  <span className="font-mono font-black text-slate-900 text-sm">
                    ₹{denoCashTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="font-bold text-slate-700">2. OTHER खाती बेरीज</span>
                  <span className="font-mono font-black text-slate-900 text-sm">
                    ₹{otherAccountsTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex items-center justify-between py-2 px-3 bg-lime-100 rounded-lg border border-lime-300">
                  <span className="font-black text-slate-950">एकूण रोख (TOTAL CASH)</span>
                  <span className="font-mono font-black text-base text-slate-950">
                    ₹{totalCashGrand.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex items-center justify-between py-2 px-3 bg-purple-50 rounded-lg border border-purple-200">
                  <span className="font-bold text-purple-950">(-) जादा अनामत रक्कम (Extra Anamat)</span>
                  <span className="font-mono font-black text-sm text-purple-900">
                    - ₹{anamatTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div
                  className={`flex items-center justify-between py-2.5 px-3 rounded-xl border-2 ${
                    netOwnCash >= 0
                      ? 'bg-emerald-700 text-white border-emerald-800'
                      : 'bg-rose-700 text-white border-rose-800'
                  }`}
                >
                  <div>
                    <div className="font-black text-xs sm:text-sm">
                      {isMr ? 'निव्वळ स्वतःची शिल्लक (NET OWN CASH)' : 'NET OWN CASH'}
                    </div>
                    <div className="text-[10px] opacity-85">
                      {isMr ? 'TOTAL CASH मधून जादा अनामत वजा करून' : 'TOTAL CASH minus Extra Deposits'}
                    </div>
                  </div>
                  <span className="font-mono font-black text-lg">
                    {netOwnCash < 0 ? '-' : ''}₹{Math.abs(netOwnCash).toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="pt-1 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleSaveDailyEntry}
                    className="flex-1 py-2 px-3 bg-emerald-700 hover:bg-emerald-600 text-white font-black text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isMr ? 'आजचा संपूर्ण तक्ता सेव करा' : 'Save Complete Daily Sheet'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(true)}
                    className="py-2 px-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl border border-blue-700 flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{isMr ? 'संपूर्ण प्रिंट' : 'Full Print'}</span>
                  </button>
                </div>

                {plannerTotals && (
                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 font-mono">
                    <span>खर्च: ₹{plannerTotals.pettyExpensesTotal.toLocaleString('en-IN')} · पिग्मी रोज: ₹{plannerTotals.pigmyDailyTotal.toLocaleString('en-IN')}</span>
                    <span>बाकी पगार+हप्ते: ₹{(plannerTotals.staffPendingAmount + plannerTotals.loanPendingAmount).toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ROW 3: PETTY EXPENSES, STAFF SALARIES, LOAN EMIs & PIGMY PLANNER */}
          <CashPlannerPanel
            cashDateKey={cashDateKey}
            netOwnCash={netOwnCash}
            onPlannerTotalsChange={setPlannerTotals}
            onPlannerStoreChange={setPlannerStore}
            lang={lang}
          />
        </div>
      )}

      {/* Isolated Complete A4 Print & Multi-Page PDF Modal for रोख रक्कम मेनू */}
      <ByCashPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        cashDateKey={cashDateKey}
        denoms={currentRecord.denoms}
        otherAccounts={currentRecord.otherAccounts}
        extraAnamatAccounts={currentRecord.extraAnamatAccounts || []}
        denoCashTotal={denoCashTotal}
        totalNoteCount={totalNoteCount}
        otherAccountsTotal={otherAccountsTotal}
        anamatTotal={anamatTotal}
        totalCashGrand={totalCashGrand}
        netOwnCash={netOwnCash}
        netCashChange={netCashChange}
        cashInAmount={cashInAmount}
        cashOutAmount={cashOutAmount}
        expectedDrawerCash={expectedDrawerCash}
        drawerVariance={drawerVariance}
        plannerStore={plannerStore}
        savedAt={currentRecord.savedAt}
        lang={lang}
      />
    </div>
  );
};
