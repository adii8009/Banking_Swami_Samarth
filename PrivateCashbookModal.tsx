import React, { useState, useMemo, useEffect } from 'react';
import { CashbookEntry, CashbookCategory, KioskTransaction } from '../types/banking';
import { auditKioskTransactions } from '../utils/kioskTransactionAuditor';
import { REPORT_DATE_DEFAULT } from '../data/mockKioskTransactions';
import { ByCashDenominationMenu, getTodayDDMMYYYY } from './ByCashDenominationMenu';
import { 
  Lock, Unlock, ShieldCheck, DollarSign, PlusCircle, MinusCircle, 
  Trash2, X, Download, ArrowDownRight, ArrowUpRight,
  Tag, PieChart, Banknote, BookOpen
} from 'lucide-react';

interface PrivateCashbookModalProps {
  cashbookEntries: CashbookEntry[];
  onAddEntry: (entry: Omit<CashbookEntry, 'id' | 'timestamp'>) => void;
  onDeleteEntry: (id: string) => void;
  onClose: () => void;
  kioskTransactions?: KioskTransaction[];
  onDailyCashSaved?: (info: {
    dateKey: string;
    denoCashTotal: number;
    otherAccountsTotal: number;
    totalCashGrand: number;
    anamatTotal: number;
    netOwnCash: number;
  }) => void;
  initialSection?: 'ledger' | 'cash_menu';
  lang?: 'mr' | 'en';
}

const STORAGE_PIN_KEY = 'swami_samarth_vault_pin_v1';
const DEFAULT_PIN = '1234';

interface CategoryTagConfig {
  id: CashbookCategory;
  labelMr: string;
  labelEn: string;
  quickTitleMr: string;
  quickTitleEn: string;
}

const INCOME_CATEGORY_TAGS: CategoryTagConfig[] = [
  { id: 'app_fee', labelMr: 'अर्ज सेवा शुल्क (₹१०)', labelEn: 'Application Fee', quickTitleMr: 'अर्ज सेवा शुल्क जमा', quickTitleEn: 'Application Fee Receipt' },
  { id: 'xerox_print', labelMr: 'झेरॉक्स / प्रिंटिंग', labelEn: 'Xerox / Printing', quickTitleMr: 'झेरॉक्स व प्रिंटिंग शुल्क', quickTitleEn: 'Xerox & Printing Charges' },
  { id: 'other_income', labelMr: 'इतर जमा', labelEn: 'Other Income', quickTitleMr: 'इतर सेवा जमा', quickTitleEn: 'Other Service Income' }
];

const EXPENSE_CATEGORY_TAGS: CategoryTagConfig[] = [
  { id: 'staff_salary', labelMr: 'कामगार पगार (Staff Salary)', labelEn: 'Staff Salary', quickTitleMr: 'कामगार पगार वाटप', quickTitleEn: 'Staff Salary Payment' },
  { id: 'loan_emi', labelMr: 'कर्जाचा हप्ता (Loan EMI)', labelEn: 'Loan EMI', quickTitleMr: 'कर्ज हप्ता भरणा (EMI)', quickTitleEn: 'Loan EMI Installment' },
  { id: 'pigmy', labelMr: 'पिग्मी बचत (Pigmy)', labelEn: 'Pigmy', quickTitleMr: 'दैनिक पिग्मी भरणा', quickTitleEn: 'Daily Pigmy Deposit' },
  { id: 'utility_bills', labelMr: 'युटिलिटी बिले (Utility Bills)', labelEn: 'Utility Bills', quickTitleMr: 'वीज / इंटरनेट / युटिलिटी बिल', quickTitleEn: 'Electricity / Internet Utility Bill' },
  { id: 'tea_refreshment', labelMr: 'चहा व नाश्ता', labelEn: 'Tea & Refreshments', quickTitleMr: 'चहा व नाश्ता खर्च', quickTitleEn: 'Tea & Refreshments' },
  { id: 'paper_rim', labelMr: 'A4 कागद खरेदी', labelEn: 'A4 Paper', quickTitleMr: 'A4 कागद रिम खरेदी', quickTitleEn: 'A4 Paper Rim Purchase' },
  { id: 'printer_ink', labelMr: 'प्रिंटर शाई / टोनर', labelEn: 'Printer Ink/Toner', quickTitleMr: 'प्रिंटर शाई / टोनर रिफिल', quickTitleEn: 'Printer Ink / Toner' },
  { id: 'stationery', labelMr: 'स्टेशनरी साहित्य', labelEn: 'Stationery', quickTitleMr: 'स्टेशनरी साहित्य खर्च', quickTitleEn: 'Stationery Supplies' },
  { id: 'internet_bill', labelMr: 'इंटरनेट / वायफाय', labelEn: 'Internet Bill', quickTitleMr: 'इंटरनेट / ब्रॉडबँड बिल', quickTitleEn: 'Internet / WiFi Bill' },
  { id: 'other_expense', labelMr: 'इतर खर्च', labelEn: 'Other Expense', quickTitleMr: 'किरकोळ इतर खर्च', quickTitleEn: 'Miscellaneous Expense' }
];

const ALL_CATEGORY_META: Record<CashbookCategory, CategoryTagConfig> = [...INCOME_CATEGORY_TAGS, ...EXPENSE_CATEGORY_TAGS].reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CashbookCategory, CategoryTagConfig>
);

export interface CategorySpendingRow {
  category: CashbookCategory;
  label: string;
  count: number;
  cashSpent: number;
  onlineSpent: number;
  totalSpent: number;
  sharePct: number;
}

export function groupCashbookSpendingByCategory(
  entries: CashbookEntry[],
  isMr: boolean = true
): { rows: CategorySpendingRow[]; totalSpent: number } {
  const expenseEntries = entries.filter(e => e.type === 'expense');
  const totalSpent = expenseEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const grouped = new Map<
    CashbookCategory,
    { count: number; cashSpent: number; onlineSpent: number; totalSpent: number; fallbackLabel: string }
  >();

  expenseEntries.forEach(entry => {
    const existing = grouped.get(entry.category) || {
      count: 0,
      cashSpent: 0,
      onlineSpent: 0,
      totalSpent: 0,
      fallbackLabel: entry.categoryNameMr
    };
    const amt = Number(entry.amount) || 0;
    existing.count += 1;
    existing.totalSpent += amt;
    if (entry.paymentMode === 'cash') {
      existing.cashSpent += amt;
    } else {
      existing.onlineSpent += amt;
    }
    grouped.set(entry.category, existing);
  });

  const rows: CategorySpendingRow[] = Array.from(grouped.entries())
    .map(([category, data]) => {
      const meta = ALL_CATEGORY_META[category];
      const label = meta ? (isMr ? meta.labelMr : meta.labelEn) : data.fallbackLabel;
      const sharePct = totalSpent > 0 ? Math.round((data.totalSpent / totalSpent) * 1000) / 10 : 0;
      return {
        category,
        label,
        count: data.count,
        cashSpent: data.cashSpent,
        onlineSpent: data.onlineSpent,
        totalSpent: data.totalSpent,
        sharePct
      };
    })
    .sort((a, b) => b.totalSpent - a.totalSpent);

  return { rows, totalSpent };
}

export const PrivateCashbookModal: React.FC<PrivateCashbookModalProps> = ({
  cashbookEntries,
  onAddEntry,
  onDeleteEntry,
  onClose,
  kioskTransactions = [],
  onDailyCashSaved,
  initialSection = 'ledger',
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';

  // Secret PIN Authentication state
  const [storedPin, setStoredPin] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PIN_KEY) || DEFAULT_PIN;
    } catch {
      return DEFAULT_PIN;
    }
  });

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [activeSection, setActiveSection] = useState<'ledger' | 'cash_menu'>(initialSection);
  const [isCashMenuExpanded, setIsCashMenuExpanded] = useState(true);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  // Filter mode
  const [periodFilter, setPeriodFilter] = useState<'today' | 'month' | 'all'>('today');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<CashbookCategory | 'all'>('all');

  // New Entry Modal / Form inside Cashbook
  const [showAddForm, setShowAddForm] = useState<'income' | 'expense' | null>(null);
  const [entryTitle, setEntryTitle] = useState('');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryCategory, setEntryCategory] = useState<CashbookCategory>('other_income');
  const [entryPaymentMode, setEntryPaymentMode] = useState<'cash' | 'online'>('cash');
  const [entryNotes, setEntryNotes] = useState('');

  // Change PIN mode
  const [showChangePin, setShowChangePin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [pinChangeSuccess, setPinChangeSuccess] = useState(false);

  // Date strings
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = new Date().toISOString().slice(0, 7);

  // Handle PIN Unlock
  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === storedPin) {
      setIsUnlocked(true);
      setPinError(false);
      setPinInput('');
    } else {
      setPinError(true);
    }
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length >= 4) {
      localStorage.setItem(STORAGE_PIN_KEY, newPin.trim());
      setStoredPin(newPin.trim());
      setPinChangeSuccess(true);
      setTimeout(() => {
        setPinChangeSuccess(false);
        setShowChangePin(false);
        setNewPin('');
      }, 1500);
    }
  };

  // Period-filtered entries (used for Category Spending Summary + Ledger)
  const periodEntries = useMemo(() => {
    return cashbookEntries.filter(entry => {
      if (periodFilter === 'today') {
        return entry.date === todayStr;
      }
      if (periodFilter === 'month') {
        return entry.date.startsWith(currentMonthStr);
      }
      return true;
    }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [cashbookEntries, periodFilter, todayStr, currentMonthStr]);

  // Further filtered by optional category click
  const filteredEntries = useMemo(() => {
    if (selectedCategoryFilter === 'all') return periodEntries;
    return periodEntries.filter(e => e.category === selectedCategoryFilter);
  }, [periodEntries, selectedCategoryFilter]);

  // Grouped spending summary by category for the active period
  const categorySpendingSummary = useMemo(
    () => groupCashbookSpendingByCategory(periodEntries, isMr),
    [periodEntries, isMr]
  );

  // Aggregate Calculations
  const todayIncome = useMemo(() => {
    return cashbookEntries
      .filter(e => e.date === todayStr && e.type === 'income')
      .reduce((sum, e) => sum + e.amount, 0);
  }, [cashbookEntries, todayStr]);

  const todayExpense = useMemo(() => {
    return cashbookEntries
      .filter(e => e.date === todayStr && e.type === 'expense')
      .reduce((sum, e) => sum + e.amount, 0);
  }, [cashbookEntries, todayStr]);

  const todayBalance = todayIncome - todayExpense;

  // Filtered Period Totals
  const periodIncome = useMemo(() => {
    return filteredEntries
      .filter(e => e.type === 'income')
      .reduce((sum, e) => sum + e.amount, 0);
  }, [filteredEntries]);

  const periodExpense = useMemo(() => {
    return filteredEntries
      .filter(e => e.type === 'expense')
      .reduce((sum, e) => sum + e.amount, 0);
  }, [filteredEntries]);

  const periodBalance = periodIncome - periodExpense;

  // Latest Kiosk date & drawer audit for ByCashDenominationMenu
  const cashMenuDateInfo = useMemo(() => {
    const getDk = (t: KioskTransaction) => {
      if (t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)) return t.dateKey;
      if (t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)) return t.dateTime.slice(0, 10);
      return REPORT_DATE_DEFAULT;
    };
    const sortKey = (dk: string) => {
      const m = dk.match(/^(\d{2})-(\d{2})-(\d{4})$/);
      return m ? `${m[3]}-${m[2]}-${m[1]}` : dk;
    };
    if (kioskTransactions.length === 0) {
      const todayKey = getTodayDDMMYYYY();
      return {
        dateKey: todayKey,
        audit: auditKioskTransactions([])
      };
    }
    const keys = Array.from(new Set(kioskTransactions.map(getDk)));
    keys.sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
    const latestKey = keys[0];
    const scoped = kioskTransactions.filter(t => getDk(t) === latestKey);
    return {
      dateKey: latestKey,
      audit: auditKioskTransactions(scoped)
    };
  }, [kioskTransactions]);

  const handleSelectQuickCategoryTag = (tag: CategoryTagConfig) => {
    setEntryCategory(tag.id);
    const knownPlaceholders = [...INCOME_CATEGORY_TAGS, ...EXPENSE_CATEGORY_TAGS].flatMap(t => [
      t.quickTitleMr,
      t.quickTitleEn
    ]);
    if (!entryTitle.trim() || knownPlaceholders.includes(entryTitle.trim())) {
      setEntryTitle(isMr ? tag.quickTitleMr : tag.quickTitleEn);
    }
  };

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showAddForm) return;
    const amt = parseFloat(entryAmount);
    if (isNaN(amt) || amt <= 0 || !entryTitle.trim()) return;

    const meta = ALL_CATEGORY_META[entryCategory];
    const catNameMr = meta
      ? meta.labelMr
      : showAddForm === 'income'
        ? 'इतर जमा'
        : 'इतर खर्च';

    onAddEntry({
      date: new Date().toISOString().slice(0, 10),
      type: showAddForm,
      amount: amt,
      title: entryTitle.trim(),
      category: entryCategory,
      categoryNameMr: catNameMr,
      paymentMode: entryPaymentMode,
      notes: entryNotes.trim() || undefined
    });

    // Reset Form
    setShowAddForm(null);
    setEntryTitle('');
    setEntryAmount('');
    setEntryNotes('');
  };

  const exportCashbookToCSV = () => {
    const BOM = '\uFEFF';
    const headers = ['तारीख', 'वेळ', 'प्रकार', 'तपशील', 'वर्गवारी', 'रक्कम (₹)', 'पेमेंट मोड', 'अर्ज संदर्भ', 'टीप'];
    const rows = filteredEntries.map(e => [
      `"${e.date}"`,
      `"${new Date(e.timestamp).toLocaleTimeString('mr-IN')}"`,
      `"${e.type === 'income' ? 'जमा (पैसे आले)' : 'खर्च (पैसे गेले)'}"`,
      `"${e.title.replace(/"/g, '""')}"`,
      `"${e.categoryNameMr}"`,
      `"${e.amount}"`,
      `"${e.paymentMode === 'cash' ? 'रोख' : 'ऑनलाइन'}"`,
      `"${e.applicationId || '-'}"`,
      `"${(e.notes || '').replace(/"/g, '""')}"`
    ].join(','));

    const csvContent = BOM + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Hishob_Vahi_${periodFilter}_${todayStr}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5 overflow-y-auto backdrop-blur-xs">
      <div className={`relative w-full ${isUnlocked && activeSection === 'cash_menu' ? 'max-w-6xl' : 'max-w-4xl'} bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-slate-700 transition-all`}>
        
        {/* Top Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white px-6 py-4 flex items-center justify-between border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shadow-xs ${isUnlocked ? 'bg-emerald-600/30 text-emerald-400 border-emerald-500/40' : 'bg-amber-600/30 text-amber-400 border-amber-500/40'}`}>
              {isUnlocked ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold">
                  {isMr ? 'संचालक गुप्त हिशोब वही (Private Cashbook)' : 'Private Operator Cashbook'}
                </h2>
                <span className="text-[10px] bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded">
                  {isMr ? 'गोपनीय व संरक्षित' : 'Confidential'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isMr ? 'प्रति अर्ज ₹१० पावती व जमा-खर्च हिशोब (मेन पेजवर कोणासही दिसत नाही)' : 'Hidden from main screen • ₹10 fee & expense ledger'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isUnlocked && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600/30 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 rounded-lg text-xs font-semibold transition"
                title="त्वरित लॉक करा (Lock Vault)"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isMr ? 'त्वरित लॉक करा' : 'Lock'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* LOCKED STATE: PIN Verification Screen */}
        {!isUnlocked ? (
          <div className="p-8 sm:p-12 bg-slate-900 text-white flex flex-col items-center justify-center text-center space-y-6 min-h-[420px]">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center text-amber-400 shadow-inner">
              <Lock className="w-8 h-8" />
            </div>

            <div className="max-w-md space-y-2">
              <h3 className="text-xl font-bold">
                {isMr ? 'संचालक गुप्त पिन (PIN) टाका' : 'Enter Operator Secret PIN'}
              </h3>
              <p className="text-xs text-slate-400">
                {isMr
                  ? 'ग्राहकांना पैशांचे व्यवहार दिसू नयेत म्हणून हा विभाग लॉक आहे. हिशोब उघडण्यासाठी आपला ४ अंकी गुप्त पिन टाका.'
                  : 'Financial ledger is private. Enter your 4-digit PIN to unlock.'}
              </p>
            </div>

            <form onSubmit={handleUnlock} className="w-full max-w-xs space-y-4">
              <div className="relative">
                <input
                  type="password"
                  maxLength={6}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setPinError(false);
                  }}
                  placeholder="••••"
                  className={`w-full text-center text-2xl tracking-[0.5em] font-mono py-3 px-4 rounded-xl bg-slate-800 border focus:outline-none focus:ring-2 focus:ring-amber-500 text-white ${pinError ? 'border-rose-500 bg-rose-950/30' : 'border-slate-700'}`}
                />
              </div>

              {pinError && (
                <p className="text-xs text-rose-400 font-medium">
                  {isMr ? 'चुकीचा पिन! कृपया बरोबर पिन टाका.' : 'Incorrect PIN! Try again.'}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl shadow-lg transition text-sm cursor-pointer"
              >
                {isMr ? 'हिशोब उघडा (Unlock)' : 'Unlock Vault'}
              </button>
            </form>

            <div className="bg-slate-800/60 border border-slate-700/60 p-3 rounded-xl max-w-sm text-[11px] text-slate-400">
              <span className="font-semibold text-amber-300">टीप: </span>
              {isMr ? 'बाय-डिफॉल्ट पिन: 1234 आहे. आत गेल्यानंतर आपण हा पिन बदलू शकता.' : 'Default PIN is 1234. You can change it inside.'}
            </div>
          </div>
        ) : (
          // ==================== UNLOCKED STATE: Cashbook & Cash Menu ====================
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-100">

            {/* Section Switcher inside संचालक हिशोब: जमा-खर्च हिशोब vs रोख रक्कम मेनू */}
            <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSection('ledger')}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                    activeSection === 'ledger'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{isMr ? 'जमा-खर्च हिशोब वही (Cashbook)' : 'Income & Expense Ledger'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection('cash_menu')}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer border ${
                    activeSection === 'cash_menu'
                      ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
                      : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  <span>{isMr ? '💵 रोख रक्कम मेनू (BY CASH • नोटा, अनामत व नियोजन)' : 'Cash Menu (BY CASH)'}</span>
                </button>
              </div>

              <span className="text-[11px] text-slate-500 font-medium px-2 hidden md:inline">
                {isMr ? 'संचालक खाजगी विभाग • पिन संरक्षित' : 'Private Operator Vault • PIN Protected'}
              </span>
            </div>

            {activeSection === 'cash_menu' ? (
              <ByCashDenominationMenu
                activeDateKey={cashMenuDateInfo.dateKey}
                netCashChange={cashMenuDateInfo.audit.netCashChange}
                cashInAmount={cashMenuDateInfo.audit.cashReceivedAmount}
                cashOutAmount={cashMenuDateInfo.audit.cashDisbursedAmount}
                isExpanded={isCashMenuExpanded}
                onToggleExpand={() => setIsCashMenuExpanded(prev => !prev)}
                onDailyCashSaved={onDailyCashSaved}
                lang={lang}
              />
            ) : (
            <>
            
            {/* Top Stat Cards (Income, Expense, Balance) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              
              {/* Income */}
              <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs">
                <div className="flex items-center justify-between text-emerald-800 mb-1">
                  <span className="text-xs font-semibold">{isMr ? 'आजचे एकूण पैसे आले (जमा)' : "Today's Income"}</span>
                  <span className="p-1.5 bg-emerald-100 rounded-lg text-emerald-700">
                    <ArrowDownRight className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-black text-emerald-700 font-mono">
                  ₹ {todayIncome.toLocaleString('mr-IN')}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {isMr ? 'प्रत्येक अर्ज ₹१० + इतर जमा' : '₹10 per app + extra'}
                </p>
              </div>

              {/* Expense */}
              <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-xs">
                <div className="flex items-center justify-between text-rose-800 mb-1">
                  <span className="text-xs font-semibold">{isMr ? 'आजचे एकूण पैसे गेले (खर्च)' : "Today's Expenses"}</span>
                  <span className="p-1.5 bg-rose-100 rounded-lg text-rose-700">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-black text-rose-700 font-mono">
                  ₹ {todayExpense.toLocaleString('mr-IN')}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {isMr ? 'कागद, शाई, चहा-नाश्ता खर्च' : 'Paper, ink, refreshments'}
                </p>
              </div>

              {/* Net Balance / Cash in Hand */}
              <div className="bg-gradient-to-br from-[#002a54] to-slate-900 text-white p-4 rounded-xl shadow-md">
                <div className="flex items-center justify-between text-sky-200 mb-1">
                  <span className="text-xs font-semibold">{isMr ? 'आजची निव्वळ शिल्लक (गल्ला)' : 'Today Net Cash'}</span>
                  <span className="p-1.5 bg-white/10 rounded-lg text-amber-300">
                    <DollarSign className="w-4 h-4" />
                  </span>
                </div>
                <div className={`text-2xl font-black font-mono ${todayBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  ₹ {todayBalance.toLocaleString('mr-IN')}
                </div>
                <p className="text-[11px] text-sky-200/80 mt-1">
                  {isMr ? 'आज हातातील प्रत्यक्ष शिल्लक रोख' : 'Net cash in hand'}
                </p>
              </div>

            </div>

            {/* Action Bar (Add Income, Add Expense, Filter, Export, Change PIN) */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
              
              <div className="flex flex-wrap items-center gap-2">
                {/* Period Selector */}
                <div className="bg-slate-100 p-1 rounded-lg border border-slate-200 flex text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setPeriodFilter('today')}
                    className={`px-3 py-1.5 rounded transition ${periodFilter === 'today' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    {isMr ? 'आजचा हिशोब' : 'Today'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodFilter('month')}
                    className={`px-3 py-1.5 rounded transition ${periodFilter === 'month' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    {isMr ? 'या महिन्याचा' : 'This Month'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodFilter('all')}
                    className={`px-3 py-1.5 rounded transition ${periodFilter === 'all' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    {isMr ? 'संपूर्ण' : 'All'}
                  </button>
                </div>

                {/* Add Income Button */}
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm('income');
                    setEntryCategory('other_income');
                    setEntryTitle('झेरॉक्स / प्रिंटिंग शुल्क');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg transition cursor-pointer shadow-xs"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{isMr ? '+ जमा जोडा (Income)' : '+ Add Income'}</span>
                </button>

                {/* Add Expense Button */}
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm('expense');
                    setEntryCategory('staff_salary');
                    setEntryTitle('');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold rounded-lg transition cursor-pointer shadow-xs"
                >
                  <MinusCircle className="w-3.5 h-3.5" />
                  <span>{isMr ? '- खर्च नोंदवा (Expense)' : '- Add Expense'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* Excel Export */}
                <button
                  type="button"
                  onClick={exportCashbookToCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
                  title="हिशोब वही Excel डाऊनलोड"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>

                {/* Change PIN Button */}
                <button
                  type="button"
                  onClick={() => setShowChangePin(!showChangePin)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg border border-slate-300 transition"
                >
                  <span>{isMr ? 'पिन बदला' : 'Change PIN'}</span>
                </button>
              </div>

            </div>

            {/* Change PIN Form (Expandable) */}
            {showChangePin && (
              <form onSubmit={handleSavePin} className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-bold text-amber-900">
                  {isMr ? 'नवीन ४ अंकी गुप्त पिन सेट करा:' : 'Set New 4-Digit PIN:'}
                </span>
                <input
                  type="password"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="नवीन पिन"
                  className="px-3 py-1.5 bg-white border border-amber-400 rounded-lg font-mono text-center text-sm w-32 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg"
                >
                  {isMr ? 'पिन सेव्ह करा' : 'Save PIN'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowChangePin(false)}
                  className="text-slate-500 hover:text-slate-800"
                >
                  रद्द
                </button>
                {pinChangeSuccess && (
                  <span className="text-emerald-700 font-bold">✓ पिन यशस्वीरीत्या बदलला!</span>
                )}
              </form>
            )}

            {/* Add Entry Form Modal (Income or Expense) */}
            {showAddForm && (
              <div className={`p-4 rounded-xl border shadow-xs space-y-3 ${showAddForm === 'income' ? 'bg-emerald-50/70 border-emerald-300' : 'bg-rose-50/70 border-rose-300'}`}>
                <div className="flex items-center justify-between border-b pb-2 border-slate-200">
                  <div className="font-bold text-xs sm:text-sm text-slate-900 flex items-center gap-2">
                    {showAddForm === 'income' ? (
                      <span className="text-emerald-800 font-bold">{isMr ? '+ नवीन जमा रक्कम नोंदणी' : 'Record Income'}</span>
                    ) : (
                      <span className="text-rose-800 font-bold">{isMr ? '- नवीन खर्च नोंदणी' : 'Record Expense'}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(null)}
                    className="text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                  >
                    ✕ बंद करा
                  </button>
                </div>

                {/* Predefined Quick Category Tags */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                    <Tag className="w-3.5 h-3.5 text-slate-500" />
                    <span>{isMr ? 'तयार वर्गवारी टॅग निवडा (Category Tags):' : 'Quick Category Tags:'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(showAddForm === 'income' ? INCOME_CATEGORY_TAGS : EXPENSE_CATEGORY_TAGS).map(tag => {
                      const isActive = entryCategory === tag.id;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => handleSelectQuickCategoryTag(tag)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                            isActive
                              ? showAddForm === 'income'
                                ? 'bg-emerald-700 text-white border-emerald-800 shadow-2xs'
                                : 'bg-rose-700 text-white border-rose-800 shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {isMr ? tag.labelMr : tag.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleCreateEntry} className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  {/* Title */}
                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">
                      {isMr ? 'तपशील / कशाचे पैसे?' : 'Description / Title'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={entryTitle}
                      onChange={(e) => setEntryTitle(e.target.value)}
                      placeholder={
                        showAddForm === 'income'
                          ? 'उदा. ५ जेरॉक्स प्रती, प्रिंटिंग'
                          : 'उदा. कामगार पगार, कर्ज हप्ता, पिग्मी, वीज बिल'
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-slate-800"
                    />
                  </div>

                  {/* Amount */}
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      {isMr ? 'रक्कम (₹ रुपये)' : 'Amount (₹)'} *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={entryAmount}
                      onChange={(e) => setEntryAmount(e.target.value)}
                      placeholder="उदा. ५००"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-slate-800"
                    />
                  </div>

                  {/* Category Select (Synced with Quick Tags) */}
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      {isMr ? 'वर्गवारी (Category)' : 'Category'}
                    </label>
                    <select
                      value={entryCategory}
                      onChange={(e) => setEntryCategory(e.target.value as CashbookCategory)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium"
                    >
                      {(showAddForm === 'income' ? INCOME_CATEGORY_TAGS : EXPENSE_CATEGORY_TAGS).map(tag => (
                        <option key={tag.id} value={tag.id}>
                          {isMr ? tag.labelMr : tag.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Payment Mode */}
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      {isMr ? 'पेमेंट स्वरूप' : 'Mode'}
                    </label>
                    <select
                      value={entryPaymentMode}
                      onChange={(e) => setEntryPaymentMode(e.target.value as 'cash' | 'online')}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    >
                      <option value="cash">{isMr ? 'रोख (Cash)' : 'Cash'}</option>
                      <option value="online">{isMr ? 'ऑनलाइन (UPI / GPay)' : 'Online / UPI'}</option>
                    </select>
                  </div>

                  {/* Notes */}
                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">
                      {isMr ? 'अतिरिक्त टीप (ऐच्छिक)' : 'Notes (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={entryNotes}
                      onChange={(e) => setEntryNotes(e.target.value)}
                      placeholder="उदा. दुकानाचे नाव किंवा ग्राहक संदर्भ"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      className={`w-full py-2 px-4 rounded-lg font-bold text-white text-xs shadow-xs transition cursor-pointer ${showAddForm === 'income' ? 'bg-emerald-700 hover:bg-emerald-600' : 'bg-rose-700 hover:bg-rose-600'}`}
                    >
                      {showAddForm === 'income' ? (isMr ? 'जमा नोंदवा' : 'Save Income') : (isMr ? 'खर्च नोंदवा' : 'Save Expense')}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Category-Wise Spending Summary Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-indigo-700" />
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      {isMr ? 'वर्गवारीनुसार खर्च सारांश तक्ता (Category Spending Summary)' : 'Spending Summary by Category'}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {isMr
                        ? 'फिल्टर करण्यासाठी कोणत्याही वर्गवारीच्या ओळीवर क्लिक करा'
                        : 'Click any category row to filter the ledger below'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedCategoryFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryFilter('all')}
                      className="px-2.5 py-1 bg-indigo-100 hover:bg-indigo-200 text-indigo-900 text-[11px] font-bold rounded-lg cursor-pointer transition"
                    >
                      {isMr ? 'सर्व वर्गवारी दाखवा' : 'Show All Categories'}
                    </button>
                  )}
                  <span className="text-xs font-mono tabular-nums font-bold text-rose-800">
                    {isMr ? 'एकूण खर्च: ' : 'Total Spent: '}₹{categorySpendingSummary.totalSpent.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100/80 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2">{isMr ? 'खर्च वर्गवारी (Category)' : 'Category'}</th>
                      <th className="px-3 py-2 text-center">{isMr ? 'नोंदी' : 'Count'}</th>
                      <th className="px-3 py-2 text-right">{isMr ? 'रोख (Cash)' : 'Cash'}</th>
                      <th className="px-3 py-2 text-right">{isMr ? 'ऑनलाइन (UPI)' : 'Online'}</th>
                      <th className="px-4 py-2 text-right">{isMr ? 'एकूण खर्च (₹)' : 'Total Spent'}</th>
                      <th className="px-4 py-2 text-right w-32">{isMr ? 'टक्केवारी (%)' : 'Share'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categorySpendingSummary.rows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-4 text-center text-slate-400">
                          {isMr ? 'निवडलेल्या कालावधीत कोणताही खर्च नोंदवलेला नाही.' : 'No spending recorded in this period.'}
                        </td>
                      </tr>
                    ) : (
                      categorySpendingSummary.rows.map(row => {
                        const isSelected = selectedCategoryFilter === row.category;
                        return (
                          <tr
                            key={row.category}
                            onClick={() =>
                              setSelectedCategoryFilter(prev =>
                                prev === row.category ? 'all' : row.category
                              )
                            }
                            className={`cursor-pointer transition ${
                              isSelected ? 'bg-indigo-50 font-semibold' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-4 py-2.5 text-slate-900 font-semibold">
                              {row.label}
                              {isSelected && (
                                <span className="ml-2 text-[10px] text-indigo-700 font-bold">
                                  ({isMr ? 'फिल्टर सक्रिय' : 'Active'})
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-600">
                              {row.count}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                              ₹{row.cashSpent.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                              ₹{row.onlineSpent.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-rose-800">
                              ₹{row.totalSpent.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-rose-600 rounded-full"
                                    style={{ width: `${Math.min(100, row.sharePct)}%` }}
                                  />
                                </div>
                                <span className="font-mono tabular-nums text-[11px] text-slate-700 w-10 text-right">
                                  {row.sharePct}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Cashbook Ledger Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                    {periodFilter === 'today' ? (isMr ? 'आजची जमा-खर्च हिशोब वही' : "Today's Cash Ledger") :
                     periodFilter === 'month' ? (isMr ? 'चालू महिन्याची हिशोब वही' : "This Month's Ledger") :
                     (isMr ? 'संपूर्ण हिशोब वही' : 'Complete Ledger')}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isMr ? `एकूण ${filteredEntries.length} नोंदी • निव्वळ शिल्लक: ` : `Total ${filteredEntries.length} entries • Balance: `}
                    <strong className={periodBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                      ₹ {periodBalance.toLocaleString('mr-IN')}
                    </strong>
                  </p>
                </div>

                <div className="text-xs text-slate-500">
                  {isMr ? 'जमा:' : 'In:'} <span className="font-bold text-emerald-700">₹{periodIncome}</span> | {isMr ? 'खर्च:' : 'Out:'} <span className="font-bold text-rose-700">₹{periodExpense}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">तारीख व वेळ</th>
                      <th className="px-3.5 py-2.5">तपशील (Description)</th>
                      <th className="px-3.5 py-2.5">वर्गवारी</th>
                      <th className="px-3.5 py-2.5">मोड</th>
                      <th className="px-3.5 py-2.5 text-right">पैसे आले (जमा)</th>
                      <th className="px-3.5 py-2.5 text-right">पैसे गेले (खर्च)</th>
                      <th className="px-3.5 py-2.5 text-center">कृती</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {filteredEntries.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          {isMr ? 'या कालावधीत कोणतीही जमा-खर्च नोंद नाही.' : 'No cashbook entries in this period.'}
                        </td>
                      </tr>
                    ) : (
                      filteredEntries.map(entry => {
                        const isIncome = entry.type === 'income';
                        return (
                          <tr key={entry.id} className="hover:bg-slate-50/80 transition">
                            <td className="px-3.5 py-2.5 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                              {entry.date} <span className="text-[10px] text-slate-400">{new Date(entry.timestamp).toLocaleTimeString('mr-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                            </td>

                            <td className="px-3.5 py-2.5 font-medium text-slate-900">
                              <div>{entry.title}</div>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                {entry.receiptId && (
                                  <span className="text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded border border-emerald-300">
                                    पावती: {entry.receiptId}
                                  </span>
                                )}
                                {entry.applicationId && (
                                  <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                                    अर्ज: {entry.applicationId}
                                  </span>
                                )}
                              </div>
                              {entry.notes && (
                                <span className="text-[10px] text-slate-400 block mt-0.5">{entry.notes}</span>
                              )}
                            </td>

                            <td className="px-3.5 py-2.5 text-slate-600">
                              <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px] font-medium">
                                {entry.categoryNameMr}
                              </span>
                            </td>

                            <td className="px-3.5 py-2.5 text-[11px] font-mono text-slate-600">
                              {entry.paymentMode === 'cash' ? (isMr ? 'रोख' : 'Cash') : 'UPI'}
                            </td>

                            {/* Income Col */}
                            <td className="px-3.5 py-2.5 text-right font-mono font-bold text-emerald-700">
                              {isIncome ? `+₹ ${entry.amount}` : '-'}
                            </td>

                            {/* Expense Col */}
                            <td className="px-3.5 py-2.5 text-right font-mono font-bold text-rose-700">
                              {!isIncome ? `-₹ ${entry.amount}` : '-'}
                            </td>

                            <td className="px-3.5 py-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(entry.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                                title="नोंद हटवा"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            </>
            )}

            {/* Privacy Guarantee Banner */}
            <div className="bg-slate-900 text-slate-300 p-3 rounded-xl border border-slate-800 text-[11px] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>
                  {isMr 
                    ? 'हा हिशोब पूर्णपणे खाजगी असून मेन डॅशबोर्डवर ग्राहकांना दिसत नाही. काउंटर सोडताना वरील "त्वरित लॉक करा" बटण वापरावे.' 
                    : 'This financial ledger is strictly private and hidden from the main screen.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded text-[10px] whitespace-nowrap"
              >
                🔒 {isMr ? 'आताच लॉक करा' : 'Lock Now'}
              </button>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
