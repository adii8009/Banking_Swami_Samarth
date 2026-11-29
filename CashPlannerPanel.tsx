import React, { useState, useEffect, useMemo } from 'react';
import {
  Receipt, Users, Landmark, PiggyBank, Plus, Trash2, Pencil,
  CheckCircle2, Clock, RotateCcw, CalendarCheck, ChevronDown, ChevronUp
} from 'lucide-react';

export interface PettyExpenseItem {
  id: string;
  title: string;
  amount: number;
  note?: string;
}

export interface StaffSalaryItem {
  id: string;
  staffName: string;
  role: string;
  monthlySalary: number;
  paidAmount: number;
  isPaid: boolean;
}

export interface LoanEmiItem {
  id: string;
  loanName: string;
  bankOrLender: string;
  emiAmount: number;
  dueDay: number; // 1-31
  isPaidThisMonth: boolean;
}

export interface PigmyPlanItem {
  id: string;
  accountName: string;
  dailyAmount: number;
  targetDays: number;
  completedDays: number;
  depositedToday: boolean;
}

export interface CashPlannerStore {
  pettyExpensesByDate: Record<string, PettyExpenseItem[]>;
  staffSalaries: StaffSalaryItem[];
  loanEmis: LoanEmiItem[];
  pigmyPlans: PigmyPlanItem[];
}

export const STORAGE_KEY_CASH_PLANNER_V1 = 'swami_samarth_cash_planner_v1';

const DEFAULT_PLANNER_STORE: CashPlannerStore = {
  pettyExpensesByDate: {},
  staffSalaries: [
    {
      id: 'staff-1',
      staffName: 'काउंटर ऑपरेटर १',
      role: 'CSC / बँक सहाय्यक',
      monthlySalary: 8000,
      paidAmount: 0,
      isPaid: false
    },
    {
      id: 'staff-2',
      staffName: 'मदतनीस कामगार',
      role: 'कार्यालय सहाय्यक',
      monthlySalary: 5000,
      paidAmount: 0,
      isPaid: false
    }
  ],
  loanEmis: [
    {
      id: 'loan-1',
      loanName: 'व्यवसाय कर्ज हप्ता (Business Loan)',
      bankOrLender: 'SBI / बँक',
      emiAmount: 12500,
      dueDay: 10,
      isPaidThisMonth: false
    },
    {
      id: 'loan-2',
      loanName: 'उपकरणे / इतर कर्ज हप्ता',
      bankOrLender: 'बँक / पतसंस्था',
      emiAmount: 4500,
      dueDay: 15,
      isPaidThisMonth: false
    }
  ],
  pigmyPlans: [
    {
      id: 'pigmy-1',
      accountName: 'दैनिक पिग्मी खाते १ (बँक / पतसंस्था)',
      dailyAmount: 500,
      targetDays: 30,
      completedDays: 14,
      depositedToday: false
    },
    {
      id: 'pigmy-2',
      accountName: 'बचत पिग्मी खाते २',
      dailyAmount: 200,
      targetDays: 30,
      completedDays: 14,
      depositedToday: false
    }
  ]
};

export interface PlannerTotalsSummary {
  pettyExpensesTotal: number;
  staffTotalMonthly: number;
  staffPendingAmount: number;
  loanTotalMonthly: number;
  loanPendingAmount: number;
  pigmyDailyTotal: number;
  pigmyDepositedMonthTotal: number;
  pigmyRemainingMonthTotal: number;
  todayOutflowCommitted: number;
}

export function loadCashPlannerStore(): CashPlannerStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CASH_PLANNER_V1);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          pettyExpensesByDate: parsed.pettyExpensesByDate || {},
          staffSalaries: Array.isArray(parsed.staffSalaries)
            ? parsed.staffSalaries
            : DEFAULT_PLANNER_STORE.staffSalaries,
          loanEmis: Array.isArray(parsed.loanEmis)
            ? parsed.loanEmis
            : DEFAULT_PLANNER_STORE.loanEmis,
          pigmyPlans: Array.isArray(parsed.pigmyPlans)
            ? parsed.pigmyPlans
            : DEFAULT_PLANNER_STORE.pigmyPlans
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    pettyExpensesByDate: {},
    staffSalaries: DEFAULT_PLANNER_STORE.staffSalaries.map(s => ({ ...s })),
    loanEmis: DEFAULT_PLANNER_STORE.loanEmis.map(l => ({ ...l })),
    pigmyPlans: DEFAULT_PLANNER_STORE.pigmyPlans.map(p => ({ ...p }))
  };
}

export function computePlannerTotals(
  store: CashPlannerStore,
  dateKey: string
): PlannerTotalsSummary {
  const pettyList = store.pettyExpensesByDate[dateKey] || [];
  const pettyExpensesTotal = pettyList.reduce((s, i) => s + (Number(i.amount) || 0), 0);

  const staffTotalMonthly = store.staffSalaries.reduce(
    (s, st) => s + (Number(st.monthlySalary) || 0),
    0
  );
  const staffPendingAmount = store.staffSalaries.reduce((s, st) => {
    if (st.isPaid) return s;
    const rem = Math.max(0, (Number(st.monthlySalary) || 0) - (Number(st.paidAmount) || 0));
    return s + rem;
  }, 0);

  const loanTotalMonthly = store.loanEmis.reduce((s, l) => s + (Number(l.emiAmount) || 0), 0);
  const loanPendingAmount = store.loanEmis.reduce(
    (s, l) => (l.isPaidThisMonth ? s : s + (Number(l.emiAmount) || 0)),
    0
  );

  const pigmyDailyTotal = store.pigmyPlans.reduce(
    (s, p) => s + (Number(p.dailyAmount) || 0),
    0
  );
  const pigmyDepositedMonthTotal = store.pigmyPlans.reduce(
    (s, p) => s + (Number(p.dailyAmount) || 0) * (Number(p.completedDays) || 0),
    0
  );
  const pigmyRemainingMonthTotal = store.pigmyPlans.reduce((s, p) => {
    const remDays = Math.max(0, (Number(p.targetDays) || 0) - (Number(p.completedDays) || 0));
    return s + (Number(p.dailyAmount) || 0) * remDays;
  }, 0);

  const pigmyTodayPaid = store.pigmyPlans.reduce(
    (s, p) => (p.depositedToday ? s + (Number(p.dailyAmount) || 0) : s),
    0
  );

  return {
    pettyExpensesTotal,
    staffTotalMonthly,
    staffPendingAmount,
    loanTotalMonthly,
    loanPendingAmount,
    pigmyDailyTotal,
    pigmyDepositedMonthTotal,
    pigmyRemainingMonthTotal,
    todayOutflowCommitted: pettyExpensesTotal + pigmyTodayPaid
  };
}

interface CashPlannerPanelProps {
  cashDateKey: string;
  netOwnCash: number;
  onPlannerTotalsChange?: (totals: PlannerTotalsSummary) => void;
  onPlannerStoreChange?: (store: CashPlannerStore) => void;
  lang?: 'mr' | 'en';
}

type PlannerSubTab = 'petty' | 'staff' | 'loan' | 'pigmy';

export const CashPlannerPanel: React.FC<CashPlannerPanelProps> = ({
  cashDateKey,
  netOwnCash,
  onPlannerTotalsChange,
  onPlannerStoreChange,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const [store, setStore] = useState<CashPlannerStore>(() => loadCashPlannerStore());
  const [activeTab, setActiveTab] = useState<PlannerSubTab>('petty');
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CASH_PLANNER_V1, JSON.stringify(store));
      window.dispatchEvent(new CustomEvent('by-cash-updated'));
    } catch {
      // ignore storage errors
    }
    onPlannerStoreChange?.(store);
  }, [store, onPlannerStoreChange]);

  const totals = useMemo(
    () => computePlannerTotals(store, cashDateKey),
    [store, cashDateKey]
  );

  useEffect(() => {
    onPlannerTotalsChange?.(totals);
  }, [totals, onPlannerTotalsChange]);

  const currentPettyList = store.pettyExpensesByDate[cashDateKey] || [];
  const totalUpcomingCommitments =
    totals.staffPendingAmount + totals.loanPendingAmount + totals.pigmyDailyTotal + totals.pettyExpensesTotal;
  const surplusAfterCommitments = netOwnCash - totalUpcomingCommitments;

  // 1. Petty Expenses Handlers
  const addPettyExpense = () => {
    const newItem: PettyExpenseItem = {
      id: `exp-${Date.now()}`,
      title: `खर्च ${currentPettyList.length + 1} (चहा / स्टेशनरी / इतर)`,
      amount: 0
    };
    setStore(prev => ({
      ...prev,
      pettyExpensesByDate: {
        ...prev.pettyExpensesByDate,
        [cashDateKey]: [...(prev.pettyExpensesByDate[cashDateKey] || []), newItem]
      }
    }));
  };

  const updatePettyExpense = (id: string, patch: Partial<PettyExpenseItem>) => {
    setStore(prev => ({
      ...prev,
      pettyExpensesByDate: {
        ...prev.pettyExpensesByDate,
        [cashDateKey]: (prev.pettyExpensesByDate[cashDateKey] || []).map(item =>
          item.id === id
            ? {
                ...item,
                ...patch,
                amount:
                  patch.amount !== undefined
                    ? Math.max(0, Math.floor(Number.isFinite(patch.amount) ? patch.amount : 0))
                    : item.amount
              }
            : item
        )
      }
    }));
  };

  const removePettyExpense = (id: string) => {
    setStore(prev => ({
      ...prev,
      pettyExpensesByDate: {
        ...prev.pettyExpensesByDate,
        [cashDateKey]: (prev.pettyExpensesByDate[cashDateKey] || []).filter(i => i.id !== id)
      }
    }));
  };

  // 2. Staff Salary Handlers
  const addStaffSalary = () => {
    setStore(prev => ({
      ...prev,
      staffSalaries: [
        ...prev.staffSalaries,
        {
          id: `staff-${Date.now()}`,
          staffName: `कामगार ${prev.staffSalaries.length + 1}`,
          role: 'सहाय्यक',
          monthlySalary: 0,
          paidAmount: 0,
          isPaid: false
        }
      ]
    }));
  };

  const updateStaffSalary = (id: string, patch: Partial<StaffSalaryItem>) => {
    setStore(prev => ({
      ...prev,
      staffSalaries: prev.staffSalaries.map(st => {
        if (st.id !== id) return st;
        const nextSalary =
          patch.monthlySalary !== undefined
            ? Math.max(0, Math.floor(Number.isFinite(patch.monthlySalary) ? patch.monthlySalary : 0))
            : st.monthlySalary;
        const nextPaidAmt =
          patch.paidAmount !== undefined
            ? Math.max(0, Math.floor(Number.isFinite(patch.paidAmount) ? patch.paidAmount : 0))
            : st.paidAmount;
        return {
          ...st,
          ...patch,
          monthlySalary: nextSalary,
          paidAmount: nextPaidAmt
        };
      })
    }));
  };

  const removeStaffSalary = (id: string) => {
    setStore(prev => ({
      ...prev,
      staffSalaries: prev.staffSalaries.filter(st => st.id !== id)
    }));
  };

  // 3. Loan EMI Handlers
  const addLoanEmi = () => {
    setStore(prev => ({
      ...prev,
      loanEmis: [
        ...prev.loanEmis,
        {
          id: `loan-${Date.now()}`,
          loanName: `नवीन कर्ज हप्ता ${prev.loanEmis.length + 1}`,
          bankOrLender: 'बँक',
          emiAmount: 0,
          dueDay: 10,
          isPaidThisMonth: false
        }
      ]
    }));
  };

  const updateLoanEmi = (id: string, patch: Partial<LoanEmiItem>) => {
    setStore(prev => ({
      ...prev,
      loanEmis: prev.loanEmis.map(l =>
        l.id === id
          ? {
              ...l,
              ...patch,
              emiAmount:
                patch.emiAmount !== undefined
                  ? Math.max(0, Math.floor(Number.isFinite(patch.emiAmount) ? patch.emiAmount : 0))
                  : l.emiAmount,
              dueDay:
                patch.dueDay !== undefined
                  ? Math.min(31, Math.max(1, Math.floor(Number.isFinite(patch.dueDay) ? patch.dueDay : 1)))
                  : l.dueDay
            }
          : l
      )
    }));
  };

  const removeLoanEmi = (id: string) => {
    setStore(prev => ({
      ...prev,
      loanEmis: prev.loanEmis.filter(l => l.id !== id)
    }));
  };

  // 4. Pigmy Plan Handlers
  const addPigmyPlan = () => {
    setStore(prev => ({
      ...prev,
      pigmyPlans: [
        ...prev.pigmyPlans,
        {
          id: `pigmy-${Date.now()}`,
          accountName: `पिग्मी खाते ${prev.pigmyPlans.length + 1}`,
          dailyAmount: 500,
          targetDays: 30,
          completedDays: 0,
          depositedToday: false
        }
      ]
    }));
  };

  const updatePigmyPlan = (id: string, patch: Partial<PigmyPlanItem>) => {
    setStore(prev => ({
      ...prev,
      pigmyPlans: prev.pigmyPlans.map(p =>
        p.id === id
          ? {
              ...p,
              ...patch,
              dailyAmount:
                patch.dailyAmount !== undefined
                  ? Math.max(0, Math.floor(Number.isFinite(patch.dailyAmount) ? patch.dailyAmount : 0))
                  : p.dailyAmount,
              targetDays:
                patch.targetDays !== undefined
                  ? Math.max(1, Math.floor(Number.isFinite(patch.targetDays) ? patch.targetDays : 30))
                  : p.targetDays,
              completedDays:
                patch.completedDays !== undefined
                  ? Math.max(0, Math.floor(Number.isFinite(patch.completedDays) ? patch.completedDays : 0))
                  : p.completedDays
            }
          : p
      )
    }));
  };

  const togglePigmyToday = (plan: PigmyPlanItem) => {
    const nextDone = !plan.depositedToday;
    updatePigmyPlan(plan.id, {
      depositedToday: nextDone,
      completedDays: nextDone ? plan.completedDays + 1 : Math.max(0, plan.completedDays - 1)
    });
  };

  const removePigmyPlan = (id: string) => {
    setStore(prev => ({
      ...prev,
      pigmyPlans: prev.pigmyPlans.filter(p => p.id !== id)
    }));
  };

  const resetMonthlyStatuses = () => {
    setStore(prev => ({
      ...prev,
      staffSalaries: prev.staffSalaries.map(st => ({ ...st, isPaid: false, paidAmount: 0 })),
      loanEmis: prev.loanEmis.map(l => ({ ...l, isPaidThisMonth: false })),
      pigmyPlans: prev.pigmyPlans.map(p => ({ ...p, completedDays: 0, depositedToday: false }))
    }));
  };

  return (
    <div className="bg-white rounded-xl border-2 border-slate-300 shadow-xs overflow-hidden">
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div
          onClick={() => setIsOpen(prev => !prev)}
          className="flex items-center gap-2.5 cursor-pointer select-none"
        >
          <span className="p-1.5 bg-amber-400 text-slate-950 rounded-lg">
            <PiggyBank className="w-4 h-4" />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs sm:text-sm font-black tracking-wide">
                {isMr
                  ? 'खर्च व आर्थिक नियोजन (किरकोळ खर्च · कामगार पगार · कर्जाचे हफ्ते · पिग्मी)'
                  : 'Expense & Cash Planning (Petty · Staff · Loan EMI · Pigmy)'}
              </h3>
              <span className="text-[10px] font-mono font-bold bg-white/15 text-amber-300 px-2 py-0.5 rounded">
                {cashDateKey}
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              {isMr
                ? 'दररोजचा किरकोळ खर्च व पिग्मी तसेच मासिक पगार व कर्जाचे हप्ते यांचे एकत्रित नियोजन'
                : 'Daily petty expenses, daily pigmy deposits, monthly staff salaries & loan EMIs'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 bg-white/10 border border-white/15 rounded-lg px-3 py-1 text-[11px] font-mono tabular-nums">
            <span>
              बाकी तरतूद:{' '}
              <strong className="text-amber-300">₹{totalUpcomingCommitments.toLocaleString('en-IN')}</strong>
            </span>
            <span className="text-white/30">|</span>
            <span>
              नियोजनानंतर शिल्लक:{' '}
              <strong className={surplusAfterCommitments >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                {surplusAfterCommitments < 0 ? '-' : ''}₹{Math.abs(surplusAfterCommitments).toLocaleString('en-IN')}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(prev => !prev)}
            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer border border-white/15"
          >
            <span>{isOpen ? (isMr ? 'संक्षिप्त' : 'Hide') : (isMr ? 'उघडा' : 'Open')}</span>
            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="p-4 space-y-4">
          {/* 4-Pillar Overview Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('petty')}
              className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                activeTab === 'petty'
                  ? 'bg-amber-50 border-amber-400 shadow-2xs'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5 text-amber-600" />
                  <span>१. किरकोळ खर्च</span>
                </span>
                <span className="text-[10px] font-mono text-slate-500">{currentPettyList.length} नोंदी</span>
              </div>
              <div className="text-lg font-mono tabular-nums font-black text-slate-900 mt-1">
                ₹{totals.pettyExpensesTotal.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-slate-500">तारीख {cashDateKey} चा खर्च</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                activeTab === 'staff'
                  ? 'bg-blue-50 border-blue-400 shadow-2xs'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-600" />
                  <span>२. कामगार पगार</span>
                </span>
                <span className="text-[10px] font-mono text-slate-500">{store.staffSalaries.length} जण</span>
              </div>
              <div className="text-lg font-mono tabular-nums font-black text-blue-900 mt-1">
                ₹{totals.staffTotalMonthly.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-slate-600 font-mono">
                देणे बाकी: ₹{totals.staffPendingAmount.toLocaleString('en-IN')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('loan')}
              className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                activeTab === 'loan'
                  ? 'bg-rose-50 border-rose-400 shadow-2xs'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-rose-600" />
                  <span>३. कर्जाचे हफ्ते</span>
                </span>
                <span className="text-[10px] font-mono text-slate-500">{store.loanEmis.length} कर्जे</span>
              </div>
              <div className="text-lg font-mono tabular-nums font-black text-rose-900 mt-1">
                ₹{totals.loanTotalMonthly.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-slate-600 font-mono">
                हप्ता बाकी: ₹{totals.loanPendingAmount.toLocaleString('en-IN')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pigmy')}
              className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                activeTab === 'pigmy'
                  ? 'bg-emerald-50 border-emerald-400 shadow-2xs'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <PiggyBank className="w-3.5 h-3.5 text-emerald-600" />
                  <span>४. पिग्मी नियोजन</span>
                </span>
                <span className="text-[10px] font-mono text-slate-500">रोज ₹{totals.pigmyDailyTotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="text-lg font-mono tabular-nums font-black text-emerald-900 mt-1">
                ₹{totals.pigmyDepositedMonthTotal.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-slate-600 font-mono">
                या महिन्यात जमा ({store.pigmyPlans.length} खाती)
              </div>
            </button>
          </div>

          {/* ACTIVE PLANNER SUB-TABLE */}
          {activeTab === 'petty' && (
            <div className="border border-amber-300 rounded-xl overflow-hidden">
              <div className="bg-amber-600 text-white px-4 py-2 flex items-center justify-between">
                <span className="font-black text-xs sm:text-sm">
                  १. दैनिक किरकोळ खर्च तक्ता ({cashDateKey})
                </span>
                <span className="text-[11px] font-mono bg-black/20 px-2 py-0.5 rounded font-bold">
                  एकूण खर्च: ₹{totals.pettyExpensesTotal.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-amber-50 border-b border-amber-200 text-amber-950 font-black">
                      <th className="py-2 px-3 text-left border-r border-amber-200">खर्चाचा तपशील (नाव बदलता येते)</th>
                      <th className="py-2 px-3 text-right w-44">रक्कम (₹)</th>
                      <th className="py-2 px-1.5 text-center w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {currentPettyList.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-4 px-3 text-center text-slate-400">
                          या तारखेचा कोणताही किरकोळ खर्च नोंदवलेला नाही. खालील बटनाने खर्च जोडा.
                        </td>
                      </tr>
                    ) : (
                      currentPettyList.map(item => (
                        <tr key={item.id} className="hover:bg-amber-50/40">
                          <td className="py-1.5 px-2.5 border-r border-slate-200">
                            <div className="flex items-center gap-1.5">
                              <Pencil className="w-3 h-3 text-amber-500 shrink-0" />
                              <input
                                type="text"
                                value={item.title}
                                onChange={e => updatePettyExpense(item.id, { title: e.target.value })}
                                className="w-full bg-transparent px-1.5 py-1 rounded border border-transparent hover:border-amber-300 focus:border-amber-600 focus:bg-white focus:outline-none font-semibold text-slate-800"
                              />
                            </div>
                          </td>
                          <td className="py-1.5 px-2.5 text-right">
                            <input
                              type="number"
                              min={0}
                              value={item.amount === 0 ? '' : item.amount}
                              placeholder="0"
                              onFocus={e => e.target.select()}
                              onChange={e =>
                                updatePettyExpense(item.id, { amount: parseInt(e.target.value || '0', 10) })
                              }
                              className="w-28 px-2 py-1 text-right font-mono font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded focus:bg-white focus:border-amber-600 focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => removePettyExpense(item.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td colSpan={3} className="py-2 px-3">
                        <button
                          type="button"
                          onClick={addPettyExpense}
                          className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>नवीन किरकोळ खर्च जोडा</span>
                        </button>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'staff' && (
            <div className="border border-blue-300 rounded-xl overflow-hidden">
              <div className="bg-blue-700 text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-xs sm:text-sm">
                  २. कामगार पगार नियोजन (Staff Salaries)
                </span>
                <span className="text-[11px] font-mono bg-black/20 px-2 py-0.5 rounded font-bold">
                  एकूण मासिक पगार: ₹{totals.staffTotalMonthly.toLocaleString('en-IN')} | बाकी: ₹{totals.staffPendingAmount.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-blue-50 border-b border-blue-200 text-blue-950 font-black">
                      <th className="py-2 px-3 text-left border-r border-blue-200">कामगाराचे नाव</th>
                      <th className="py-2 px-3 text-left border-r border-blue-200 w-36">पद / काम</th>
                      <th className="py-2 px-3 text-right border-r border-blue-200 w-32">मासिक पगार (₹)</th>
                      <th className="py-2 px-3 text-right border-r border-blue-200 w-32">आगाऊ / दिलेले (₹)</th>
                      <th className="py-2 px-3 text-center w-28">स्थिती</th>
                      <th className="py-2 px-1.5 text-center w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {store.staffSalaries.map(st => (
                      <tr key={st.id} className={st.isPaid ? 'bg-emerald-50/50' : 'hover:bg-blue-50/30'}>
                        <td className="py-1.5 px-2.5 border-r border-slate-200">
                          <input
                            type="text"
                            value={st.staffName}
                            onChange={e => updateStaffSalary(st.id, { staffName: e.target.value })}
                            className="w-full bg-transparent px-1.5 py-1 rounded border border-transparent hover:border-blue-300 focus:border-blue-600 focus:bg-white focus:outline-none font-bold text-slate-900"
                          />
                        </td>
                        <td className="py-1.5 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={st.role}
                            onChange={e => updateStaffSalary(st.id, { role: e.target.value })}
                            className="w-full bg-transparent px-1.5 py-1 rounded border border-transparent hover:border-blue-300 focus:border-blue-600 focus:bg-white focus:outline-none text-slate-600"
                          />
                        </td>
                        <td className="py-1.5 px-2 border-r border-slate-200 text-right">
                          <input
                            type="number"
                            min={0}
                            value={st.monthlySalary === 0 ? '' : st.monthlySalary}
                            placeholder="0"
                            onFocus={e => e.target.select()}
                            onChange={e =>
                              updateStaffSalary(st.id, { monthlySalary: parseInt(e.target.value || '0', 10) })
                            }
                            className="w-24 px-2 py-1 text-right font-mono font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded focus:bg-white focus:outline-none"
                          />
                        </td>
                        <td className="py-1.5 px-2 border-r border-slate-200 text-right">
                          <input
                            type="number"
                            min={0}
                            value={st.paidAmount === 0 ? '' : st.paidAmount}
                            placeholder="0"
                            onFocus={e => e.target.select()}
                            onChange={e =>
                              updateStaffSalary(st.id, { paidAmount: parseInt(e.target.value || '0', 10) })
                            }
                            className="w-24 px-2 py-1 text-right font-mono font-bold text-emerald-800 bg-slate-50 border border-slate-300 rounded focus:bg-white focus:outline-none"
                          />
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              updateStaffSalary(st.id, {
                                isPaid: !st.isPaid,
                                paidAmount: !st.isPaid ? st.monthlySalary : st.paidAmount
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 mx-auto cursor-pointer ${
                              st.isPaid
                                ? 'bg-emerald-600 text-white'
                                : 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                            }`}
                          >
                            {st.isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                            <span>{st.isPaid ? 'पगार दिला' : 'बाकी'}</span>
                          </button>
                        </td>
                        <td className="py-1.5 px-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeStaffSalary(st.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td colSpan={6} className="py-2 px-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={addStaffSalary}
                            className="px-3 py-1 bg-blue-700 hover:bg-blue-600 text-white text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>नवीन कामगार जोडा</span>
                          </button>
                          <button
                            type="button"
                            onClick={resetMonthlyStatuses}
                            className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold rounded-lg border border-slate-300 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>नवीन महिना रिसेट</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'loan' && (
            <div className="border border-rose-300 rounded-xl overflow-hidden">
              <div className="bg-rose-700 text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-xs sm:text-sm">
                  ३. कर्जाचे हफ्ते नियोजन (Loan EMI Schedule)
                </span>
                <span className="text-[11px] font-mono bg-black/20 px-2 py-0.5 rounded font-bold">
                  एकूण मासिक हफ्ते: ₹{totals.loanTotalMonthly.toLocaleString('en-IN')} | भरणे बाकी: ₹{totals.loanPendingAmount.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-rose-50 border-b border-rose-200 text-rose-950 font-black">
                      <th className="py-2 px-3 text-left border-r border-rose-200">कर्ज / हप्ता नाव</th>
                      <th className="py-2 px-3 text-left border-r border-rose-200 w-36">बँक / संस्था</th>
                      <th className="py-2 px-3 text-center border-r border-rose-200 w-24">देय तारीख</th>
                      <th className="py-2 px-3 text-right border-r border-rose-200 w-32">हप्ता रक्कम (₹)</th>
                      <th className="py-2 px-3 text-center w-28">स्थिती</th>
                      <th className="py-2 px-1.5 text-center w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {store.loanEmis.map(l => (
                      <tr key={l.id} className={l.isPaidThisMonth ? 'bg-emerald-50/50' : 'hover:bg-rose-50/30'}>
                        <td className="py-1.5 px-2.5 border-r border-slate-200">
                          <input
                            type="text"
                            value={l.loanName}
                            onChange={e => updateLoanEmi(l.id, { loanName: e.target.value })}
                            className="w-full bg-transparent px-1.5 py-1 rounded border border-transparent hover:border-rose-300 focus:border-rose-600 focus:bg-white focus:outline-none font-bold text-slate-900"
                          />
                        </td>
                        <td className="py-1.5 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={l.bankOrLender}
                            onChange={e => updateLoanEmi(l.id, { bankOrLender: e.target.value })}
                            className="w-full bg-transparent px-1.5 py-1 rounded border border-transparent hover:border-rose-300 focus:border-rose-600 focus:bg-white focus:outline-none text-slate-600"
                          />
                        </td>
                        <td className="py-1.5 px-2 border-r border-slate-200 text-center">
                          <input
                            type="number"
                            min={1}
                            max={31}
                            value={l.dueDay}
                            onChange={e =>
                              updateLoanEmi(l.id, { dueDay: parseInt(e.target.value || '1', 10) })
                            }
                            className="w-14 px-1.5 py-1 text-center font-mono font-bold bg-slate-50 border border-slate-300 rounded"
                          />
                        </td>
                        <td className="py-1.5 px-2 border-r border-slate-200 text-right">
                          <input
                            type="number"
                            min={0}
                            value={l.emiAmount === 0 ? '' : l.emiAmount}
                            placeholder="0"
                            onFocus={e => e.target.select()}
                            onChange={e =>
                              updateLoanEmi(l.id, { emiAmount: parseInt(e.target.value || '0', 10) })
                            }
                            className="w-24 px-2 py-1 text-right font-mono font-black text-rose-900 bg-slate-50 border border-slate-300 rounded focus:bg-white focus:outline-none"
                          />
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => updateLoanEmi(l.id, { isPaidThisMonth: !l.isPaidThisMonth })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 mx-auto cursor-pointer ${
                              l.isPaidThisMonth
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-100 text-rose-900 border border-rose-300 hover:bg-rose-200'
                            }`}
                          >
                            {l.isPaidThisMonth ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                            <span>{l.isPaidThisMonth ? 'हप्ता भरला' : 'बाकी'}</span>
                          </button>
                        </td>
                        <td className="py-1.5 px-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeLoanEmi(l.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td colSpan={6} className="py-2 px-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={addLoanEmi}
                            className="px-3 py-1 bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>नवीन कर्ज हप्ता जोडा</span>
                          </button>
                          <button
                            type="button"
                            onClick={resetMonthlyStatuses}
                            className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold rounded-lg border border-slate-300 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>नवीन महिना रिसेट</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'pigmy' && (
            <div className="border border-emerald-300 rounded-xl overflow-hidden">
              <div className="bg-emerald-700 text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-xs sm:text-sm">
                  ४. दैनिक व मासिक पिग्मी नियोजन (Pigmy Savings Planner)
                </span>
                <span className="text-[11px] font-mono bg-black/20 px-2 py-0.5 rounded font-bold">
                  रोजची पिग्मी: ₹{totals.pigmyDailyTotal.toLocaleString('en-IN')} | जमा: ₹{totals.pigmyDepositedMonthTotal.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-emerald-50 border-b border-emerald-200 text-emerald-950 font-black">
                      <th className="py-2 px-3 text-left border-r border-emerald-200">पिग्मी खात्याचे नाव</th>
                      <th className="py-2 px-3 text-right border-r border-emerald-200 w-28">रोजची रक्कम (₹)</th>
                      <th className="py-2 px-3 text-center border-r border-emerald-200 w-24">लक्ष्य दिवस</th>
                      <th className="py-2 px-3 text-center border-r border-emerald-200 w-28">भरलेले दिवस</th>
                      <th className="py-2 px-3 text-right border-r border-emerald-200 w-32">जमा रक्कम (₹)</th>
                      <th className="py-2 px-3 text-center w-32">आजची पिग्मी</th>
                      <th className="py-2 px-1.5 text-center w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {store.pigmyPlans.map(p => {
                      const totalSaved = p.dailyAmount * p.completedDays;
                      return (
                        <tr key={p.id} className={p.depositedToday ? 'bg-emerald-50/60' : 'hover:bg-emerald-50/30'}>
                          <td className="py-1.5 px-2.5 border-r border-slate-200">
                            <input
                              type="text"
                              value={p.accountName}
                              onChange={e => updatePigmyPlan(p.id, { accountName: e.target.value })}
                              className="w-full bg-transparent px-1.5 py-1 rounded border border-transparent hover:border-emerald-300 focus:border-emerald-600 focus:bg-white focus:outline-none font-bold text-slate-900"
                            />
                          </td>
                          <td className="py-1.5 px-2 border-r border-slate-200 text-right">
                            <input
                              type="number"
                              min={0}
                              value={p.dailyAmount === 0 ? '' : p.dailyAmount}
                              placeholder="0"
                              onFocus={e => e.target.select()}
                              onChange={e =>
                                updatePigmyPlan(p.id, { dailyAmount: parseInt(e.target.value || '0', 10) })
                              }
                              className="w-22 px-2 py-1 text-right font-mono font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded focus:bg-white focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-2 border-r border-slate-200 text-center">
                            <input
                              type="number"
                              min={1}
                              max={365}
                              value={p.targetDays}
                              onChange={e =>
                                updatePigmyPlan(p.id, { targetDays: parseInt(e.target.value || '30', 10) })
                              }
                              className="w-16 px-1.5 py-1 text-center font-mono font-bold bg-slate-50 border border-slate-300 rounded"
                            />
                          </td>
                          <td className="py-1.5 px-2 border-r border-slate-200 text-center">
                            <input
                              type="number"
                              min={0}
                              value={p.completedDays}
                              onChange={e =>
                                updatePigmyPlan(p.id, { completedDays: parseInt(e.target.value || '0', 10) })
                              }
                              className="w-16 px-1.5 py-1 text-center font-mono font-bold bg-slate-50 border border-slate-300 rounded text-emerald-800"
                            />
                          </td>
                          <td className="py-1.5 px-3 border-r border-slate-200 text-right font-mono font-black text-emerald-900">
                            ₹{totalSaved.toLocaleString('en-IN')}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => togglePigmyToday(p)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 mx-auto cursor-pointer ${
                                p.depositedToday
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-amber-100 text-amber-950 border border-amber-300 hover:bg-amber-200'
                              }`}
                            >
                              <CalendarCheck className="w-3 h-3" />
                              <span>{p.depositedToday ? 'आज भरली ✓' : 'आज भरा (+१)'}</span>
                            </button>
                          </td>
                          <td className="py-1.5 px-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => removePigmyPlan(p.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td colSpan={7} className="py-2 px-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={addPigmyPlan}
                            className="px-3 py-1 bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>नवीन पिग्मी खाते जोडा</span>
                          </button>

                          <div className="text-[11px] text-slate-600 font-mono">
                            मासिक लक्ष्य शिल्लक रक्कम: ₹{totals.pigmyRemainingMonthTotal.toLocaleString('en-IN')}
                          </div>
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* INTEGRATED COMMITMENT RECONCILIATION FOOTER */}
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-slate-700">
              <span>
                निव्वळ स्वतःची रोख: <strong className="text-slate-950">₹{netOwnCash.toLocaleString('en-IN')}</strong>
              </span>
              <span className="text-slate-400">−</span>
              <span>
                किरकोळ खर्च + बाकी पगार/हप्ते/पिग्मी:{' '}
                <strong className="text-rose-800">₹{totalUpcomingCommitments.toLocaleString('en-IN')}</strong>
              </span>
            </div>

            <div
              className={`px-3 py-1.5 rounded-lg font-mono tabular-nums font-black ${
                surplusAfterCommitments >= 0
                  ? 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                  : 'bg-rose-100 text-rose-950 border border-rose-300'
              }`}
            >
              नियोजनानंतर निव्वळ शिल्लक:{' '}
              {surplusAfterCommitments < 0 ? '-' : ''}₹{Math.abs(surplusAfterCommitments).toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
