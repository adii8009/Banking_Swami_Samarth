import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Files,
  FileText,
  HandCoins,
  History,
  IndianRupee,
  PiggyBank,
  Printer,
  Search,
  Trash2,
  Wallet,
  X,
  Zap
} from 'lucide-react';
import {
  BachatGatFd,
  BachatGatLoan,
  BachatGatState,
  BachatGatTxnType
} from '../types/bachatGat';
import {
  buildMemberDigitalPassbook,
  calcMonthlyLoanInterest,
  formatMonthKeyMr,
  getTodayIsoDate,
  PassbookCategoryFilter
} from '../utils/bachatGatUtils';
import {
  buildSingleMemberPassbookPdf,
  sanitizePdfFilenamePart
} from '../utils/memberPassbookPdfCanvas';
import { tryNativePrintDialog } from '../utils/printHelper';

interface BachatGatDigitalPassbookProps {
  state: BachatGatState;
  selectedMonth: string;
  activeMemberId: string;
  onSelectMember: (memberId: string) => void;
  onBackToMembers?: () => void;
  onOpenEntryModal: (
    action:
      | 'lump_sum'
      | 'share'
      | 'annual_share_12'
      | 'loan_issue'
      | 'loan_repay'
      | 'fd_create'
      | 'dividend',
    memberId: string,
    presetLoan?: BachatGatLoan
  ) => void;
  onOpenOpeningModal: (memberId: string) => void;
  onOpenCloseFd: (fd: BachatGatFd) => void;
  onDeleteTransaction: (txnId: string) => void;
  onExportMemberCsv: (memberId: string) => void;
  onOpenAllMembersPdf?: () => void;
  readOnly?: boolean;
  lang?: 'mr' | 'en';
}

export const BachatGatDigitalPassbook: React.FC<BachatGatDigitalPassbookProps> = ({
  state,
  selectedMonth,
  activeMemberId,
  onSelectMember,
  onBackToMembers,
  onOpenEntryModal,
  onOpenOpeningModal,
  onOpenCloseFd,
  onDeleteTransaction,
  onExportMemberCsv,
  onOpenAllMembersPdf,
  readOnly = false,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';

  const [categoryFilter, setCategoryFilter] = useState<PassbookCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setIsPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const currentMemberIndex = useMemo(() => {
    const idx = state.members.findIndex(m => m.id === activeMemberId);
    return idx >= 0 ? idx : 0;
  }, [state.members, activeMemberId]);

  const currentMember = state.members[currentMemberIndex] || state.members[0];

  const filteredPickerMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return state.members;
    return state.members.filter(
      m =>
        m.name.toLowerCase().includes(q) ||
        m.accountNumber.toLowerCase().includes(q) ||
        String(m.memberNo) === q ||
        m.id.toLowerCase().includes(q) ||
        (m.mobile || '').includes(q)
    );
  }, [state.members, memberSearch]);

  const passbookData = useMemo(() => {
    if (!currentMember) return null;
    return buildMemberDigitalPassbook(currentMember, state, selectedMonth);
  }, [currentMember, state, selectedMonth]);

  const getTxnLabel = (type: BachatGatTxnType): string => {
    if (isMr) {
      switch (type) {
        case 'share_deposit':
          return 'मासिक शेअर्स जमा';
        case 'loan_disbursed':
          return 'कर्ज वाटप';
        case 'loan_repayment':
          return 'कर्ज परतफेड (१% व्याज)';
        case 'fd_deposit':
          return 'FD ठेव (१०% वार्षिक)';
        case 'fd_withdrawal':
          return 'FD बंद / परतफेड';
        case 'dividend_payout':
          return 'वार्षिक डिविडंट / लाभांश वाटप';
        case 'bank_interest':
          return 'बँक व्याज जमा';
        case 'other_expense':
          return 'इतर खर्च';
      }
    }
    switch (type) {
      case 'share_deposit':
        return 'Share Deposit';
      case 'loan_disbursed':
        return 'Loan Disbursed';
      case 'loan_repayment':
        return 'Loan Repayment';
      case 'fd_deposit':
        return 'FD Deposit';
      case 'fd_withdrawal':
        return 'FD Closed';
      case 'dividend_payout':
        return 'Annual Dividend';
      case 'bank_interest':
        return 'Bank Interest';
      case 'other_expense':
        return 'Other Expense';
    }
  };

  const displayedEntries = useMemo(() => {
    if (!passbookData) return [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = passbookData.entriesChronological.filter(entry => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (!q) return true;
      const label = getTxnLabel(entry.txn.type).toLowerCase();
      return (
        entry.txn.date.includes(q) ||
        entry.txn.monthKey.includes(q) ||
        label.includes(q) ||
        (entry.txn.notes || '').toLowerCase().includes(q) ||
        String(entry.txn.amount).includes(q)
      );
    });
    return sortOrder === 'asc' ? filtered : filtered.slice().reverse();
  }, [passbookData, categoryFilter, searchQuery, sortOrder, isMr]);

  if (!currentMember || !passbookData) return null;

  const { summary, loans, fds, counts } = passbookData;
  const activeLoan = loans.find(l => l.status === 'active' && l.outstandingPrincipal > 0);
  const todayIso = getTodayIsoDate();

  const handlePrevMember = () => {
    if (state.members.length === 0) return;
    const prevIdx =
      (currentMemberIndex - 1 + state.members.length) % state.members.length;
    onSelectMember(state.members[prevIdx].id);
  };

  const handleNextMember = () => {
    if (state.members.length === 0) return;
    const nextIdx = (currentMemberIndex + 1) % state.members.length;
    onSelectMember(state.members[nextIdx].id);
  };

  const handleDownloadPassbookPdf = async () => {
    setIsGeneratingPdf(true);
    setPdfNotice(null);
    try {
      const pdf = buildSingleMemberPassbookPdf(currentMember, state, selectedMonth, lang);
      const blob = pdf.output('blob');
      const url = URL.createObjectURL(blob);
      const safeAcct = sanitizePdfFilenamePart(currentMember.accountNumber || currentMember.id);
      const safeName = sanitizePdfFilenamePart(currentMember.name);
      const fileName = `Passbook_${safeAcct}_${safeName}_${todayIso}.pdf`;
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      setPdfNotice(
        isMr
          ? `✓ ${currentMember.name} (${currentMember.accountNumber}) यांचे संपूर्ण डिजिटल पासबुक A4 PDF (${pdf.getNumberOfPages()} पाने) डाऊनलोड झाले.`
          : `✓ Digital Passbook A4 PDF (${pdf.getNumberOfPages()} pages) downloaded for ${currentMember.name}.`
      );
    } catch (err) {
      console.error('Passbook PDF generation error:', err);
      tryNativePrintDialog();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrintPassbook = async () => {
    const opened = tryNativePrintDialog();
    if (!opened) {
      await handleDownloadPassbookPdf();
    }
  };

  return (
    <section className="space-y-4">
      {/* Top Member Switcher & Toolbar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {onBackToMembers && (
            <button
              type="button"
              onClick={onBackToMembers}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isMr ? 'सर्व ५० सभासद' : 'All 50 Members'}</span>
            </button>
          )}

          {/* Searchable Member Selector */}
          <div ref={pickerRef} className="relative min-w-[260px] sm:min-w-[330px]">
            <button
              type="button"
              onClick={() => {
                setIsPickerOpen(prev => !prev);
                setMemberSearch('');
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:border-[#002a54] text-left text-xs cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-3.5 h-3.5 text-[#002a54] shrink-0" />
                <span className="font-mono font-bold text-[#002a54] shrink-0">
                  {currentMember.accountNumber}
                </span>
                <span className="font-bold text-slate-900 truncate">
                  {currentMember.memberNo}. {currentMember.name}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {isPickerOpen && (
              <div className="absolute left-0 right-0 mt-1 z-40 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                <div className="p-2 border-b border-slate-100 bg-slate-50">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={e => setMemberSearch(e.target.value)}
                      autoFocus
                      placeholder={
                        isMr
                          ? 'खाते क्र. (BG-1001), नाव किंवा मोबाईल शोधा...'
                          : 'Search account no, name or mobile...'
                      }
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#002a54]"
                    />
                  </div>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {filteredPickerMembers.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-slate-500">
                      {isMr ? 'सभासद सापडला नाही.' : 'No matching member.'}
                    </div>
                  ) : (
                    filteredPickerMembers.map(m => {
                      const isActive = m.id === currentMember.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            onSelectMember(m.id);
                            setIsPickerOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#002a54] text-white'
                              : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="min-w-0 truncate">
                            <span
                              className={`font-mono font-bold mr-2 ${
                                isActive ? 'text-sky-200' : 'text-[#002a54]'
                              }`}
                            >
                              {m.accountNumber}
                            </span>
                            <span className="font-bold">
                              {m.memberNo}. {m.name}
                            </span>
                          </div>
                          {m.mobile && (
                            <span
                              className={`font-mono text-[10px] shrink-0 ${
                                isActive ? 'text-slate-200' : 'text-slate-400'
                              }`}
                            >
                              {m.mobile}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Prev / Next Member */}
          <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 divide-x divide-slate-200">
            <button
              type="button"
              onClick={handlePrevMember}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-l-lg whitespace-nowrap cursor-pointer"
              title={isMr ? 'मागील सभासद' : 'Previous member'}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>{isMr ? 'मागील' : 'Prev'}</span>
            </button>
            <span className="px-2.5 py-2 text-[11px] font-mono tabular-nums font-bold text-slate-500">
              {currentMemberIndex + 1}/{state.members.length}
            </span>
            <button
              type="button"
              onClick={handleNextMember}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-r-lg whitespace-nowrap cursor-pointer"
              title={isMr ? 'पुढील सभासद' : 'Next member'}
            >
              <span>{isMr ? 'पुढील' : 'Next'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Export Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPassbookPdf}
            disabled={isGeneratingPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
              <span>
              {isGeneratingPdf
                ? isMr
                  ? 'PDF तयार होत आहे...'
                  : 'Generating PDF...'
                : isMr
                ? 'पासबुक PDF डाऊनलोड'
                : 'Download Passbook PDF'}
            </span>
          </button>

          <button
            type="button"
            onClick={handlePrintPassbook}
            disabled={isGeneratingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 text-emerald-900 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isMr ? 'प्रिंट' : 'Print'}</span>
          </button>

          {onOpenAllMembersPdf && (
            <button
              type="button"
              onClick={onOpenAllMembersPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[#002a54] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Files className="w-3.5 h-3.5" />
              <span>
                {isMr ? 'सर्व ५० सभासद PDF (एकत्र / स्वतंत्र)' : 'All Members PDF'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onExportMemberCsv(currentMember.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {pdfNotice && (
        <div className="no-print px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{pdfNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setPdfNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Printable & Exportable Digital Passbook Body */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
        {/* Digital Passbook Official Cover Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#002a54]">
              {state.config.groupName} ·{' '}
              {isMr ? 'डिजिटल खाते पासबुक (शेअर्स · कर्ज · FD)' : 'Digital Account Passbook'}
            </div>
            {(state.config.bankNameBranch || state.config.bankAccountNumber || state.config.ifscCode) && (
              <div className="text-[11px] font-semibold text-slate-600 flex flex-wrap items-center gap-x-3">
                {state.config.bankNameBranch && <span>{state.config.bankNameBranch}</span>}
                {state.config.bankAccountNumber && (
                  <span className="font-mono text-slate-800">
                    Ac No. {state.config.bankAccountNumber}
                  </span>
                )}
                {state.config.ifscCode && (
                  <span className="font-mono text-slate-800">
                    IFSC: {state.config.ifscCode}
                  </span>
                )}
              </div>
            )}
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {currentMember.memberNo}. {currentMember.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <span>
                {isMr ? 'खाते क्रमांक:' : 'Account No:'}{' '}
                <strong className="font-mono text-[#002a54]">
                  {currentMember.accountNumber}
                </strong>
              </span>
              <span>
                {isMr ? 'सभासद आयडी:' : 'Member ID:'}{' '}
                <strong className="font-mono text-slate-800">{currentMember.id}</strong>
              </span>
              {currentMember.mobile && (
                <span>
                  {isMr ? 'मोबाईल:' : 'Mobile:'}{' '}
                  <strong className="font-mono text-slate-800">{currentMember.mobile}</strong>
                </span>
              )}
              <span>
                {isMr ? 'दिनांक:' : 'As of:'}{' '}
                <strong className="font-mono text-slate-800">{todayIso}</strong>
              </span>
            </div>
          </div>

          <div className="text-left sm:text-right text-xs text-slate-500 space-y-0.5 shrink-0">
            <div>
              {isMr ? 'नियमित मासिक शेअर्स:' : 'Monthly Share:'}{' '}
              <strong className="font-mono text-slate-800">
                ₹{state.config.monthlyShareAmount.toLocaleString('en-IN')}
              </strong>
            </div>
            <div>
              {isMr ? 'कर्ज दर:' : 'Loan Rate:'}{' '}
              <strong className="font-mono text-slate-800">
                {state.config.loanMonthlyInterestRatePct}% {isMr ? 'मासिक' : '/mo'}
              </strong>{' '}
              · {isMr ? 'FD दर:' : 'FD Rate:'}{' '}
              <strong className="font-mono text-slate-800">
                {state.config.fdAnnualInterestRatePct}% {isMr ? 'वार्षिक' : 'p.a.'}
              </strong>
            </div>
            <div>
              {formatMonthKeyMr(selectedMonth, lang)}:{' '}
              <strong
                className={
                  summary.paidSelectedMonth ? 'text-emerald-700' : 'text-amber-700'
                }
              >
                {summary.paidSelectedMonth
                  ? isMr
                    ? 'चालू महिना जमा'
                    : 'Paid'
                  : isMr
                  ? 'चालू महिना बाकी'
                  : 'Pending'}
              </strong>
            </div>
          </div>
        </div>

        {/* Hairline 4-Metric Member Balance Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border border-slate-200 rounded-xl bg-slate-50/70">
          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-slate-400" />
              <span>{isMr ? 'एकूण जमा शेअर्स शिल्लक' : 'Total Shares Balance'}</span>
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
              ₹{summary.totalSharesDeposited.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {isMr ? 'महिने / नोंदी:' : 'Months:'} {summary.shareMonthsCount}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <HandCoins className="w-3.5 h-3.5 text-slate-400" />
              <span>{isMr ? 'बाकी कर्ज (१% मासिक)' : 'Outstanding Loan (1%/mo)'}</span>
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-amber-700 mt-0.5">
              ₹{summary.activeLoanPrincipal.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {isMr ? 'मासिक १% व्याज:' : 'Monthly 1%:'} ₹
              {summary.monthlyLoanInterestDue.toLocaleString('en-IN')} ·{' '}
              {isMr ? 'जमा व्याज:' : 'Paid:'} ₹
              {summary.totalLoanInterestPaid.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <PiggyBank className="w-3.5 h-3.5 text-slate-400" />
              <span>{isMr ? 'सक्रिय FD शिल्लक (१०%)' : 'Active FD (10% p.a.)'}</span>
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-[#002a54] mt-0.5">
              ₹{summary.activeFdPrincipal.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-emerald-700 font-mono tabular-nums mt-0.5">
              {isMr ? 'संचित व्याज:' : 'Accrued:'} ₹
              {summary.accruedFdInterestToDate.toLocaleString('en-IN')} ·{' '}
              {isMr ? 'वार्षिक:' : 'Yearly:'} ₹
              {summary.annualFdInterestExpected.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <IndianRupee className="w-3.5 h-3.5 text-slate-400" />
              <span>{isMr ? 'एकूण पासबुक व्यवहार' : 'Total Passbook Entries'}</span>
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
              {counts.all}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {isMr ? 'शेअर्स:' : 'Sh:'} {counts.shares} ·{' '}
              {isMr ? 'कर्ज:' : 'Ln:'} {counts.loans} · FD: {counts.fds} ·{' '}
              {isMr ? 'डिविडंट:' : 'Div:'} ₹{summary.totalDividendReceived.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Quick Member Actions (hidden in PDF capture & readOnly member mode) */}
        {!readOnly && (
        <div className="no-print flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onOpenEntryModal('lump_sum', currentMember.id)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isMr ? '+ एकदा रक्कम भरा (Auto)' : '+ Auto Lump-Sum'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenEntryModal('share', currentMember.id)}
            className="px-3 py-1.5 rounded-lg bg-[#002a54] hover:bg-[#093e78] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {isMr ? '+ शेअर्स जमा (₹२,०००)' : '+ Deposit Share'}
          </button>
          <button
            type="button"
            onClick={() => onOpenEntryModal('annual_share_12', currentMember.id)}
            className="px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {isMr
              ? `+ १२ महिने शेअर्स (₹${(state.config.monthlyShareAmount * 12).toLocaleString('en-IN')})`
              : `+ 12 Months Shares (₹${(state.config.monthlyShareAmount * 12).toLocaleString('en-IN')})`}
          </button>
          <button
            type="button"
            onClick={() => onOpenEntryModal('loan_issue', currentMember.id)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {isMr ? '+ कर्ज द्या (१%)' : '+ Issue Loan'}
          </button>
          {activeLoan && (
            <button
              type="button"
              onClick={() => onOpenEntryModal('loan_repay', currentMember.id, activeLoan)}
              className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {isMr ? '+ हप्ता / १% व्याज भरा' : '+ Repay Loan / Interest'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenEntryModal('fd_create', currentMember.id)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {isMr ? '+ नवीन FD (१०%)' : '+ New FD'}
          </button>
          <button
            type="button"
            onClick={() => onOpenEntryModal('dividend', currentMember.id)}
            className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {isMr ? '+ वार्षिक डिविडंट' : '+ Dividend'}
          </button>
          <button
            type="button"
            onClick={() => onOpenOpeningModal(currentMember.id)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[#002a54]" />
            <span>{isMr ? 'अगोदरची शिल्लक भरा' : 'Opening Balance'}</span>
          </button>
        </div>
        )}

        {/* Active & Closed Loans / FDs Summary Panels */}
        {(loans.length > 0 || fds.length > 0) && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {loans.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-extrabold text-slate-800">
                  {isMr
                    ? `कर्ज खाते तपशील (${loans.length})`
                    : `Loan Accounts (${loans.length})`}
                </h3>
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="px-2.5 py-2">{isMr ? 'दिनांक' : 'Date'}</th>
                        <th className="px-2.5 py-2 text-right">{isMr ? 'मूळ कर्ज' : 'Principal'}</th>
                        <th className="px-2.5 py-2 text-right">{isMr ? 'बाकी मुद्दल' : 'Balance'}</th>
                        <th className="px-2.5 py-2 text-right">{isMr ? '१% मासिक' : '1%/mo'}</th>
                        <th className="px-2.5 py-2 text-center">{isMr ? 'स्थिती' : 'Status'}</th>
                        {!readOnly && (
                          <th className="no-print px-2.5 py-2 text-right">{isMr ? 'कृती' : 'Action'}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loans.map(loan => {
                        const moInt = calcMonthlyLoanInterest(
                          loan.outstandingPrincipal,
                          loan.monthlyRatePct
                        );
                        return (
                          <tr key={loan.id}>
                            <td className="px-2.5 py-2 align-top">
                              <div className="font-mono tabular-nums whitespace-nowrap">
                                {loan.startDate}
                              </div>
                              {loan.chequeNumber && (
                                <div className="text-[10px] font-mono font-bold text-[#002a54] whitespace-nowrap">
                                  {isMr ? 'चेक क्र.:' : 'Chq:'} {loan.chequeNumber}
                                </div>
                              )}
                              {loan.witnessSummary && (
                                <div className="text-[10px] font-semibold text-amber-800 max-w-[180px]">
                                  {loan.witnessSummary}
                                </div>
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                              ₹{loan.principal.toLocaleString('en-IN')}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold text-amber-700">
                              ₹{loan.outstandingPrincipal.toLocaleString('en-IN')}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums text-rose-700">
                              {loan.status === 'active'
                                ? `₹${moInt.toLocaleString('en-IN')}`
                                : '-'}
                            </td>
                            <td className="px-2.5 py-2 text-center font-bold">
                              <span
                                className={
                                  loan.status === 'active'
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }
                              >
                                {loan.status === 'active'
                                  ? isMr
                                    ? 'सक्रिय'
                                    : 'Active'
                                  : isMr
                                  ? 'पूर्ण'
                                  : 'Closed'}
                              </span>
                            </td>
                            {!readOnly && (
                              <td className="no-print px-2.5 py-2 text-right">
                                {loan.status === 'active' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenEntryModal('loan_repay', currentMember.id, loan)
                                    }
                                    className="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-800 whitespace-nowrap cursor-pointer"
                                  >
                                    {isMr ? 'हप्ता भरा' : 'Pay'}
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {fds.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-extrabold text-slate-800">
                  {isMr
                    ? `FD ठेव तपशील · १०% वार्षिक (${fds.length})`
                    : `Fixed Deposits · 10% p.a. (${fds.length})`}
                </h3>
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="px-2.5 py-2">{isMr ? 'दिनांक' : 'Date'}</th>
                        <th className="px-2.5 py-2 text-right">{isMr ? 'रक्कम' : 'Principal'}</th>
                        <th className="px-2.5 py-2 text-right">{isMr ? 'आजपर्यंत व्याज' : 'Accrued'}</th>
                        <th className="px-2.5 py-2 text-right">{isMr ? 'परिपक्वता' : 'Maturity'}</th>
                        <th className="px-2.5 py-2 text-center">{isMr ? 'स्थिती' : 'Status'}</th>
                        {!readOnly && (
                          <th className="no-print px-2.5 py-2 text-right">{isMr ? 'कृती' : 'Action'}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fds.map(fd => (
                        <tr key={fd.id}>
                          <td className="px-2.5 py-2 font-mono tabular-nums whitespace-nowrap">
                            {fd.startDate}
                          </td>
                          <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold text-[#002a54]">
                            ₹{fd.principal.toLocaleString('en-IN')}
                          </td>
                          <td className="px-2.5 py-2 text-right font-mono tabular-nums text-emerald-700">
                            ₹
                            {(fd.status === 'closed'
                              ? fd.settledInterest || 0
                              : fd.calc.accruedInterest
                            ).toLocaleString('en-IN')}
                          </td>
                          <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold">
                            ₹
                            {(fd.status === 'closed'
                              ? fd.principal + (fd.settledInterest || 0)
                              : fd.calc.maturityValue
                            ).toLocaleString('en-IN')}
                          </td>
                          <td className="px-2.5 py-2 text-center font-bold">
                            <span
                              className={
                                fd.status === 'active' ? 'text-emerald-700' : 'text-slate-500'
                              }
                            >
                              {fd.status === 'active'
                                ? isMr
                                  ? 'सक्रिय'
                                  : 'Active'
                                : isMr
                                ? 'बंद'
                                : 'Closed'}
                            </span>
                          </td>
                          {!readOnly && (
                            <td className="no-print px-2.5 py-2 text-right">
                              {fd.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCloseFd(fd)}
                                  className="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-800 whitespace-nowrap cursor-pointer"
                                >
                                  {isMr ? 'FD बंद' : 'Close'}
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Unified Chronological Passbook History Table */}
        <div className="space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isMr
                ? 'शेअर्स, कर्ज व FD एकत्रित व्यवहारांचा इतिहास (पासबुक नोंदवही)'
                : 'Unified Passbook Ledger — Shares, Loans & FDs'}
            </h3>

            {/* Filter & Sort Controls */}
            <div className="no-print flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                {(
                  [
                    { id: 'all', mr: `सर्व एकत्रित (${counts.all})`, en: `All (${counts.all})` },
                    { id: 'shares', mr: `शेअर्स (${counts.shares})`, en: `Shares (${counts.shares})` },
                    { id: 'loans', mr: `कर्ज (${counts.loans})`, en: `Loans (${counts.loans})` },
                    { id: 'fds', mr: `FD (${counts.fds})`, en: `FDs (${counts.fds})` },
                    { id: 'dividend', mr: `डिविडंट (${counts.dividend})`, en: `Dividend (${counts.dividend})` }
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === tab.id
                        ? 'bg-[#002a54] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isMr ? tab.mr : tab.en}
                  </button>
                ))}
              </div>

              <div className="relative w-48 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={isMr ? 'दिनांक / रक्कम / नोंद शोधा...' : 'Search date, amt, notes...'}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#002a54]"
                />
              </div>

              <button
                type="button"
                onClick={() => setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 whitespace-nowrap cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-[#002a54]" />
                <span>
                  {sortOrder === 'asc'
                    ? isMr
                      ? 'क्रम: जुने → नवीन'
                      : 'Order: Oldest → Newest'
                    : isMr
                    ? 'क्रम: नवीन आधी'
                    : 'Order: Newest First'}
                </span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="px-3 py-2.5 w-10 text-center">#</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">{isMr ? 'दिनांक' : 'Date'}</th>
                  <th className="px-3 py-2.5">{isMr ? 'व्यवहाराचा प्रकार व तपशील' : 'Particulars'}</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    {isMr ? 'शेअर्स (+/- व शिल्लक)' : 'Shares & Bal.'}
                  </th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    {isMr ? 'कर्ज व व्याज (बाकी)' : 'Loan & Bal.'}
                  </th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    {isMr ? 'FD (शिल्लक)' : 'FD & Bal.'}
                  </th>
                  {!readOnly && (
                    <th className="no-print px-2.5 py-2.5 text-right w-12">
                      {isMr ? 'हटवा' : 'Del'}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedEntries.length === 0 ? (
                  <tr>
                    <td colSpan={readOnly ? 6 : 7} className="py-10 text-center text-slate-500">
                      {isMr
                        ? 'या निकषानुसार कोणताही पासबुक व्यवहार सापडला नाही.'
                        : 'No passbook transactions match this filter.'}
                    </td>
                  </tr>
                ) : (
                  displayedEntries.map((entry, idx) => {
                    const { txn } = entry;
                    const rowNo =
                      sortOrder === 'asc' ? idx + 1 : displayedEntries.length - idx;
                    return (
                      <tr key={txn.id} className="hover:bg-slate-50/70 align-top">
                        <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-400 font-bold">
                          {rowNo}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-800">
                          <div className="font-bold">{txn.date}</div>
                          <div className="text-[10px] text-slate-400">
                            {txn.paymentMode === 'cash'
                              ? isMr
                                ? 'रोख'
                                : 'Cash'
                              : isMr
                              ? 'बँक'
                              : 'Bank'}
                            {txn.type === 'share_deposit' && txn.monthKey
                              ? ` · ${txn.monthKey}`
                              : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900">
                            {getTxnLabel(txn.type)}
                          </div>
                          <div className="mt-0.5">
                            <span
                              className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                txn.entrySource === 'member_verified'
                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {txn.entrySource === 'member_verified'
                                ? isMr
                                  ? 'सभासद नोंद · संचालक प्रमाणित'
                                  : 'Member Entry · Director Verified'
                                : isMr
                                ? 'संचालक यांनी भरली'
                                : 'Entered by Director'}
                            </span>
                          </div>
                          {entry.dividendReceived > 0 && (
                            <div className="text-[11px] font-mono font-bold text-emerald-700 mt-0.5">
                              +₹{entry.dividendReceived.toLocaleString('en-IN')}{' '}
                              {isMr ? 'डिविडंट प्राप्त' : 'Dividend Received'}
                            </div>
                          )}
                          {txn.notes && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {txn.notes}
                            </div>
                          )}
                        </td>

                        {/* Shares Column + Running Share Balance */}
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {entry.shareCredit > 0 ? (
                            <div className="font-extrabold text-emerald-700">
                              +₹{entry.shareCredit.toLocaleString('en-IN')}
                            </div>
                          ) : (
                            <div className="text-slate-300">-</div>
                          )}
                          <div className="text-[10px] text-slate-500">
                            {isMr ? 'शिल्लक:' : 'Bal:'} ₹
                            {entry.runningShareBalance.toLocaleString('en-IN')}
                          </div>
                        </td>

                        {/* Loan Column + Running Loan Balance */}
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {entry.loanDebit > 0 ? (
                            <div className="font-extrabold text-amber-700">
                              +₹{entry.loanDebit.toLocaleString('en-IN')}{' '}
                              <span className="text-[10px] font-normal">
                                ({isMr ? 'घेतले' : 'Out'})
                              </span>
                            </div>
                          ) : entry.loanCredit > 0 || entry.loanInterest > 0 ? (
                            <div>
                              {entry.loanCredit > 0 && (
                                <div className="font-extrabold text-emerald-700">
                                  -₹{entry.loanCredit.toLocaleString('en-IN')}{' '}
                                  <span className="text-[10px] font-normal">
                                    ({isMr ? 'मुद्दल' : 'Prin'})
                                  </span>
                                </div>
                              )}
                              {entry.loanInterest > 0 && (
                                <div className="text-[10px] font-bold text-rose-700">
                                  +{isMr ? 'व्याज' : 'Int'} ₹
                                  {entry.loanInterest.toLocaleString('en-IN')}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-slate-300">-</div>
                          )}
                          <div className="text-[10px] text-slate-500">
                            {isMr ? 'बाकी:' : 'Bal:'} ₹
                            {entry.runningLoanBalance.toLocaleString('en-IN')}
                          </div>
                        </td>

                        {/* FD Column + Running FD Balance */}
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {entry.fdDeposit > 0 ? (
                            <div className="font-extrabold text-[#002a54]">
                              +₹{entry.fdDeposit.toLocaleString('en-IN')}
                            </div>
                          ) : entry.fdWithdrawal > 0 || entry.fdInterest > 0 ? (
                            <div>
                              <div className="font-extrabold text-slate-700">
                                -₹{entry.fdWithdrawal.toLocaleString('en-IN')}
                              </div>
                              {entry.fdInterest > 0 && (
                                <div className="text-[10px] font-bold text-emerald-700">
                                  +{isMr ? 'व्याज' : 'Int'} ₹
                                  {entry.fdInterest.toLocaleString('en-IN')}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-slate-300">-</div>
                          )}
                          <div className="text-[10px] text-slate-500">
                            {isMr ? 'शिल्लक:' : 'Bal:'} ₹
                            {entry.runningFdBalance.toLocaleString('en-IN')}
                          </div>
                        </td>

                        {!readOnly && (
                          <td className="no-print px-2.5 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteTransaction(txn.id)}
                              className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                              title={isMr ? 'नोंद हटवा' : 'Delete entry'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-slate-900">
                  <td colSpan={3} className="px-3 py-2.5">
                    {isMr ? 'सद्यस्थिती अंतिम शिल्लक (पासबुक क्लोजिंग)' : 'Current Closing Balances'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                    ₹{summary.totalSharesDeposited.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                    ₹{summary.activeLoanPrincipal.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#002a54] whitespace-nowrap">
                    ₹{summary.activeFdPrincipal.toLocaleString('en-IN')}
                  </td>
                  {!readOnly && <td className="no-print px-2.5 py-2.5" />}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
