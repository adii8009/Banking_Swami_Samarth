import React, { useMemo, useState } from 'react';
import { KioskTransaction } from '../types/banking';
import {
  auditKioskTransactions,
  getKioskTxnFlagKey,
  KioskInvestigationFlag
} from '../utils/kioskTransactionAuditor';
import { KO_ID_DEFAULT, REPORT_DATE_DEFAULT } from '../data/mockKioskTransactions';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Cell
} from 'recharts';
import {
  TrendingUp, TrendingDown, DollarSign,
  ArrowRight, Calendar, ShieldCheck, Activity, Flag
} from 'lucide-react';

interface DailyBankingSummaryWidgetProps {
  transactions: KioskTransaction[];
  selectedDate?: string;
  onNavigateToRegister?: () => void;
  onInspectDeviations?: () => void;
  investigationFlags?: Record<string, KioskInvestigationFlag>;
  lang?: 'mr' | 'en';
}

function getDateKey(t: KioskTransaction): string {
  if (t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)) return t.dateKey;
  if (t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)) return t.dateTime.slice(0, 10);
  return REPORT_DATE_DEFAULT;
}

function toSortableDate(dk: string): string {
  const m = dk.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : dk;
}

export const DailyBankingSummaryWidget: React.FC<DailyBankingSummaryWidgetProps> = ({
  transactions,
  selectedDate,
  onNavigateToRegister,
  onInspectDeviations,
  investigationFlags = {},
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const [viewMode, setViewMode] = useState<'cash' | 'bank'>('cash');
  const [pickedDate, setPickedDate] = useState<string | null>(null);

  // Saved dates sorted newest-first
  const availableDates = useMemo(() => {
    const counts = new Map<string, number>();
    transactions.forEach(t => {
      const dk = getDateKey(t);
      counts.set(dk, (counts.get(dk) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([dateKey, count]) => ({ dateKey, count }))
      .sort((a, b) => toSortableDate(b.dateKey).localeCompare(toSortableDate(a.dateKey)));
  }, [transactions]);

  const effectiveDate = useMemo(() => {
    if (pickedDate && availableDates.some(d => d.dateKey === pickedDate)) {
      return pickedDate;
    }
    if (selectedDate && availableDates.some(d => d.dateKey === selectedDate)) {
      return selectedDate;
    }
    return availableDates[0]?.dateKey || selectedDate || REPORT_DATE_DEFAULT;
  }, [pickedDate, selectedDate, availableDates]);

  // Filter transactions for the selected date
  const dayTransactions = useMemo(() => {
    if (!transactions || transactions.length === 0) return [];
    const dateFiltered = transactions.filter(t => getDateKey(t) === effectiveDate);
    return dateFiltered.length > 0 ? dateFiltered : transactions;
  }, [transactions, effectiveDate]);

  const activeKoId = dayTransactions[0]?.cspId || KO_ID_DEFAULT;

  // Compute Audit Analysis
  const audit = useMemo(() => {
    return auditKioskTransactions(dayTransactions);
  }, [dayTransactions]);

  const flaggedDayCount = useMemo(() => {
    return dayTransactions.filter(t => Boolean(investigationFlags[getKioskTxnFlagKey(t)])).length;
  }, [dayTransactions, investigationFlags]);

  // Recharts Bar Graph Data: Total Credits, Total Debits, and Net Balance
  const chartData = useMemo(() => {
    if (viewMode === 'cash') {
      return [
        {
          name: isMr ? 'एकूण जमा (Credits)' : 'Total Credits',
          amount: audit.cashReceivedAmount,
          fill: '#10b981',
          description: isMr ? 'ग्राहकांकडून रोख जमा (Deposit / Transfer / BBPS)' : 'Cash received from customers',
          count: audit.cashReceivedCount
        },
        {
          name: isMr ? 'एकूण वाटप (Debits)' : 'Total Debits',
          amount: audit.cashDisbursedAmount,
          fill: '#ef4444',
          description: isMr ? 'ग्राहकांना दिलेली रोख (AEPS / Withdrawal)' : 'Cash paid out to customers',
          count: audit.cashDisbursedCount
        },
        {
          name: isMr ? 'निव्वळ फरक (Net Balance)' : 'Net Balance',
          amount: Math.abs(audit.netCashChange),
          fill: audit.netCashChange < 0 ? '#f59e0b' : '#3b82f6',
          description: audit.netCashChange < 0
            ? (isMr ? 'गल्ल्यातील रोख कमी (Cash Out > Cash In)' : 'Net cash outflow from drawer')
            : (isMr ? 'गल्ल्यातील रोख वाढ (Cash In >= Cash Out)' : 'Net cash surplus in drawer'),
          count: audit.successCount
        }
      ];
    } else {
      return [
        {
          name: isMr ? 'बँकेत जमा (Bank Credits)' : 'Bank Credits',
          amount: audit.bankAccountCredit,
          fill: '#10b981',
          description: isMr ? 'Withdrawal मुळे बँक सेटलमेंट खात्यात क्रेडिट' : 'Settlement credited for payouts',
          count: audit.cashDisbursedCount
        },
        {
          name: isMr ? 'बँकेतून नावे (Bank Debits)' : 'Bank Debits',
          amount: audit.bankAccountDebit,
          fill: '#ef4444',
          description: isMr ? 'Deposit / Transfer मुळे BC खात्यातून डेबिट' : 'Settlement debited for deposits/transfers',
          count: audit.cashReceivedCount
        },
        {
          name: isMr ? 'बँक निव्वळ फरक (Net Bank)' : 'Net Bank Balance',
          amount: Math.abs(audit.netBankChange),
          fill: audit.netBankChange >= 0 ? '#3b82f6' : '#f59e0b',
          description: audit.netBankChange >= 0
            ? (isMr ? 'बँक सेटलमेंट खात्यातील निव्वळ वाढ' : 'Net bank settlement increase')
            : (isMr ? 'बँक सेटलमेंट खात्यातील निव्वळ घट' : 'Net bank settlement decrease'),
          count: audit.successCount
        }
      ];
    }
  }, [audit, viewMode, isMr]);

  // Custom Tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1">
          <div className="font-bold text-slate-100 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: data.fill }} />
            <span>{data.name}</span>
          </div>
          <div className="text-base font-mono font-extrabold text-amber-300">
            ₹{data.amount.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-300">
            {data.description}
          </div>
          {data.count !== undefined && (
            <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
              व्यवहार संख्या: {data.count}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  const netCashAbs = Math.abs(audit.netCashChange).toLocaleString('en-IN');
  const netBankAbs = Math.abs(audit.netBankChange).toLocaleString('en-IN');

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-5 animate-in fade-in">

      {/* Widget Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="p-1.5 bg-blue-100 text-blue-800 rounded-lg">
              <Activity className="w-4 h-4" />
            </span>
            <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
              {isMr ? 'दैनिक बँकिंग ताळमेळ (Daily Banking Summary)' : 'Daily Banking Summary'}
            </h3>
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              KO ID: {activeKoId}
            </span>
            {availableDates.length > 1 ? (
              <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg px-2 py-0.5 text-xs font-mono">
                <Calendar className="w-3 h-3 text-slate-500" />
                <select
                  value={effectiveDate}
                  onChange={e => setPickedDate(e.target.value)}
                  className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer"
                  aria-label={isMr ? 'तारीख निवडा' : 'Select Date'}
                >
                  {availableDates.map(d => (
                    <option key={d.dateKey} value={d.dateKey}>
                      {d.dateKey} ({d.count})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-500" />
                <span>{effectiveDate}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {isMr
              ? 'निवडलेल्या तारखेच्या कियोस्क व्यवहारांमधील एकूण रोख जमा (Credits), वाटप (Debits) व निव्वळ फरक (Net Balance)'
              : 'Visual calculation of total credits, debits, and net balance from saved kiosk transactions'}
          </p>
        </div>

        {/* View Mode Toggle & Register Button */}
        <div className="flex items-center gap-2 flex-wrap self-end sm:self-center">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('cash')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                viewMode === 'cash'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'रोख कॅश (Drawer)' : 'Cash Drawer'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('bank')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                viewMode === 'bank'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isMr ? 'बँक खाते (BC)' : 'Bank Account'}
            </button>
          </div>

          {onNavigateToRegister && (
            <button
              type="button"
              onClick={onNavigateToRegister}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isMr ? 'रजिस्टर उघडा' : 'Open Register'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3 Metric Mini Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">

        {/* Total Credits */}
        <div className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-xs text-emerald-800 font-bold">
            <span className="flex items-center gap-1">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>{viewMode === 'cash' ? (isMr ? 'एकूण जमा (Total Credits)' : 'Total Credits') : (isMr ? 'बँकेत जमा (Bank Credits)' : 'Bank Credits')}</span>
            </span>
            <span className="text-[10px] bg-emerald-200/80 text-emerald-950 px-1.5 py-0.5 rounded font-mono font-bold">
              +{viewMode === 'cash' ? audit.cashReceivedCount : audit.cashDisbursedCount}
            </span>
          </div>
          <div className="text-2xl font-black text-emerald-900 font-mono">
            ₹{(viewMode === 'cash' ? audit.cashReceivedAmount : audit.bankAccountCredit).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-emerald-700">
            {viewMode === 'cash'
              ? (isMr ? 'Cash Deposit / Transfer द्वारे ग्राहकांकडून प्राप्त रोख' : 'Cash received via Deposits / Transfers')
              : (isMr ? 'Withdrawal व्यवहारांमुळे बँक सेटलमेंट खात्यात क्रेडिट' : 'Bank settlement credited for withdrawals')}
          </div>
        </div>

        {/* Total Debits */}
        <div className="bg-rose-50/70 border border-rose-200 p-4 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-xs text-rose-800 font-bold">
            <span className="flex items-center gap-1">
              <TrendingDown className="w-4 h-4 text-rose-600" />
              <span>{viewMode === 'cash' ? (isMr ? 'एकूण वाटप (Total Debits)' : 'Total Debits') : (isMr ? 'बँकेतून नावे (Bank Debits)' : 'Bank Debits')}</span>
            </span>
            <span className="text-[10px] bg-rose-200/80 text-rose-950 px-1.5 py-0.5 rounded font-mono font-bold">
              -{viewMode === 'cash' ? audit.cashDisbursedCount : audit.cashReceivedCount}
            </span>
          </div>
          <div className="text-2xl font-black text-rose-900 font-mono">
            ₹{(viewMode === 'cash' ? audit.cashDisbursedAmount : audit.bankAccountDebit).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-rose-700">
            {viewMode === 'cash'
              ? (isMr ? 'AEPS / Withdrawal द्वारे ग्राहकांना वाटलेली रोख' : 'Cash disbursed via AEPS / Withdrawals')
              : (isMr ? 'Deposit / Transfer मुळे BC खात्यातून वजा' : 'Bank settlement debited for deposits/transfers')}
          </div>
        </div>

        {/* Net Balance */}
        <div className="bg-amber-50/70 border border-amber-200 p-4 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-xs text-amber-900 font-bold">
            <span className="flex items-center gap-1">
              <DollarSign className="w-4 h-4 text-amber-600" />
              <span>{isMr ? 'निव्वळ फरक (Net Balance)' : 'Net Balance'}</span>
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
              viewMode === 'cash'
                ? (audit.netCashChange < 0
                    ? 'bg-rose-200 text-rose-950'
                    : audit.netCashChange > 0
                      ? 'bg-emerald-200 text-emerald-950'
                      : 'bg-slate-200 text-slate-900')
                : (audit.netBankChange < 0
                    ? 'bg-rose-200 text-rose-950'
                    : 'bg-emerald-200 text-emerald-950')
            }`}>
              {viewMode === 'cash'
                ? (audit.netCashChange < 0 ? 'कॅश कमी 🔴' : audit.netCashChange > 0 ? 'कॅश वाढ 🟢' : 'समान ⚪')
                : (audit.netBankChange < 0 ? 'बँक घट 🔴' : audit.netBankChange > 0 ? 'बँकेत वाढ 🟢' : 'समान ⚪')}
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {viewMode === 'cash'
              ? `${audit.netCashChange < 0 ? '-' : audit.netCashChange > 0 ? '+' : ''}₹${netCashAbs}`
              : `${audit.netBankChange < 0 ? '-' : audit.netBankChange > 0 ? '+' : ''}₹${netBankAbs}`}
          </div>
          <div className="text-[11px] text-amber-800">
            {viewMode === 'cash'
              ? (audit.netCashChange < 0
                  ? (isMr ? `गल्ल्यातील रोख वाटप जमा रोखीपेक्षा ₹${netCashAbs} जास्त (कॅश कमी)` : `Cash paid out exceeds cash received by ₹${netCashAbs}`)
                  : audit.netCashChange > 0
                    ? (isMr ? `गल्ल्यात ₹${netCashAbs} निव्वळ रोख शिल्लक वाढली` : `Net cash surplus of ₹${netCashAbs} in drawer`)
                    : (isMr ? 'जमा व वाटप रोख पूर्णपणे समान आहे' : 'Cash credits and debits are balanced'))
              : (audit.netBankChange >= 0
                  ? (isMr ? `ऑपरेटरच्या बँक सेटलमेंट खात्यात ₹${netBankAbs} शिल्लक वाढली` : `Bank settlement balance increased by ₹${netBankAbs}`)
                  : (isMr ? `ऑपरेटरच्या बँक सेटलमेंट खात्यातून ₹${netBankAbs} कमी झाले` : `Bank settlement balance decreased by ₹${netBankAbs}`))}
          </div>
        </div>

      </div>

      {/* Recharts Bar Graph */}
      <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1">
          <span>{isMr ? 'आलेखीय ताळमेळ (Bar Graph Visual Comparison)' : 'Graphical Comparison (Recharts)'}</span>
          <span className="text-[11px] text-slate-500 font-mono font-normal">
            {dayTransactions.length} {isMr ? 'व्यवहार पडताळले' : 'transactions verified'}
          </span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 20, right: 30, left: 10, bottom: 10 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="amount"
                radius={[8, 8, 0, 0]}
                maxBarSize={60}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Footer Insight */}
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-200 px-1 gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {audit.successCount} {isMr ? 'व्यवहार बरोबर (Success)' : 'Success'} • {audit.failureCount} {isMr ? 'अयशस्वी (पैसे सुरक्षित)' : 'Failed (no impact)'}
              {audit.pendingCount > 0 && ` • ${audit.pendingCount} ${isMr ? 'प्रलंबित' : 'Pending'}`}
              {audit.nonCashCount > 0 && ` • ${audit.nonCashCount} ${isMr ? 'विना-रोख सेवा' : 'Non-Cash'}`}
            </span>

            {flaggedDayCount > 0 && (
              <button
                type="button"
                onClick={onInspectDeviations}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 text-[11px] font-bold transition cursor-pointer"
              >
                <Flag className="w-3 h-3 text-amber-700" />
                <span>
                  {isMr ? `${flaggedDayCount} फ्लॅग केलेले` : `${flaggedDayCount} Flagged`}
                </span>
              </button>
            )}
          </div>
          <div className="font-mono text-slate-700">
            KO Holding: <span className="font-bold">₹{audit.finalHolding.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

    </div>
  );
};

