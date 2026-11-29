import React, { useEffect, useMemo, useRef, useState } from 'react';
import { exportElementToA4Pdf, tryNativePrintDialog } from '../utils/printHelper';
import {
  BachatGatFd,
  BachatGatLoan,
  BachatGatMember,
  BachatGatState,
  BachatGatTxnType,
  MemberFinancialSummary
} from '../types/bachatGat';
import {
  applyLumpSumCollection,
  bulkUpdateMemberNames,
  calcFdInterestDetails,
  calcMonthlyLoanInterest,
  closeFdEntry,
  computeConsolidatedSummary,
  computeMemberFinancialSummary,
  createFdEntry,
  deleteBachatGatTransaction,
  DividendDistributionMode,
  formatDefaultAccountNo,
  formatMonthKeyMr,
  getCurrentMonthKey,
  getLastDayOfMonthIso,
  getMemberDisplayName,
  getPreviousMonthKey,
  getTodayIsoDate,
  GROUP_ACCOUNT_HOLDER_ID,
  GROUP_FD_HOLDER_ID,
  issueMemberLoan,
  loadBachatGatState,
  LumpSumSurplusAction,
  MultiMonthDiscountAccounting,
  MultiMonthDiscountType,
  previewAnnualDividend,
  previewLumpSumAllocation,
  previewMultiMonthShareDeposit,
  recordAnnualDividend,
  recordBankInterest,
  recordBulkOpeningShares,
  recordLoanRepayment,
  recordMonthlyShareForMembers,
  recordMultiMonthShareDeposit,
  recordOpeningBalancesForMember,
  recordOtherExpense,
  saveBachatGatState
} from '../utils/bachatGatUtils';
import {
  Users,
  Plus,
  Search,
  Download,
  Printer,
  CheckCircle2,
  Clock,
  IndianRupee,
  Wallet,
  PiggyBank,
  HandCoins,
  BookOpen,
  Trash2,
  X,
  Pencil,
  Check,
  UserPlus,
  Zap,
  ChevronDown,
  History,
  FileText,
  Files,
  CalendarRange,
  ShieldCheck,
  Lock,
  MessageSquarePlus,
  LogOut
} from 'lucide-react';
import { BachatGatProjectedPdfModal } from './BachatGatProjectedPdfModal';
import { BachatGatDigitalPassbook } from './BachatGatDigitalPassbook';
import { BachatGatAllMembersPdfModal } from './BachatGatAllMembersPdfModal';
import { BachatGatLoginGate } from './BachatGatLoginGate';
import { BachatGatIssuesPanel } from './BachatGatIssuesPanel';
import {
  BachatGatInstallmentClaim,
  BachatGatLoanRequest,
  BachatGatLoanRequestStatus,
  BachatGatMemberIssue,
  BachatGatRole,
  BachatGatSubmissionType,
  StoredBachatGatSession,
  clearBachatGatSession,
  deleteBachatGatIssue,
  deleteBachatGatLoanRequest,
  getBachatGatSession,
  loadBachatGatIssues,
  loadBachatGatLoanRequests,
  setBachatGatSession,
  submitBachatGatIssue,
  submitBachatGatLoanRequest,
  touchBachatGatSessionActivity,
  updateBachatGatIssue,
  updateBachatGatLoanRequestStatus
} from '../utils/bachatGatAuthUtils';
import { AutoLogoutReason } from '../utils/sessionTimeout';
import { useSessionTimeout } from '../hooks/useSessionTimeout';

interface BachatGatViewProps {
  lang?: 'mr' | 'en';
}

type SubTabType = 'members' | 'consolidated' | 'loans' | 'fds' | 'passbook' | 'issues';
type MemberFilterType = 'all' | 'unpaid_month' | 'paid_month' | 'has_loan' | 'has_fd';
type ModalActionType =
  | 'lump_sum'
  | 'share'
  | 'annual_share_12'
  | 'loan_issue'
  | 'loan_repay'
  | 'fd_create'
  | 'dividend'
  | 'bank_interest'
  | 'other_expense';

export const BachatGatView: React.FC<BachatGatViewProps> = ({ lang = 'mr' }) => {
  const isMr = lang === 'mr';

  const [bgSession, setBgSession] = useState<StoredBachatGatSession | null>(() =>
    getBachatGatSession()
  );
  const [bgLogoutReason, setBgLogoutReason] = useState<AutoLogoutReason | null>(null);
  const [issues, setIssues] = useState<BachatGatMemberIssue[]>(() => loadBachatGatIssues());
  const [loanRequests, setLoanRequests] = useState<BachatGatLoanRequest[]>(() =>
    loadBachatGatLoanRequests()
  );
  const [linkedLoanRequestId, setLinkedLoanRequestId] = useState<string | null>(null);

  const isDirectorMode = bgSession?.role === 'director';
  const isMemberMode = bgSession?.role === 'member';

  const [state, setState] = useState<BachatGatState>(() => loadBachatGatState());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [subTab, setSubTab] = useState<SubTabType>('members');
  const [isPrintingView, setIsPrintingView] = useState(false);
  const bachatGatPrintRef = useRef<HTMLDivElement | null>(null);

  // Search & Filters
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<MemberFilterType>('all');
  const [txnSearch, setTxnSearch] = useState('');
  const [txnTypeFilter, setTxnTypeFilter] = useState<'all' | BachatGatTxnType>('all');
  const [txnMonthScope, setTxnMonthScope] = useState<'all' | 'selected'>('all');

  // Inline member edit
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingAccountNumber, setEditingAccountNumber] = useState('');
  const [editingName, setEditingName] = useState('');
  const [editingMobile, setEditingMobile] = useState('');

  // Individual member digital passbook selection
  const [activePassbookMemberId, setActivePassbookMemberId] = useState<string>(
    () => loadBachatGatState().members[0]?.id || 'BG-01'
  );

  // Bulk rename 50 members modal
  const [isBulkRenameOpen, setIsBulkRenameOpen] = useState(false);
  const [bulkNamesText, setBulkNamesText] = useState('');

  // Unified transaction entry modal
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [modalAction, setModalAction] = useState<ModalActionType>('share');
  const [formMemberId, setFormMemberId] = useState<string>('BG-01');
  const [modalMemberSearch, setModalMemberSearch] = useState<string>('');
  const [isMemberPickerOpen, setIsMemberPickerOpen] = useState<boolean>(false);
  const [formLoanId, setFormLoanId] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(() => getTodayIsoDate());
  const [formMonthKey, setFormMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [formAmount, setFormAmount] = useState<string>('2000');
  const [formPrincipalPart, setFormPrincipalPart] = useState<string>('0');
  const [formInterestPart, setFormInterestPart] = useState<string>('0');
  const [formTenureMonths, setFormTenureMonths] = useState<string>('12');
  const [formPaymentMode, setFormPaymentMode] = useState<'cash' | 'bank'>('cash');
  const [formSurplusAction, setFormSurplusAction] = useState<LumpSumSurplusAction>('return');
  const [formNotes, setFormNotes] = useState<string>('');
  const [dividendScope, setDividendScope] = useState<'all_active' | 'single'>('all_active');
  const [dividendDistMode, setDividendDistMode] = useState<DividendDistributionMode>('per_member_equal');
  const [dividendYearLabel, setDividendYearLabel] = useState<string>(() =>
    String(new Date().getFullYear())
  );
  const [expenseCategory, setExpenseCategory] = useState<string>('मीटिंग व चहा-नाश्ता');
  const [formLoanChequeNo, setFormLoanChequeNo] = useState<string>('');
  const [formWitness1Id, setFormWitness1Id] = useState<string>('');
  const [formWitness2Id, setFormWitness2Id] = useState<string>('');
  const [loanValidationError, setLoanValidationError] = useState<string | null>(null);
  const [formShareMonthsCount, setFormShareMonthsCount] = useState<string>('12');
  const [formSkipPaidMonths, setFormSkipPaidMonths] = useState<boolean>(true);
  const [formShareDiscountType, setFormShareDiscountType] = useState<MultiMonthDiscountType>('flat');
  const [formShareDiscountValue, setFormShareDiscountValue] = useState<string>('0');
  const [formShareDiscountAccounting, setFormShareDiscountAccounting] =
    useState<MultiMonthDiscountAccounting>('full_share_with_rebate');

  // Close FD Modal
  const [closingFd, setClosingFd] = useState<BachatGatFd | null>(null);
  const [closeFdDate, setCloseFdDate] = useState<string>(() => getTodayIsoDate());
  const [closeFdInterest, setCloseFdInterest] = useState<string>('0');
  const [closeFdMode, setCloseFdMode] = useState<'cash' | 'bank'>('bank');

  // Opening / Previous Balances Modal (अगोदरची शेअर्स, कर्ज, FD शिल्लक)
  const [isOpeningModalOpen, setIsOpeningModalOpen] = useState(false);
  const [openingTab, setOpeningTab] = useState<'single' | 'bulk_shares'>('single');
  const [opMemberId, setOpMemberId] = useState<string>('BG-01');
  const [opMemberSearch, setOpMemberSearch] = useState<string>('');
  const [isOpPickerOpen, setIsOpPickerOpen] = useState<boolean>(false);
  const [opShareMonthKey, setOpShareMonthKey] = useState<string>(() => getPreviousMonthKey());
  const [opDate, setOpDate] = useState<string>(() => getLastDayOfMonthIso(getPreviousMonthKey()));
  const [opShareAmount, setOpShareAmount] = useState<string>('');
  const [opLoanOutstanding, setOpLoanOutstanding] = useState<string>('');
  const [opLoanOriginal, setOpLoanOriginal] = useState<string>('');
  const [opLoanInterestPaid, setOpLoanInterestPaid] = useState<string>('');
  const [opLoanStartDate, setOpLoanStartDate] = useState<string>(() =>
    getLastDayOfMonthIso(getPreviousMonthKey())
  );
  const [opFdPrincipal, setOpFdPrincipal] = useState<string>('');
  const [opFdStartDate, setOpFdStartDate] = useState<string>(() =>
    getLastDayOfMonthIso(getPreviousMonthKey())
  );
  const [opFdTenureMonths, setOpFdTenureMonths] = useState<string>('12');
  const [opFdIsGroup, setOpFdIsGroup] = useState<boolean>(false);
  const [opPaymentMode, setOpPaymentMode] = useState<'cash' | 'bank'>('cash');
  const [opNotes, setOpNotes] = useState<string>('');

  // Bulk 50-Member Opening Shares State
  const [bulkOpMonthKey, setBulkOpMonthKey] = useState<string>(() => getPreviousMonthKey());
  const [bulkOpDate, setBulkOpDate] = useState<string>(() =>
    getLastDayOfMonthIso(getPreviousMonthKey())
  );
  const [bulkOpMode, setBulkOpMode] = useState<'cash' | 'bank'>('cash');
  const [bulkFillAllAmount, setBulkFillAllAmount] = useState<string>('');
  const [bulkOpSharesMap, setBulkOpSharesMap] = useState<Record<string, string>>({});

  // Toast feedback
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const [isProjectedPdfOpen, setIsProjectedPdfOpen] = useState(false);
  const [isAllMembersPdfOpen, setIsAllMembersPdfOpen] = useState(false);

  useEffect(() => {
    saveBachatGatState(state);
  }, [state]);

  const showNotice = (msg: string) => {
    setNoticeText(msg);
    setTimeout(() => {
      setNoticeText(prev => (prev === msg ? null : prev));
    }, 3500);
  };

  const pendingIssuesCount = useMemo(
    () => issues.filter(i => i.status === 'pending').length,
    [issues]
  );

  const currentMonthLoanReqCount = useMemo(
    () => loanRequests.filter(r => r.monthKey === selectedMonth).length,
    [loanRequests, selectedMonth]
  );

  const handleLockBachatGat = (autoReason?: AutoLogoutReason) => {
    clearBachatGatSession();
    setBgSession(null);
    setBgLogoutReason(autoReason || null);
    setIsEntryModalOpen(false);
    setIsOpeningModalOpen(false);
    setIsBulkRenameOpen(false);
    setClosingFd(null);
    setEditingMemberId(null);
  };

  useSessionTimeout({
    enabled: Boolean(bgSession),
    loginAtMs: bgSession?.loginAtMs ?? null,
    initialLastActivityMs: bgSession?.lastActivityAtMs ?? null,
    onTouchStorage: touchBachatGatSessionActivity,
    onTimeout: reason => handleLockBachatGat(reason)
  });

  const handleSubmitMemberIssue = (params: {
    submissionType?: BachatGatSubmissionType;
    memberId?: string;
    memberLabel: string;
    category: string;
    message: string;
    installmentClaim?: BachatGatInstallmentClaim;
  }) => {
    const created = submitBachatGatIssue(params);
    setIssues(prev => [created, ...prev]);
    showNotice(
      params.submissionType === 'installment_claim'
        ? isMr
          ? 'भरलेल्या हप्त्याची माहिती संचालक पडताळणीसाठी पाठवली आहे.'
          : 'Installment claim sent to the Director for verification.'
        : isMr
        ? 'तुमची अडचण / सूचना संचालकांकडे गोपनीयरीत्या पाठवली आहे.'
        : 'Your issue/suggestion has been sent confidentially to the Director.'
    );
  };

  const handleUpdateMemberIssue = (
    issueId: string,
    status: 'pending' | 'resolved',
    directorNote?: string
  ) => {
    if (!isDirectorMode) return;
    const updated = updateBachatGatIssue(issueId, { status, directorNote });
    setIssues(updated);
    showNotice(
      status === 'resolved'
        ? isMr ? 'अडचण सोडवली म्हणून चिन्हांकित केली.' : 'Issue marked as resolved.'
        : isMr ? 'अडचण पुन्हा प्रलंबित केली.' : 'Issue reopened.'
    );
  };

  const handleApproveInstallmentClaim = (
    issue: BachatGatMemberIssue,
    directorNote?: string
  ) => {
    if (!isDirectorMode || !issue.installmentClaim || !issue.memberId) return;
    const member = state.members.find(m => m.id === issue.memberId);
    if (!member) {
      showNotice(isMr ? 'संबंधित सभासद सापडला नाही.' : 'Member not found.');
      return;
    }

    const claim = issue.installmentClaim;
    const refPart = claim.referenceNo ? ` · संदर्भ: ${claim.referenceNo}` : '';
    const dirNotePart = directorNote ? ` · संचालक नोंद: ${directorNote}` : '';
    const claimNote = `सभासद हप्ता नोंद (संचालक प्रमाणित)${refPart}${dirNotePart}`;

    if (claim.kind === 'share_deposit') {
      const alreadyPaid = state.transactions.some(
        t =>
          t.memberId === member.id &&
          t.type === 'share_deposit' &&
          (t.monthKey || t.date.slice(0, 7)) === claim.monthKey
      );
      if (alreadyPaid) {
        showNotice(
          isMr
            ? `${member.memberNo}. ${member.name} यांचा ${formatMonthKeyMr(claim.monthKey, 'mr')} चा शेअर आधीच नोंदवला आहे; कृपया 'चुकीचे आहे (नाकारा)' निवडा.`
            : `Share for ${member.name} in ${claim.monthKey} is already recorded; please reject as duplicate.`
        );
        return;
      }

      const nextState = recordMonthlyShareForMembers(
        state,
        [member.id],
        claim.monthKey,
        claim.paymentDate,
        claim.paymentMode,
        claim.amount,
        'member_verified',
        claimNote,
        issue.id
      );
      setState(nextState);
      const txnSummary = `${formatMonthKeyMr(claim.monthKey, 'mr')} शेअर्स ₹${claim.amount.toLocaleString('en-IN')} (${member.memberNo}. ${member.name})`;
      const updated = updateBachatGatIssue(issue.id, {
        status: 'approved',
        directorNote,
        approvedTxnNote: txnSummary
      });
      setIssues(updated);
      showNotice(
        isMr
          ? `✓ ${member.name} यांच्या नावाने ₹${claim.amount.toLocaleString('en-IN')} शेअर्स व्यवहार नोंदवला.`
          : `Approved & posted ₹${claim.amount.toLocaleString('en-IN')} share deposit for ${member.name}.`
      );
      return;
    }

    if (claim.kind === 'loan_repayment') {
      const activeLoan = state.loans.find(
        l => l.memberId === member.id && l.status === 'active' && l.outstandingPrincipal > 0
      );
      if (!activeLoan) {
        showNotice(
          isMr
            ? `${member.memberNo}. ${member.name} यांचे कोणतेही सक्रिय कर्ज बाकी नाही; कृपया 'चुकीचे आहे' म्हणून नाकारा.`
            : `${member.name} has no active loan; please reject or verify.`
        );
        return;
      }
      const monthlyInt = calcMonthlyLoanInterest(
        activeLoan.outstandingPrincipal,
        activeLoan.monthlyRatePct || state.config.loanMonthlyInterestRatePct
      );
      const interestPart = Math.min(claim.amount, monthlyInt);
      const principalPart = Math.max(
        0,
        Math.min(
          activeLoan.outstandingPrincipal,
          Math.round((claim.amount - interestPart) * 100) / 100
        )
      );
      if (interestPart + principalPart <= 0) {
        showNotice(isMr ? 'वैध कर्ज परतफेड रक्कम नाही.' : 'Invalid loan repayment amount.');
        return;
      }

      const nextState = recordLoanRepayment(state, {
        loanId: activeLoan.id,
        principalRepaid: principalPart,
        interestPaid: interestPart,
        date: claim.paymentDate,
        paymentMode: claim.paymentMode,
        notes: claimNote,
        entrySource: 'member_verified',
        verifiedFromClaimId: issue.id
      });
      setState(nextState);
      const txnSummary = `कर्ज परतफेड ₹${(principalPart + interestPart).toLocaleString('en-IN')} (व्याज ₹${interestPart.toLocaleString('en-IN')} + मुद्दल ₹${principalPart.toLocaleString('en-IN')}) — ${member.memberNo}. ${member.name}`;
      const updated = updateBachatGatIssue(issue.id, {
        status: 'approved',
        directorNote,
        approvedTxnNote: txnSummary
      });
      setIssues(updated);
      showNotice(
        isMr
          ? `✓ ${member.name} यांच्या नावाने ₹${(principalPart + interestPart).toLocaleString('en-IN')} कर्ज परतफेड नोंदवली.`
          : `Approved & posted loan repayment for ${member.name}.`
      );
      return;
    }

    // lump_sum
    const { nextState, preview } = applyLumpSumCollection(state, {
      memberId: member.id,
      totalAmount: claim.amount,
      monthKey: claim.monthKey,
      date: claim.paymentDate,
      paymentMode: claim.paymentMode,
      surplusAction: 'extra_share',
      notes: claimNote,
      entrySource: 'member_verified',
      verifiedFromClaimId: issue.id
    });
    if (preview.totalApplied <= 0) {
      showNotice(isMr ? 'हप्ता व्यवहार नोंदवता आला नाही.' : 'Could not apply lump-sum amount.');
      return;
    }
    setState(nextState);
    const txnSummary = `एकत्रित व्यवहार ₹${preview.totalApplied.toLocaleString('en-IN')} (${member.memberNo}. ${member.name})`;
    const updated = updateBachatGatIssue(issue.id, {
      status: 'approved',
      directorNote,
      approvedTxnNote: txnSummary
    });
    setIssues(updated);
    showNotice(
      isMr
        ? `✓ ${member.name} यांच्या नावाने ₹${preview.totalApplied.toLocaleString('en-IN')} व्यवहार नोंदवला.`
        : `Approved & posted lump-sum transaction for ${member.name}.`
    );
  };

  const handleRejectInstallmentClaim = (issueId: string, directorNote?: string) => {
    if (!isDirectorMode) return;
    const updated = updateBachatGatIssue(issueId, {
      status: 'rejected',
      directorNote
    });
    setIssues(updated);
    showNotice(
      isMr
        ? 'हप्त्याची नोंद चुकीची म्हणून नाकारली (कोणताही व्यवहार नोंदवला नाही).'
        : 'Installment claim rejected; no transaction posted.'
    );
  };

  const handleDeleteMemberIssue = (issueId: string) => {
    if (!isDirectorMode) return;
    const updated = deleteBachatGatIssue(issueId);
    setIssues(updated);
    showNotice(isMr ? 'अडचण नोंद हटवली.' : 'Issue deleted.');
  };

  const handleSubmitLoanRequest = (params: {
    memberId: string;
    memberLabel: string;
    requestedAmount: number;
    monthKey: string;
    requestedDate: string;
    purpose: string;
  }) => {
    const created = submitBachatGatLoanRequest({
      ...params,
      submittedByRole: bgSession?.role || 'member'
    });
    setLoanRequests(prev => [created, ...prev]);
    showNotice(
      isMr
        ? `✓ ${params.memberLabel}: ₹${params.requestedAmount.toLocaleString('en-IN')} कर्ज मागणी नोंदवली.`
        : `Loan request of ₹${params.requestedAmount.toLocaleString('en-IN')} submitted.`
    );
  };

  const handleUpdateLoanRequestStatus = (
    requestId: string,
    status: BachatGatLoanRequestStatus,
    directorNote?: string
  ) => {
    if (!isDirectorMode) return;
    const updated = updateBachatGatLoanRequestStatus(requestId, status, directorNote);
    setLoanRequests(updated);
    showNotice(
      status === 'approved'
        ? isMr
          ? 'कर्ज मागणी मंजूर केली.'
          : 'Loan request approved.'
        : status === 'rejected'
        ? isMr
          ? 'कर्ज मागणी नाकारली.'
          : 'Loan request rejected.'
        : isMr
        ? 'कर्ज मागणी प्रलंबित केली.'
        : 'Loan request reopened.'
    );
  };

  const handleDeleteLoanRequest = (requestId: string) => {
    if (!isDirectorMode) return;
    const updated = deleteBachatGatLoanRequest(requestId);
    setLoanRequests(updated);
    showNotice(isMr ? 'कर्ज मागणी नोंद हटवली.' : 'Loan request deleted.');
  };

  const handleApproveAndDisburseLoanRequest = (req: BachatGatLoanRequest) => {
    if (!isDirectorMode) return;
    setLinkedLoanRequestId(req.id);
    openEntryModal('loan_issue', req.memberId, undefined, req.requestedAmount);
  };

  // Consolidated Summary
  const summary = useMemo(
    () => computeConsolidatedSummary(state, selectedMonth),
    [state, selectedMonth]
  );

  // Per-member summaries for all 50 members
  const memberSummaries = useMemo<MemberFinancialSummary[]>(() => {
    return state.members.map(m => computeMemberFinancialSummary(m, state, selectedMonth));
  }, [state, selectedMonth]);

  const unpaidMembersInSelectedMonth = useMemo(
    () => memberSummaries.filter(ms => ms.member.active && !ms.paidSelectedMonth),
    [memberSummaries]
  );

  const filteredMemberSummaries = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return memberSummaries.filter(ms => {
      if (memberFilter === 'unpaid_month' && ms.paidSelectedMonth) return false;
      if (memberFilter === 'paid_month' && !ms.paidSelectedMonth) return false;
      if (memberFilter === 'has_loan' && ms.activeLoanPrincipal <= 0) return false;
      if (memberFilter === 'has_fd' && ms.activeFdPrincipal <= 0) return false;
      if (!q) return true;
      return (
        ms.member.name.toLowerCase().includes(q) ||
        ms.member.accountNumber.toLowerCase().includes(q) ||
        String(ms.member.memberNo).includes(q) ||
        (ms.member.mobile || '').includes(q) ||
        ms.member.id.toLowerCase().includes(q)
      );
    });
  }, [memberSummaries, memberSearch, memberFilter]);

  const filteredModalMembers = useMemo(() => {
    const q = modalMemberSearch.trim().toLowerCase();
    if (!q) return memberSummaries;
    return memberSummaries.filter(ms => {
      return (
        ms.member.name.toLowerCase().includes(q) ||
        ms.member.accountNumber.toLowerCase().includes(q) ||
        String(ms.member.memberNo).includes(q) ||
        (ms.member.mobile || '').includes(q) ||
        ms.member.id.toLowerCase().includes(q)
      );
    });
  }, [memberSummaries, modalMemberSearch]);

  const filteredTransactions = useMemo(() => {
    const q = txnSearch.trim().toLowerCase();
    return state.transactions.filter(t => {
      if (txnTypeFilter !== 'all' && t.type !== txnTypeFilter) return false;
      if (txnMonthScope === 'selected' && (t.monthKey || t.date.slice(0, 7)) !== selectedMonth) {
        return false;
      }
      if (!q) return true;
      const memberLabel = getMemberDisplayName(t.memberId, state.members, lang).toLowerCase();
      const mAcct = (state.members.find(m => m.id === t.memberId)?.accountNumber || '').toLowerCase();
      return (
        memberLabel.includes(q) ||
        mAcct.includes(q) ||
        (t.notes || '').toLowerCase().includes(q) ||
        String(t.amount).includes(q) ||
        t.date.includes(q)
      );
    });
  }, [state.transactions, state.members, txnTypeFilter, txnMonthScope, selectedMonth, txnSearch, lang]);

  const openPassbookForMember = (memberId: string) => {
    setActivePassbookMemberId(memberId);
    setSubTab('passbook');
  };

  const memberActiveLoansForForm = useMemo(() => {
    return state.loans.filter(
      l => l.memberId === formMemberId && l.status === 'active' && l.outstandingPrincipal > 0
    );
  }, [state.loans, formMemberId]);

  const lumpSumPreview = useMemo(() => {
    return previewLumpSumAllocation(state, {
      memberId: formMemberId,
      totalAmount: Number(formAmount) || 0,
      monthKey: formMonthKey,
      surplusAction: formSurplusAction
    });
  }, [state, formMemberId, formAmount, formMonthKey, formSurplusAction]);

  const lumpSumMemberSummary = useMemo(() => {
    return memberSummaries.find(ms => ms.member.id === formMemberId) || null;
  }, [memberSummaries, formMemberId]);

  const dividendPreview = useMemo(() => {
    return previewAnnualDividend(state, {
      scope: dividendScope,
      memberId: formMemberId,
      distributionMode: dividendDistMode,
      amount: Number(formAmount) || 0
    });
  }, [state, dividendScope, formMemberId, dividendDistMode, formAmount]);

  const multiMonthSharePreview = useMemo(() => {
    const months = Math.max(1, Math.min(36, Math.round(Number(formShareMonthsCount) || 12)));
    const total = Math.max(0, Number(formAmount) || 0);
    const perMonth = Math.round((total / months) * 100) / 100;
    return previewMultiMonthShareDeposit(state, {
      memberId: formMemberId,
      startMonthKey: formMonthKey,
      monthsCount: months,
      amountPerMonth: perMonth,
      skipAlreadyPaidMonths: formSkipPaidMonths,
      discountType: formShareDiscountType,
      discountValue: Math.max(0, Number(formShareDiscountValue) || 0),
      discountAccounting: formShareDiscountAccounting,
      lang
    });
  }, [
    state,
    formMemberId,
    formMonthKey,
    formShareMonthsCount,
    formAmount,
    formSkipPaidMonths,
    formShareDiscountType,
    formShareDiscountValue,
    formShareDiscountAccounting,
    lang
  ]);

  const filteredOpMembers = useMemo(() => {
    const q = opMemberSearch.trim().toLowerCase();
    if (!q) return memberSummaries;
    return memberSummaries.filter(ms => {
      return (
        ms.member.name.toLowerCase().includes(q) ||
        ms.member.accountNumber.toLowerCase().includes(q) ||
        String(ms.member.memberNo).includes(q) ||
        (ms.member.mobile || '').includes(q) ||
        ms.member.id.toLowerCase().includes(q)
      );
    });
  }, [memberSummaries, opMemberSearch]);

  const opSelectedSummary = useMemo(() => {
    return memberSummaries.find(ms => ms.member.id === opMemberId) || null;
  }, [memberSummaries, opMemberId]);

  const bulkOpTotals = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const m of state.members) {
      const val = Math.max(0, Number(bulkOpSharesMap[m.id]) || 0);
      if (val > 0) {
        count += 1;
        total += val;
      }
    }
    return { count, total };
  }, [state.members, bulkOpSharesMap]);

  // Handlers
  const handleCollectSingleMonthShare = (memberId: string) => {
    if (isMemberMode) return;
    const today = getTodayIsoDate();
    setState(prev =>
      recordMonthlyShareForMembers(prev, [memberId], selectedMonth, today, 'cash')
    );
    const name = getMemberDisplayName(memberId, state.members, lang);
    showNotice(
      isMr
        ? `${name}: ${formatMonthKeyMr(selectedMonth, 'mr')} शेअर ₹${state.config.monthlyShareAmount.toLocaleString('en-IN')} जमा झाले.`
        : `${name}: Monthly share ₹${state.config.monthlyShareAmount} recorded.`
    );
  };

  const handleCollectAllRemainingShares = () => {
    if (isMemberMode) return;
    if (unpaidMembersInSelectedMonth.length === 0) return;
    const ids = unpaidMembersInSelectedMonth.map(ms => ms.member.id);
    const today = getTodayIsoDate();
    setState(prev =>
      recordMonthlyShareForMembers(prev, ids, selectedMonth, today, 'cash')
    );
    showNotice(
      isMr
        ? `${formatMonthKeyMr(selectedMonth, 'mr')} साठी ${ids.length} सभासदांचे प्रत्येकी ₹${state.config.monthlyShareAmount.toLocaleString('en-IN')} (एकूण ₹${(ids.length * state.config.monthlyShareAmount).toLocaleString('en-IN')}) जमा केले!`
        : `Collected shares for ${ids.length} members.`
    );
  };

  const getDefaultWitnessPair = (borrowerId: string): [string, string] => {
    const activeOthers = state.members.filter(m => m.id !== borrowerId && m.active);
    const pool =
      activeOthers.length >= 2
        ? activeOthers
        : state.members.filter(m => m.id !== borrowerId);
    return [pool[0]?.id || '', pool[1]?.id || ''];
  };

  const openEntryModal = (
    action: ModalActionType,
    presetMemberId?: string,
    presetLoan?: BachatGatLoan,
    presetAmount?: number
  ) => {
    if (isMemberMode) return;
    if (!presetAmount) {
      setLinkedLoanRequestId(null);
    }
    const targetMember =
      presetLoan?.memberId || presetMemberId || state.members[0]?.id || 'BG-01';
    setModalAction(action);
    setFormMemberId(targetMember);
    setModalMemberSearch('');
    setIsMemberPickerOpen(false);
    setFormDate(getTodayIsoDate());
    setFormMonthKey(selectedMonth);
    setFormPaymentMode(
      action === 'fd_create' || action === 'bank_interest' ? 'bank' : 'cash'
    );
    setFormNotes('');
    setLoanValidationError(null);

    if (action === 'lump_sum') {
      setFormAmount('20000');
      setFormSurplusAction('return');
    } else if (action === 'share') {
      setFormAmount(String(state.config.monthlyShareAmount));
    } else if (action === 'annual_share_12') {
      setFormShareMonthsCount('12');
      setFormSkipPaidMonths(true);
      setFormShareDiscountType('flat');
      setFormShareDiscountValue('0');
      setFormShareDiscountAccounting('full_share_with_rebate');
      setFormAmount(String(state.config.monthlyShareAmount * 12));
    } else if (action === 'loan_issue') {
      setFormAmount(String(presetAmount && presetAmount > 0 ? presetAmount : 10000));
      setFormLoanChequeNo('');
      const [w1, w2] = getDefaultWitnessPair(targetMember);
      setFormWitness1Id(w1);
      setFormWitness2Id(w2);
    } else if (action === 'loan_repay') {
      const loanToUse =
        presetLoan ||
        state.loans.find(
          l => l.memberId === targetMember && l.status === 'active' && l.outstandingPrincipal > 0
        ) ||
        state.loans.find(l => l.status === 'active' && l.outstandingPrincipal > 0);
      if (loanToUse) {
        setFormMemberId(loanToUse.memberId);
        setFormLoanId(loanToUse.id);
        const autoInterest = calcMonthlyLoanInterest(
          loanToUse.outstandingPrincipal,
          loanToUse.monthlyRatePct || state.config.loanMonthlyInterestRatePct
        );
        setFormInterestPart(String(autoInterest));
        setFormPrincipalPart('0');
      } else {
        setFormLoanId('');
        setFormInterestPart('0');
        setFormPrincipalPart('0');
      }
    } else if (action === 'fd_create') {
      setFormAmount('50000');
      setFormTenureMonths('12');
    } else if (action === 'dividend') {
      setDividendScope(presetMemberId ? 'single' : 'all_active');
      setDividendDistMode('per_member_equal');
      setDividendYearLabel(String(new Date().getFullYear()));
      setFormAmount('1000');
    } else if (action === 'bank_interest') {
      setFormAmount('5000');
      setFormNotes(isMr ? 'बचत खाते तिमाही व्याज' : 'Savings Bank Interest');
    } else if (action === 'other_expense') {
      setFormAmount('500');
      setExpenseCategory(isMr ? 'मीटिंग व चहा-नाश्ता' : 'Meeting & Refreshments');
    }

    setIsEntryModalOpen(true);
  };

  const handleSelectModalMember = (mId: string) => {
    setFormMemberId(mId);
    setModalMemberSearch('');
    setIsMemberPickerOpen(false);
    setLoanValidationError(null);
    if (modalAction === 'loan_issue') {
      if (formWitness1Id === mId || formWitness2Id === mId || !formWitness1Id || !formWitness2Id) {
        const [w1, w2] = getDefaultWitnessPair(mId);
        setFormWitness1Id(w1);
        setFormWitness2Id(w2);
      }
    } else if (modalAction === 'loan_repay') {
      const foundLoan = state.loans.find(
        l => l.memberId === mId && l.status === 'active' && l.outstandingPrincipal > 0
      );
      if (foundLoan) {
        setFormLoanId(foundLoan.id);
        setFormInterestPart(
          String(
            calcMonthlyLoanInterest(
              foundLoan.outstandingPrincipal,
              foundLoan.monthlyRatePct
            )
          )
        );
      } else {
        setFormLoanId('');
        setFormInterestPart('0');
      }
    }
  };

  const handleEntrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMemberMode) return;
    if (modalAction === 'lump_sum') {
      const amt = Math.max(0, Number(formAmount) || 0);
      if (amt <= 0) return;
      const { nextState, preview } = applyLumpSumCollection(state, {
        memberId: formMemberId,
        totalAmount: amt,
        monthKey: formMonthKey,
        date: formDate,
        paymentMode: formPaymentMode,
        surplusAction: formSurplusAction,
        notes: formNotes.trim() || undefined
      });
      if (preview.totalApplied <= 0) return;
      setState(nextState);
      const partsMr: string[] = [];
      if (preview.shareAllocated > 0) partsMr.push(`शेअर्स ₹${preview.shareAllocated.toLocaleString('en-IN')}`);
      if (preview.totalInterestAllocated > 0) partsMr.push(`१% व्याज ₹${preview.totalInterestAllocated.toLocaleString('en-IN')}`);
      if (preview.totalPrincipalAllocated > 0) partsMr.push(`कर्ज मुद्दल ₹${preview.totalPrincipalAllocated.toLocaleString('en-IN')}`);
      if (preview.extraShareAllocated > 0) partsMr.push(`अतिरिक्त शेअर्स ₹${preview.extraShareAllocated.toLocaleString('en-IN')}`);
      if (preview.fdAllocated > 0) partsMr.push(`FD ₹${preview.fdAllocated.toLocaleString('en-IN')}`);
      showNotice(
        isMr
          ? `ऑटो जमा पूर्ण: ${partsMr.join(' + ')} = एकूण ₹${preview.totalApplied.toLocaleString('en-IN')}`
          : `Auto allocated ₹${preview.totalApplied.toLocaleString('en-IN')} across accounts.`
      );
    } else if (modalAction === 'share') {
      const amt = Math.max(0, Number(formAmount) || 0);
      if (amt <= 0) return;
      setState(prev =>
        recordMonthlyShareForMembers(
          prev,
          [formMemberId],
          formMonthKey,
          formDate,
          formPaymentMode,
          amt
        )
      );
      showNotice(isMr ? 'शेअर रक्कम जमा नोंदवली.' : 'Share deposit recorded.');
    } else if (modalAction === 'annual_share_12') {
      const months = Math.max(1, Math.min(36, Math.round(Number(formShareMonthsCount) || 12)));
      const total = Math.max(0, Number(formAmount) || 0);
      if (total <= 0) return;
      const perMonth = Math.round((total / months) * 100) / 100;
      const { nextState, preview } = recordMultiMonthShareDeposit(state, {
        memberId: formMemberId,
        startMonthKey: formMonthKey,
        monthsCount: months,
        amountPerMonth: perMonth,
        date: formDate,
        paymentMode: formPaymentMode,
        skipAlreadyPaidMonths: formSkipPaidMonths,
        discountType: formShareDiscountType,
        discountValue: Math.max(0, Number(formShareDiscountValue) || 0),
        discountAccounting: formShareDiscountAccounting,
        notes: formNotes.trim() || undefined
      });
      const paidItems = preview.items.filter(it => !it.alreadyPaid && it.amount > 0);
      if (paidItems.length === 0) return;
      setState(nextState);
      const memberLabel = getMemberDisplayName(formMemberId, state.members, lang);
      const discText =
        preview.discountAmount > 0
          ? isMr
            ? ` (मूळ ₹${preview.grossAmount.toLocaleString('en-IN')} − डिस्काउंट ₹${preview.discountAmount.toLocaleString('en-IN')} = निव्वळ ₹${preview.netPayableAmount.toLocaleString('en-IN')})`
            : ` (Gross ₹${preview.grossAmount.toLocaleString('en-IN')} − Disc ₹${preview.discountAmount.toLocaleString('en-IN')} = Net ₹${preview.netPayableAmount.toLocaleString('en-IN')})`
          : ` (₹${preview.netPayableAmount.toLocaleString('en-IN')})`;
      showNotice(
        isMr
          ? `${memberLabel}: ${paidItems.length} महिने एकत्रित शेअर्स जमा${discText} — ${paidItems[0].label} ते ${paidItems[paidItems.length - 1].label}`
          : `${memberLabel}: ${paidItems.length} months shares recorded${discText}.`
      );
    } else if (modalAction === 'loan_issue') {
      const amt = Math.max(0, Number(formAmount) || 0);
      if (amt <= 0) return;

      const trimmedCheque = formLoanChequeNo.trim();
      if (formPaymentMode === 'bank') {
        if (!trimmedCheque) {
          setLoanValidationError(
            isMr
              ? 'बँकेतून कर्ज वाटप करताना बँकेचा चेक नंबर टाकणे अनिवार्य (Compulsory) आहे.'
              : 'Bank cheque number is compulsory when issuing a loan via bank.'
          );
          return;
        }
      } else {
        const validW1 = formWitness1Id && formWitness1Id !== formMemberId;
        const validW2 =
          formWitness2Id &&
          formWitness2Id !== formMemberId &&
          formWitness2Id !== formWitness1Id;
        if (!validW1 || !validW2) {
          setLoanValidationError(
            isMr
              ? 'रोख कर्ज वाटपासाठी कर्जदाराव्यतिरिक्त इतर दोन वेगळे सभासद (साक्षीदार) निवडणे अनिवार्य आहे.'
              : 'Please select 2 distinct witness members (other than the borrower) for cash loan.'
          );
          return;
        }
      }

      setLoanValidationError(null);
      setState(prev =>
        issueMemberLoan(prev, {
          memberId: formMemberId,
          principal: amt,
          date: formDate,
          monthlyRatePct: prev.config.loanMonthlyInterestRatePct,
          paymentMode: formPaymentMode,
          chequeNumber: formPaymentMode === 'bank' ? trimmedCheque : undefined,
          witnessMemberIds:
            formPaymentMode === 'cash'
              ? [formWitness1Id, formWitness2Id]
              : undefined,
          notes: formNotes.trim() || undefined
        })
      );
      if (linkedLoanRequestId) {
        const updatedReqs = updateBachatGatLoanRequestStatus(
          linkedLoanRequestId,
          'approved',
          `कर्ज वाटप ₹${amt.toLocaleString('en-IN')} (${formDate})`
        );
        setLoanRequests(updatedReqs);
        setLinkedLoanRequestId(null);
      }
      showNotice(
        formPaymentMode === 'bank'
          ? isMr
            ? `कर्ज वाटप नोंदवले (बँक चेक क्र. ${trimmedCheque}).`
            : `Loan issued via Bank (Cheque #${trimmedCheque}).`
          : isMr
          ? 'रोख कर्ज वाटप नोंदवले (इतर दोन सभासदांसमोर व्यवहार).'
          : 'Cash loan issued in presence of 2 witness members.'
      );
    } else if (modalAction === 'loan_repay') {
      if (!formLoanId) return;
      const pPart = Math.max(0, Number(formPrincipalPart) || 0);
      const iPart = Math.max(0, Number(formInterestPart) || 0);
      if (pPart + iPart <= 0) return;
      setState(prev =>
        recordLoanRepayment(prev, {
          loanId: formLoanId,
          principalRepaid: pPart,
          interestPaid: iPart,
          date: formDate,
          paymentMode: formPaymentMode,
          notes: formNotes.trim() || undefined
        })
      );
      showNotice(isMr ? 'कर्ज हप्ता व व्याज जमा नोंदवले.' : 'Loan repayment recorded.');
    } else if (modalAction === 'fd_create') {
      const amt = Math.max(0, Number(formAmount) || 0);
      if (amt <= 0) return;
      setState(prev =>
        createFdEntry(prev, {
          memberId: formMemberId,
          principal: amt,
          date: formDate,
          tenureMonths: Math.max(1, Number(formTenureMonths) || 12),
          annualRatePct: prev.config.fdAnnualInterestRatePct,
          paymentMode: formPaymentMode,
          notes: formNotes.trim() || undefined
        })
      );
      showNotice(isMr ? 'नवीन FD गुंतवणूक नोंदवली (१०% वार्षिक व्याज).' : 'FD created.');
    } else if (modalAction === 'dividend') {
      const amt = Math.max(0, Number(formAmount) || 0);
      if (amt <= 0) return;
      const { nextState, preview } = recordAnnualDividend(state, {
        scope: dividendScope,
        memberId: formMemberId,
        distributionMode: dividendDistMode,
        amount: amt,
        date: formDate,
        yearLabel: dividendYearLabel,
        paymentMode: formPaymentMode,
        notes: formNotes.trim() || undefined
      });
      if (preview.totalDividendAmount <= 0) return;
      setState(nextState);
      showNotice(
        isMr
          ? `वार्षिक डिविडंट वाटप नोंदवले: ${preview.targetMembersCount} सभासद · एकूण ₹${preview.totalDividendAmount.toLocaleString('en-IN')}`
          : `Annual dividend recorded: ${preview.targetMembersCount} member(s), Total ₹${preview.totalDividendAmount.toLocaleString('en-IN')}`
      );
    } else if (modalAction === 'bank_interest') {
      const amt = Math.max(0, Number(formAmount) || 0);
      if (amt <= 0) return;
      setState(prev =>
        recordBankInterest(prev, {
          amount: amt,
          date: formDate,
          paymentMode: formPaymentMode,
          notes: formNotes.trim() || undefined
        })
      );
      showNotice(
        isMr
          ? `बँक व्याज जमा नोंदवले: +₹${amt.toLocaleString('en-IN')}`
          : `Bank interest credited: +₹${amt.toLocaleString('en-IN')}`
      );
    } else if (modalAction === 'other_expense') {
      const amt = Math.max(0, Number(formAmount) || 0);
      if (amt <= 0) return;
      setState(prev =>
        recordOtherExpense(prev, {
          amount: amt,
          date: formDate,
          category: expenseCategory,
          paymentMode: formPaymentMode,
          notes: formNotes.trim() || undefined
        })
      );
      showNotice(
        isMr
          ? `इतर खर्च नोंदवला: -₹${amt.toLocaleString('en-IN')}`
          : `Other expense recorded: -₹${amt.toLocaleString('en-IN')}`
      );
    }
    setIsEntryModalOpen(false);
  };

  const openOpeningModal = (
    presetMemberId?: string,
    initialTab: 'single' | 'bulk_shares' = 'single'
  ) => {
    if (isMemberMode) return;
    const prevMonth = getPreviousMonthKey();
    const prevMonthEnd = getLastDayOfMonthIso(prevMonth);
    setOpeningTab(initialTab);
    setOpMemberId(presetMemberId || state.members[0]?.id || 'BG-01');
    setOpMemberSearch('');
    setIsOpPickerOpen(false);
    setOpShareMonthKey(prevMonth);
    setOpDate(prevMonthEnd);
    setOpShareAmount('');
    setOpLoanOutstanding('');
    setOpLoanOriginal('');
    setOpLoanInterestPaid('');
    setOpLoanStartDate(prevMonthEnd);
    setOpFdPrincipal('');
    setOpFdStartDate(prevMonthEnd);
    setOpFdTenureMonths('12');
    setOpFdIsGroup(false);
    setOpPaymentMode('cash');
    setOpNotes('');
    setBulkOpMonthKey(prevMonth);
    setBulkOpDate(prevMonthEnd);
    setBulkOpMode('cash');
    setBulkFillAllAmount('');
    setBulkOpSharesMap({});
    setIsOpeningModalOpen(true);
  };

  const handleOpeningSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMemberMode) return;
    const shareAmt = Math.max(0, Number(opShareAmount) || 0);
    const loanOut = Math.max(0, Number(opLoanOutstanding) || 0);
    const loanOrig = Math.max(loanOut, Number(opLoanOriginal) || 0);
    const loanInt = Math.max(0, Number(opLoanInterestPaid) || 0);
    const fdAmt = Math.max(0, Number(opFdPrincipal) || 0);

    if (shareAmt + loanOut + fdAmt <= 0) return;

    const { nextState, added } = recordOpeningBalancesForMember(state, {
      memberId: opMemberId,
      openingDate: opDate,
      shareAmount: shareAmt,
      shareMonthKey: opShareMonthKey,
      loanOriginalPrincipal: loanOrig,
      loanOutstandingPrincipal: loanOut,
      loanInterestPaidTotal: loanInt,
      loanStartDate: opLoanStartDate,
      loanMonthlyRatePct: state.config.loanMonthlyInterestRatePct,
      fdPrincipal: fdAmt,
      fdHolderIsGroup: opFdIsGroup,
      fdStartDate: opFdStartDate,
      fdTenureMonths: Math.max(1, Number(opFdTenureMonths) || 12),
      fdAnnualRatePct: state.config.fdAnnualInterestRatePct,
      paymentMode: opPaymentMode,
      notes: opNotes.trim() || undefined
    });

    setState(nextState);
    const parts: string[] = [];
    if (added.share > 0) parts.push(`शेअर्स ₹${added.share.toLocaleString('en-IN')}`);
    if (added.loanOutstanding > 0)
      parts.push(`बाकी कर्ज ₹${added.loanOutstanding.toLocaleString('en-IN')}`);
    if (added.fd > 0) parts.push(`FD ₹${added.fd.toLocaleString('en-IN')}`);
    const mLabel = getMemberDisplayName(opMemberId, state.members, lang);
    showNotice(
      isMr
        ? `${mLabel}: अगोदरची शिल्लक (${parts.join(' · ')}) सेव्ह झाली!`
        : `Opening balances saved for ${mLabel}.`
    );
    setIsOpeningModalOpen(false);
  };

  const handleOpeningBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMemberMode) return;
    const entries = state.members
      .map(m => ({
        memberId: m.id,
        amount: Math.max(0, Number(bulkOpSharesMap[m.id]) || 0)
      }))
      .filter(x => x.amount > 0);
    if (entries.length === 0) return;

    const { nextState, count, totalAmount } = recordBulkOpeningShares(state, entries, {
      monthKey: bulkOpMonthKey,
      date: bulkOpDate,
      paymentMode: bulkOpMode
    });
    setState(nextState);
    showNotice(
      isMr
        ? `${count} सभासदांचे एकूण ₹${totalAmount.toLocaleString('en-IN')} अगोदरचे शेअर्स सेव्ह केले!`
        : `Saved opening shares for ${count} members (₹${totalAmount.toLocaleString('en-IN')}).`
    );
    setIsOpeningModalOpen(false);
  };

  const handleSaveInlineMember = (member: BachatGatMember) => {
    if (isMemberMode) return;
    const trimmedName = editingName.trim() || `सभासद ${member.memberNo}`;
    const trimmedAccount =
      editingAccountNumber.trim() || formatDefaultAccountNo(member.memberNo);

    const isDuplicateAccount = state.members.some(
      m =>
        m.id !== member.id &&
        m.accountNumber.trim().toLowerCase() === trimmedAccount.toLowerCase()
    );
    if (isDuplicateAccount) {
      showNotice(
        isMr
          ? `खाते नंबर "${trimmedAccount}" आधीच दुसऱ्या सभासदाला दिलेला आहे. कृपया वेगळा खाते नंबर द्या.`
          : `Account number "${trimmedAccount}" is already assigned to another member.`
      );
      return;
    }

    setState(prev => ({
      ...prev,
      members: prev.members.map(m =>
        m.id === member.id
          ? {
              ...m,
              accountNumber: trimmedAccount,
              name: trimmedName,
              mobile: editingMobile.trim()
            }
          : m
      )
    }));
    setEditingMemberId(null);
    showNotice(isMr ? 'सभासद माहिती व खाते नंबर अद्ययावत केला.' : 'Member updated.');
  };

  const handleBulkRenameSave = () => {
    if (isMemberMode) return;
    setState(prev => bulkUpdateMemberNames(prev, bulkNamesText));
    setIsBulkRenameOpen(false);
    showNotice(isMr ? 'सभासदांची नावे अद्ययावत केली.' : 'Member names updated.');
  };

  const handleOpenCloseFd = (fd: BachatGatFd) => {
    if (isMemberMode) return;
    const today = getTodayIsoDate();
    const details = calcFdInterestDetails(
      fd.principal,
      fd.annualRatePct,
      fd.startDate,
      fd.tenureMonths
    );
    setClosingFd(fd);
    setCloseFdDate(today);
    setCloseFdInterest(String(details.accruedInterest || details.maturityInterest));
    setCloseFdMode('bank');
  };

  const handleConfirmCloseFd = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMemberMode || !closingFd) return;
    setState(prev =>
      closeFdEntry(prev, {
        fdId: closingFd.id,
        settledInterest: Math.max(0, Number(closeFdInterest) || 0),
        date: closeFdDate,
        paymentMode: closeFdMode
      })
    );
    setClosingFd(null);
    showNotice(isMr ? 'FD बंद करून मुद्दल व व्याज नोंदवले.' : 'FD closed & settled.');
  };

  const handleDeleteTransaction = (txnId: string) => {
    if (isMemberMode) return;
    setState(prev => deleteBachatGatTransaction(prev, txnId));
    showNotice(isMr ? 'व्यवहार नोंद रद्द केली.' : 'Transaction deleted.');
  };

  const handleExportCsv = (onlyMemberId?: string) => {
    const headers = [
      'SrNo',
      'Date',
      'MemberNo',
      'AccountNo',
      'MemberName',
      'Type',
      'Amount_INR',
      'Principal_INR',
      'Interest_INR',
      'PaymentMode',
      'Notes'
    ];
    const rowsToExport = onlyMemberId
      ? state.transactions.filter(t => t.memberId === onlyMemberId)
      : filteredTransactions;

    const lines = [headers.join(',')];
    rowsToExport.forEach((t, idx) => {
      const m = state.members.find(mem => mem.id === t.memberId);
      const mName = getMemberDisplayName(t.memberId, state.members, lang).replace(/"/g, '""');
      const notes = (t.notes || '').replace(/"/g, '""');
      lines.push(
        [
          idx + 1,
          t.date,
          m ? m.memberNo : 'GROUP',
          m ? m.accountNumber : 'GROUP',
          `"${mName}"`,
          t.type,
          t.amount,
          t.principalPart ?? '',
          t.interestPart ?? '',
          t.paymentMode,
          `"${notes}"`
        ].join(',')
      );
    });

    const csv = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = onlyMemberId
      ? `BachatGat_${onlyMemberId}_${getTodayIsoDate()}.csv`
      : `BachatGat_Consolidated_${selectedMonth}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getTxnTypeLabel = (type: BachatGatTxnType): string => {
    if (isMr) {
      switch (type) {
        case 'share_deposit':
          return 'शेअर्स जमा';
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

  const handlePrintBachatGat = async () => {
    const opened = tryNativePrintDialog();
    if (opened || !bachatGatPrintRef.current) return;
    setIsPrintingView(true);
    try {
      await exportElementToA4Pdf(
        bachatGatPrintRef.current,
        `BachatGat_${subTab}_${selectedMonth}.pdf`,
        { multiPage: true }
      );
      showNotice(
        isMr
          ? '✓ प्रिव्ह्यू विंडोमध्ये थेट प्रिंट ब्लॉक असल्याने A4 PDF डाऊनलोड केली आहे — फाईल उघडून प्रिंट करा.'
          : '✓ Native print blocked in preview iframe; A4 PDF downloaded.'
      );
    } catch (err) {
      console.error('Bachat Gat print/PDF error:', err);
    } finally {
      setIsPrintingView(false);
    }
  };

  if (!bgSession) {
    return (
      <BachatGatLoginGate
        groupName={state.config.groupName}
        lang={lang}
        autoLogoutReason={bgLogoutReason}
        onAuthenticated={(role, username) => {
          const created = setBachatGatSession(role, username);
          setBgSession(created);
          setBgLogoutReason(null);
          setSubTab('members');
        }}
      />
    );
  }

  return (
    <div ref={bachatGatPrintRef} className="space-y-5">
      {/* Top Header Bar */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Users className="w-5 h-5 text-[#002a54] shrink-0" />
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                {state.config.groupName}
              </h1>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                  isDirectorMode
                    ? 'bg-[#002a54] text-white border-[#002a54]'
                    : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                }`}
              >
                {isDirectorMode ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {isMr
                        ? `संचालक लॉगिन (${bgSession.username}) · सर्व अपडेट अधिकार`
                        : `Director (${bgSession.username}) · Full Access`}
                    </span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-emerald-700" />
                    <span>
                      {isMr
                        ? `सभासद लॉगिन (${bgSession.username}) · फक्त पाहण्यासाठी`
                        : `Member (${bgSession.username}) · View Only`}
                    </span>
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {isMr
                ? `एकूण सभासद: ${state.members.length} · मासिक शेअर्स: ₹${state.config.monthlyShareAmount.toLocaleString('en-IN')} · कर्ज व्याज: ${state.config.loanMonthlyInterestRatePct}% मासिक · FD व्याज: ${state.config.fdAnnualInterestRatePct}% वार्षिक`
                : `Members: ${state.members.length} · Monthly Share: ₹${state.config.monthlyShareAmount} · Loan: ${state.config.loanMonthlyInterestRatePct}%/mo · FD: ${state.config.fdAnnualInterestRatePct}%/yr`}
            </p>
            {(state.config.bankAccountNumber || state.config.ifscCode || state.config.bankNameBranch) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-[#002a54]">
                {state.config.bankNameBranch && (
                  <span>{state.config.bankNameBranch}</span>
                )}
                {state.config.bankAccountNumber && (
                  <span className="font-mono">
                    Ac No. {state.config.bankAccountNumber}
                  </span>
                )}
                {state.config.ifscCode && (
                  <span className="font-mono">
                    IFSC: {state.config.ifscCode}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
              <span>{isMr ? 'महिना:' : 'Month:'}</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value || getCurrentMonthKey())}
                className="bg-transparent font-mono font-bold text-slate-900 focus:outline-none cursor-pointer"
              />
            </label>

            {!isMemberMode ? (
              <>
                <button
                  type="button"
                  onClick={() => openOpeningModal()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <History className="w-3.5 h-3.5 text-[#002a54]" />
                  <span>{isMr ? 'अगोदरची शिल्लक (शेअर्स / कर्ज / FD)' : 'Opening Balances'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openEntryModal('lump_sum')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isMr ? 'एकदा रक्कम भरा (Auto)' : 'Auto Lump-Sum Pay'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openEntryModal('annual_share_12')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <CalendarRange className="w-3.5 h-3.5" />
                  <span>
                    {isMr
                      ? `१२ महिने शेअर्स (₹${(state.config.monthlyShareAmount * 12).toLocaleString('en-IN')})`
                      : `12-Month Shares (₹${(state.config.monthlyShareAmount * 12).toLocaleString('en-IN')})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openEntryModal('share')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isMr ? 'नवीन व्यवहार नोंदवा' : 'New Entry'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setSubTab('issues')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>
                  {isMr
                    ? `अडचण / कर्ज मागणी (${currentMonthLoanReqCount})`
                    : `Issues / Loan Demand (${currentMonthLoanReqCount})`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsProjectedPdfOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-700" />
              <span>{isMr ? 'पुढील महिना PDF (हप्ता यादी)' : 'Projected Month PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAllMembersPdfOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[#002a54] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Files className="w-3.5 h-3.5 text-[#002a54]" />
              <span>{isMr ? 'सर्व सभासद PDF (एकत्र / स्वतंत्र)' : 'All Members PDF (Merged / Individual)'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleExportCsv()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isMr ? 'CSV' : 'CSV'}</span>
            </button>

            <button
              type="button"
              disabled={isPrintingView}
              onClick={handlePrintBachatGat}
              className="no-print inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>
                {isPrintingView
                  ? isMr
                    ? 'PDF तयार होत आहे...'
                    : 'Printing...'
                  : isMr
                  ? 'प्रिंट'
                  : 'Print'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleLockBachatGat()}
              className="no-print inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title={isMr ? 'लॉगिन भूमिका बदला (संचालक / सभासद)' : 'Lock / Switch Login Role'}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isMr ? 'लॉगिन बदला / लॉक' : 'Switch Role'}</span>
            </button>
          </div>
        </div>

        {noticeText && (
          <div className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{noticeText}</span>
            </div>
            <button
              type="button"
              onClick={() => setNoticeText(null)}
              className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Hairline-Divided Consolidated Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border border-slate-200 rounded-xl bg-slate-50/70">
          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-slate-400" />
              <span>{isMr ? 'एकूण जमा शेअर्स (भांडवल)' : 'Total Shares Collected'}</span>
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
              ₹{summary.totalSharesAllTime.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {formatMonthKeyMr(selectedMonth, lang)}: {summary.selectedMonthPaidCount}/{summary.activeMembersCount} {isMr ? 'जमा' : 'paid'}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <HandCoins className="w-3.5 h-3.5 text-slate-400" />
              <span>{isMr ? 'बाकी कर्ज (१% मासिक)' : 'Outstanding Loan (1%/mo)'}</span>
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-amber-700 mt-0.5">
              ₹{summary.totalLoanOutstanding.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {isMr ? 'मासिक १% व्याज:' : 'Monthly 1%:'} ₹{summary.totalMonthlyLoanInterestExpected.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <IndianRupee className="w-3.5 h-3.5 text-slate-400" />
              <span>{isMr ? 'मिळालेले कर्ज व्याज' : 'Loan Interest Collected'}</span>
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-700 mt-0.5">
              ₹{summary.totalLoanInterestCollected.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {isMr ? 'एकूण कर्ज वाटप:' : 'Total Disbursed:'} ₹{summary.totalLoansDisbursed.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <PiggyBank className="w-3.5 h-3.5 text-slate-400" />
              <span>{isMr ? 'सक्रिय FD (१०% वार्षिक)' : 'Active FD (10% p.a.)'}</span>
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-[#002a54] mt-0.5">
              ₹{summary.totalActiveFdPrincipal.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {isMr ? 'वार्षिक १०%:' : 'Annual 10%:'} ₹{summary.totalAnnualFdInterestExpected.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500">
              {isMr ? 'गटाकडे शिल्लक निधी' : 'Net Group Cash Balance'}
            </div>
            <div
              className={`text-lg font-extrabold font-mono tabular-nums mt-0.5 ${
                summary.netCashBalanceInHand < 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              ₹{summary.netCashBalanceInHand.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {isMr ? `${formatMonthKeyMr(selectedMonth, 'mr')} संकलन:` : 'Month:'} ₹{summary.selectedMonthCollectedAmount.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Secondary Hairline Bar: Annual Dividend, Bank Interest & Other Expenses */}
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border border-slate-200 rounded-xl bg-white">
          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-slate-500">
                {isMr ? 'वार्षिक डिविडंट / लाभांश वाटप (-)' : 'Annual Dividend Paid (-)'}
              </div>
              <div className="text-[10px] text-slate-400">
                {isMr ? 'वर्षातून एकदा सभासद वाटप' : 'Yearly member payout'}
              </div>
            </div>
            <div className="text-sm font-extrabold font-mono tabular-nums text-amber-700">
              ₹{summary.totalDividendPaid.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-slate-500">
                {isMr ? 'बँक व्याज जमा (+)' : 'Bank Interest Earned (+)'}
              </div>
              <div className="text-[10px] text-slate-400">
                {isMr ? 'बचत गट बँक खात्यात जमा' : 'Credited to group bank'}
              </div>
            </div>
            <div className="text-sm font-extrabold font-mono tabular-nums text-emerald-700">
              +₹{summary.totalBankInterestEarned.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="px-4 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-slate-500">
                {isMr ? 'इतर गट खर्च (-)' : 'Other Expenses (-)'}
              </div>
              <div className="text-[10px] text-slate-400">
                {isMr ? 'मीटिंग, स्टेशनरी, बँक चार्जेस इ.' : 'Meetings, stationery, charges'}
              </div>
            </div>
            <div className="text-sm font-extrabold font-mono tabular-nums text-rose-700">
              -₹{summary.totalOtherExpenses.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Workspace Sub-Navigation Tabs + Quick Shortcut Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
            {(
              [
                {
                  id: 'members',
                  mr: `प्रत्येकी सभासद (${state.members.length})`,
                  en: `Per Member (${state.members.length})`
                },
                {
                  id: 'consolidated',
                  mr: `एकत्रित व्यवहार (${state.transactions.length})`,
                  en: `Consolidated Txns (${state.transactions.length})`
                },
                {
                  id: 'loans',
                  mr: `कर्ज खातेवही · १% (${state.loans.filter(l => l.status === 'active').length})`,
                  en: `Loans · 1% (${state.loans.filter(l => l.status === 'active').length})`
                },
                {
                  id: 'fds',
                  mr: `FD खातेवही · १०% (${state.fds.filter(f => f.status === 'active').length})`,
                  en: `FDs · 10% (${state.fds.filter(f => f.status === 'active').length})`
                },
                {
                  id: 'passbook',
                  mr: 'डिजिटल पासबुक',
                  en: 'Digital Passbook'
                },
                {
                  id: 'issues',
                  mr: isDirectorMode
                    ? `अडचणी व कर्ज मागणी (${pendingIssuesCount} · कर्ज ${currentMonthLoanReqCount})`
                    : `अडचण / कर्ज मागणी (${currentMonthLoanReqCount})`,
                  en: isDirectorMode
                    ? `Issues & Loan Demand (${pendingIssuesCount} / ${currentMonthLoanReqCount})`
                    : `Issue / Loan Demand (${currentMonthLoanReqCount})`
                }
              ] as const
            ).map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  subTab === t.id
                    ? 'bg-[#002a54] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isMr ? t.mr : t.en}
              </button>
            ))}
          </div>

          {!isMemberMode && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => openEntryModal('loan_issue')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMr ? '+ कर्ज वाटप (१%)' : '+ Issue Loan'}
              </button>
              <button
                type="button"
                onClick={() => openEntryModal('loan_repay')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMr ? '+ हप्ता / व्याज जमा' : '+ Loan Repayment'}
              </button>
              <button
                type="button"
                onClick={() => openEntryModal('fd_create')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMr ? '+ नवीन FD (१०%)' : '+ New FD'}
              </button>
              <button
                type="button"
                onClick={() => openEntryModal('dividend')}
                className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMr ? '+ वार्षिक डिविडंट' : '+ Dividend'}
              </button>
              <button
                type="button"
                onClick={() => openEntryModal('bank_interest')}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMr ? '+ बँक व्याज जमा' : '+ Bank Interest'}
              </button>
              <button
                type="button"
                onClick={() => openEntryModal('other_expense')}
                className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMr ? '+ इतर खर्च' : '+ Other Expense'}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ==================== TAB 1: PER-MEMBER 50 MEMBERS TABLE ==================== */}
      {subTab === 'members' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          {/* Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={e => setMemberSearch(e.target.value)}
                  placeholder={isMr ? 'सभासद क्र., नाव किंवा मोबाईल शोधा...' : 'Search member no, name, mobile...'}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#002a54]"
                />
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                {(
                  [
                    { id: 'all', mr: 'सर्व ५०', en: 'All 50' },
                    { id: 'unpaid_month', mr: `बाकी (${unpaidMembersInSelectedMonth.length})`, en: 'Unpaid' },
                    { id: 'paid_month', mr: `जमा (${summary.selectedMonthPaidCount})`, en: 'Paid' },
                    { id: 'has_loan', mr: 'कर्ज असलेले', en: 'With Loan' },
                    { id: 'has_fd', mr: 'FD असलेले', en: 'With FD' }
                  ] as const
                ).map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMemberFilter(f.id)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                      memberFilter === f.id
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isMr ? f.mr : f.en}
                  </button>
                ))}
              </div>
            </div>

            {!isMemberMode && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openOpeningModal(undefined, 'bulk_shares')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[#002a54]" />
                  <span>{isMr ? 'अगोदरचे शेअर्स एकत्र भरा (५०)' : 'Bulk Opening Shares'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBulkNamesText(state.members.map(m => m.name).join('\n'));
                    setIsBulkRenameOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isMr ? '५० नावे एकत्र टाका' : 'Bulk Edit Names'}</span>
                </button>

                {unpaidMembersInSelectedMonth.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCollectAllRemainingShares}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isMr
                        ? `${formatMonthKeyMr(selectedMonth, 'mr')} चे सर्व उर्वरित ₹२,००० जमा करा (${unpaidMembersInSelectedMonth.length})`
                        : `Collect ₹2,000 for All Remaining (${unpaidMembersInSelectedMonth.length})`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 50-Member Data Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="px-3 py-2.5 w-12 text-center">#</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">{isMr ? 'खाते क्र.' : 'Account No.'}</th>
                  <th className="px-3 py-2.5">{isMr ? 'सभासदाचे नाव' : 'Member Name'}</th>
                  <th className="px-3 py-2.5 text-center">
                    {isMr
                      ? `${formatMonthKeyMr(selectedMonth, 'mr')} (₹२,०००)`
                      : `${formatMonthKeyMr(selectedMonth, 'en')} (₹2,000)`}
                  </th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'एकूण जमा शेअर्स' : 'Total Shares'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'बाकी कर्ज' : 'Active Loan'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'मासिक १% व्याज' : '1% Mo. Interest'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'सक्रिय FD (१०%)' : 'Active FD (10%)'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'कृती / पासबुक' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMemberSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-500">
                      {isMr ? 'शोधानुसार सभासद सापडले नाहीत.' : 'No matching members found.'}
                    </td>
                  </tr>
                ) : (
                  filteredMemberSummaries.map(ms => {
                    const isEditing = !isMemberMode && editingMemberId === ms.member.id;
                    return (
                      <tr key={ms.member.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-2.5 text-center font-mono tabular-nums font-bold text-slate-500">
                          {ms.member.memberNo}
                        </td>

                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editingAccountNumber}
                              onChange={e => setEditingAccountNumber(e.target.value)}
                              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white text-[#002a54] font-mono font-bold w-24 focus:outline-none focus:border-[#002a54]"
                              placeholder={isMr ? 'खाते क्र.' : 'Acct No.'}
                            />
                          ) : (
                            <span className="font-mono tabular-nums font-bold text-[#002a54] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {ms.member.accountNumber}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2.5">
                          {isEditing ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={editingName}
                                onChange={e => setEditingName(e.target.value)}
                                className="px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-900 w-36 focus:outline-none focus:border-[#002a54]"
                                placeholder={isMr ? 'नाव' : 'Name'}
                              />
                              <input
                                type="text"
                                value={editingMobile}
                                onChange={e => setEditingMobile(e.target.value)}
                                className="px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-900 font-mono w-28 focus:outline-none focus:border-[#002a54]"
                                placeholder={isMr ? 'मोबाईल' : 'Mobile'}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveInlineMember(ms.member)}
                                className="p-1 rounded bg-emerald-700 text-white hover:bg-emerald-600 cursor-pointer"
                                title={isMr ? 'सेव्ह करा' : 'Save'}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 group">
                              <div>
                                <div className="font-bold text-slate-900">{ms.member.name}</div>
                                {ms.member.mobile && (
                                  <div className="text-[11px] font-mono text-slate-500">
                                    {ms.member.mobile}
                                  </div>
                                )}
                              </div>
                              {!isMemberMode && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMemberId(ms.member.id);
                                    setEditingAccountNumber(ms.member.accountNumber);
                                    setEditingName(ms.member.name);
                                    setEditingMobile(ms.member.mobile || '');
                                  }}
                                  className="p-1 text-slate-400 hover:text-[#002a54] opacity-70 group-hover:opacity-100 cursor-pointer"
                                  title={isMr ? 'नाव व खाते क्र. बदला' : 'Edit name & account no.'}
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          {ms.paidSelectedMonth ? (
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <span className="inline-flex items-center gap-1 font-bold text-emerald-700 font-mono tabular-nums">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>₹{ms.selectedMonthShareAmount.toLocaleString('en-IN')}</span>
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                  ms.selectedMonthEntrySource === 'member_verified'
                                    ? 'bg-sky-50 text-sky-800 border-sky-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {ms.selectedMonthEntrySource === 'member_verified'
                                  ? isMr
                                    ? 'सभासद नोंद · प्रमाणित'
                                    : 'Member · Verified'
                                  : isMr
                                  ? 'संचालक यांनी भरली'
                                  : 'Entered by Director'}
                              </span>
                            </div>
                          ) : isMemberMode ? (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-700 text-[11px]">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{isMr ? 'बाकी' : 'Pending'}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleCollectSingleMonthShare(ms.member.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-[#002a54] hover:text-white hover:border-[#002a54] text-slate-800 font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{isMr ? '₹२,००० जमा करा' : 'Collect ₹2,000'}</span>
                            </button>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                          ₹{ms.totalSharesDeposited.toLocaleString('en-IN')}
                          {ms.shareMonthsCount > 0 && (
                            <span className="block text-[10px] font-normal text-slate-500">
                              {ms.shareMonthsCount} {isMr ? 'महिने' : 'mo'}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold">
                          {ms.activeLoanPrincipal > 0 ? (
                            <span className="text-amber-700">
                              ₹{ms.activeLoanPrincipal.toLocaleString('en-IN')}
                            </span>
                          ) : (
                            <span className="text-slate-400">₹0</span>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {ms.monthlyLoanInterestDue > 0 ? (
                            <span className="font-bold text-rose-700">
                              ₹{ms.monthlyLoanInterestDue.toLocaleString('en-IN')}
                            </span>
                          ) : (
                            <span className="text-slate-400">₹0</span>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {ms.activeFdPrincipal > 0 ? (
                            <div>
                              <span className="font-bold text-[#002a54]">
                                ₹{ms.activeFdPrincipal.toLocaleString('en-IN')}
                              </span>
                              <span className="block text-[10px] text-emerald-700">
                                +{ms.annualFdInterestExpected.toLocaleString('en-IN')}/{isMr ? 'वर्ष' : 'yr'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">₹0</span>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {!isMemberMode && (
                              <button
                                type="button"
                                onClick={() => openEntryModal('lump_sum', ms.member.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-700 hover:text-white hover:border-emerald-700 text-emerald-800 font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                title={isMr ? 'एकदा रक्कम भरून ऑटो विभागणी करा' : 'Auto Lump-Sum Pay'}
                              >
                                <Zap className="w-3 h-3" />
                                <span>{isMr ? 'एकदा भरा' : 'Auto ₹'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openPassbookForMember(ms.member.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#002a54] hover:text-white text-slate-800 font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              <BookOpen className="w-3 h-3" />
                              <span>{isMr ? 'पासबुक' : 'Passbook'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-slate-900">
                  <td className="px-3 py-2.5 text-center font-mono">{filteredMemberSummaries.length}</td>
                  <td className="px-3 py-2.5" />
                  <td className="px-3 py-2.5">{isMr ? 'एकूण एकत्रित बेरीज' : 'Total'}</td>
                  <td className="px-3 py-2.5 text-center font-mono tabular-nums text-emerald-700">
                    ₹
                    {filteredMemberSummaries
                      .reduce((s, r) => s + r.selectedMonthShareAmount, 0)
                      .toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    ₹
                    {filteredMemberSummaries
                      .reduce((s, r) => s + r.totalSharesDeposited, 0)
                      .toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700">
                    ₹
                    {filteredMemberSummaries
                      .reduce((s, r) => s + r.activeLoanPrincipal, 0)
                      .toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-rose-700">
                    ₹
                    {filteredMemberSummaries
                      .reduce((s, r) => s + r.monthlyLoanInterestDue, 0)
                      .toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#002a54]">
                    ₹
                    {filteredMemberSummaries
                      .reduce((s, r) => s + r.activeFdPrincipal, 0)
                      .toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 2: CONSOLIDATED ALL TRANSACTIONS ==================== */}
      {subTab === 'consolidated' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={txnSearch}
                  onChange={e => setTxnSearch(e.target.value)}
                  placeholder={isMr ? 'सभासद नाव, रक्कम किंवा दिनांक शोधा...' : 'Search member, amount, date...'}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#002a54]"
                />
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                {(
                  [
                    { id: 'all', mr: 'सर्व', en: 'All' },
                    { id: 'share_deposit', mr: 'शेअर्स', en: 'Shares' },
                    { id: 'loan_disbursed', mr: 'कर्ज वाटप', en: 'Loan Out' },
                    { id: 'loan_repayment', mr: 'परतफेड / १% व्याज', en: 'Repayment' },
                    { id: 'fd_deposit', mr: 'FD ठेव', en: 'FD In' },
                    { id: 'fd_withdrawal', mr: 'FD बंद', en: 'FD Closed' },
                    { id: 'dividend_payout', mr: 'डिविडंट', en: 'Dividend' },
                    { id: 'bank_interest', mr: 'बँक व्याज', en: 'Bank Int.' },
                    { id: 'other_expense', mr: 'इतर खर्च', en: 'Expenses' }
                  ] as const
                ).map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTxnTypeFilter(t.id)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                      txnTypeFilter === t.id
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isMr ? t.mr : t.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setTxnMonthScope('all')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  txnMonthScope === 'all' ? 'bg-white text-slate-900' : 'text-slate-600'
                }`}
              >
                {isMr ? 'सर्व महिने' : 'All Months'}
              </button>
              <button
                type="button"
                onClick={() => setTxnMonthScope('selected')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  txnMonthScope === 'selected' ? 'bg-white text-slate-900' : 'text-slate-600'
                }`}
              >
                {formatMonthKeyMr(selectedMonth, lang)}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="px-3 py-2.5">{isMr ? 'दिनांक' : 'Date'}</th>
                  <th className="px-3 py-2.5">{isMr ? 'सभासद' : 'Member'}</th>
                  <th className="px-3 py-2.5">{isMr ? 'व्यवहाराचा प्रकार' : 'Type'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'रक्कम (₹)' : 'Amount'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'व्याज (₹)' : 'Interest'}</th>
                  <th className="px-3 py-2.5">{isMr ? 'माध्यम व नोंद' : 'Mode & Notes'}</th>
                  {!isMemberMode && (
                    <th className="px-3 py-2.5 text-right">{isMr ? 'कृती' : 'Action'}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={isMemberMode ? 6 : 7} className="py-12 text-center text-slate-500 space-y-2">
                      <div>
                        {isMr
                          ? 'अद्याप कोणताही व्यवहार नोंदवलेला नाही. वरच्या बटणाने शेअर्स, कर्ज किंवा FD नोंदवा.'
                          : 'No transactions recorded yet.'}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map(txn => {
                    const isOutflow =
                      txn.type === 'loan_disbursed' ||
                      txn.type === 'fd_withdrawal' ||
                      txn.type === 'dividend_payout' ||
                      txn.type === 'other_expense';
                    const isGroupLedgerEntry =
                      txn.memberId === GROUP_FD_HOLDER_ID ||
                      txn.memberId === GROUP_ACCOUNT_HOLDER_ID;
                    return (
                      <tr key={txn.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-700">
                          {txn.date}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-900">
                          {!isGroupLedgerEntry ? (
                            <button
                              type="button"
                              onClick={() => openPassbookForMember(txn.memberId)}
                              className="hover:text-[#002a54] hover:underline cursor-pointer text-left"
                            >
                              {getMemberDisplayName(txn.memberId, state.members, lang)}
                            </button>
                          ) : (
                            <span>{getMemberDisplayName(txn.memberId, state.members, lang)}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-700">
                          {getTxnTypeLabel(txn.type)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono tabular-nums font-extrabold ${
                            txn.type === 'other_expense'
                              ? 'text-rose-700'
                              : isOutflow
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {isOutflow ? '-' : '+'}₹{txn.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                          {txn.interestPart ? `₹${txn.interestPart.toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-700">
                              {txn.paymentMode === 'cash'
                                ? isMr ? 'रोख' : 'Cash'
                                : isMr ? 'बँक' : 'Bank'}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                txn.entrySource === 'member_verified'
                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {txn.entrySource === 'member_verified'
                                ? isMr
                                  ? 'सभासद नोंद (संचालक प्रमाणित)'
                                  : 'Member (Director Verified)'
                                : isMr
                                ? 'संचालक यांनी भरली'
                                : 'Entered by Director'}
                            </span>
                          </div>
                          {txn.chequeNumber && !txn.notes?.includes(txn.chequeNumber) && (
                            <span className="text-[#002a54] font-mono font-bold block mt-0.5">
                              {isMr ? 'चेक क्र.:' : 'Cheque:'} {txn.chequeNumber}
                            </span>
                          )}
                          {txn.notes && (
                            <div className="text-[11px] text-slate-500 mt-0.5">{txn.notes}</div>
                          )}
                        </td>
                        {!isMemberMode && (
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteTransaction(txn.id)}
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
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 3: LOANS LEDGER (1% MONTHLY INTEREST) ==================== */}
      {subTab === 'loans' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {isMr ? 'कर्ज खातेवही — १% मासिक व्याज दर' : 'Loan Ledger — 1% Monthly Interest'}
              </h2>
              <p className="text-xs text-slate-500">
                {isMr
                  ? 'प्रत्येक सक्रिय कर्जावर शिल्लक मुद्दलाच्या १% प्रमाणे मासिक व्याज आकारणी आपोआप मोजली जाते.'
                  : 'Monthly interest is automatically calculated at 1% of remaining principal.'}
              </p>
            </div>
            {!isMemberMode && (
              <button
                type="button"
                onClick={() => openEntryModal('loan_issue')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isMr ? 'नवीन कर्ज वाटप' : 'Issue New Loan'}</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="px-3 py-2.5">{isMr ? 'दिनांक' : 'Start Date'}</th>
                  <th className="px-3 py-2.5">{isMr ? 'कर्जदार सभासद' : 'Member'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'मूळ कर्ज' : 'Principal'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'बाकी मुद्दल' : 'Outstanding'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'व्याज दर' : 'Rate'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'मासिक व्याज (१%)' : 'Monthly Interest'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'जमा व्याज' : 'Interest Paid'}</th>
                  <th className="px-3 py-2.5 text-center">{isMr ? 'स्थिती' : 'Status'}</th>
                  {!isMemberMode && (
                    <th className="px-3 py-2.5 text-right">{isMr ? 'कृती' : 'Action'}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.loans.length === 0 ? (
                  <tr>
                    <td colSpan={isMemberMode ? 8 : 9} className="py-12 text-center text-slate-500">
                      {isMr
                        ? 'अद्याप कोणतेही कर्ज वाटप नोंदवलेले नाही.'
                        : 'No loans issued yet.'}
                    </td>
                  </tr>
                ) : (
                  state.loans.map(loan => {
                    const monthlyInt = calcMonthlyLoanInterest(
                      loan.outstandingPrincipal,
                      loan.monthlyRatePct
                    );
                    return (
                      <tr key={loan.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {loan.startDate}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-900">
                          <button
                            type="button"
                            onClick={() => openPassbookForMember(loan.memberId)}
                            className="hover:text-[#002a54] hover:underline cursor-pointer text-left"
                          >
                            {getMemberDisplayName(loan.memberId, state.members, lang)}
                          </button>
                          {loan.chequeNumber && (
                            <div className="text-[11px] font-mono font-bold text-[#002a54]">
                              {isMr ? 'बँक चेक क्र.:' : 'Bank Cheque #'} {loan.chequeNumber}
                            </div>
                          )}
                          {loan.witnessSummary && (
                            <div className="text-[11px] font-semibold text-amber-800">
                              {loan.witnessSummary}
                            </div>
                          )}
                          {loan.notes && (
                            <div className="text-[11px] font-normal text-slate-500">{loan.notes}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                          ₹{loan.principal.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-extrabold text-amber-700">
                          ₹{loan.outstandingPrincipal.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                          {loan.monthlyRatePct}% / {isMr ? 'महिना' : 'mo'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-rose-700">
                          ₹{monthlyInt.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-bold">
                          ₹{loan.interestPaidTotal.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {loan.status === 'active' ? (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>{isMr ? 'सक्रिय' : 'Active'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{isMr ? 'फेडलेले' : 'Closed'}</span>
                            </span>
                          )}
                        </td>
                        {!isMemberMode && (
                          <td className="px-3 py-2.5 text-right">
                            {loan.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => openEntryModal('loan_repay', loan.memberId, loan)}
                                className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {isMr ? 'हप्ता / व्याज जमा' : 'Collect EMI'}
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 4: FD LEDGER (10% ANNUAL INTEREST) ==================== */}
      {subTab === 'fds' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {isMr
                  ? 'मुदत ठेव (FD) खातेवही — वार्षिक १०% व्याज दर'
                  : 'Fixed Deposit (FD) Ledger — 10% Annual Interest'}
              </h2>
              <p className="text-xs text-slate-500">
                {isMr
                  ? 'सभासद FD किंवा बचत गट एकत्रित FD दोन्ही ठेवता येतात; वार्षिक १०% दराने संचित व परिपक्वता रक्कम मोजली जाते.'
                  : 'Supports both individual member FDs and collective group FDs at 10% p.a.'}
              </p>
            </div>
            {!isMemberMode && (
              <button
                type="button"
                onClick={() => openEntryModal('fd_create', GROUP_FD_HOLDER_ID)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isMr ? 'नवीन FD नोंदवा (१०%)' : 'Create New FD'}</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="px-3 py-2.5">{isMr ? 'तारीख' : 'Start Date'}</th>
                  <th className="px-3 py-2.5">{isMr ? 'FD धारक (सभासद / गट)' : 'FD Holder'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'FD रक्कम' : 'Principal'}</th>
                  <th className="px-3 py-2.5 text-center">{isMr ? 'मुदत व दर' : 'Tenure & Rate'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'वार्षिक व्याज (१०%)' : 'Annual Int.'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'आत्तापर्यंतचे व्याज' : 'Accrued'}</th>
                  <th className="px-3 py-2.5 text-right">{isMr ? 'परिपक्वता रक्कम' : 'Maturity Value'}</th>
                  <th className="px-3 py-2.5 text-center">{isMr ? 'स्थिती' : 'Status'}</th>
                  {!isMemberMode && (
                    <th className="px-3 py-2.5 text-right">{isMr ? 'कृती' : 'Action'}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.fds.length === 0 ? (
                  <tr>
                    <td colSpan={isMemberMode ? 8 : 9} className="py-12 text-center text-slate-500">
                      {isMr ? 'अद्याप कोणतीही FD नोंदवलेली नाही.' : 'No FDs recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  state.fds.map(fd => {
                    const calc = calcFdInterestDetails(
                      fd.principal,
                      fd.annualRatePct,
                      fd.startDate,
                      fd.tenureMonths
                    );
                    return (
                      <tr key={fd.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {fd.startDate}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-900">
                          {getMemberDisplayName(fd.memberId, state.members, lang)}
                          {fd.notes && (
                            <div className="text-[11px] font-normal text-slate-500">{fd.notes}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-extrabold text-[#002a54]">
                          ₹{fd.principal.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {fd.tenureMonths} {isMr ? 'महिने' : 'mo'} · {fd.annualRatePct}%
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700">
                          ₹{calc.annualInterest.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                          ₹
                          {(fd.status === 'closed'
                            ? fd.settledInterest || 0
                            : calc.accruedInterest
                          ).toLocaleString('en-IN')}
                          {fd.status === 'active' && (
                            <span className="block text-[10px] text-slate-400">
                              {calc.daysElapsed} {isMr ? 'दिवस' : 'days'}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-extrabold text-slate-900">
                          ₹
                          {(fd.status === 'closed'
                            ? fd.principal + (fd.settledInterest || 0)
                            : calc.maturityValue
                          ).toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {fd.status === 'active' ? (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{isMr ? 'सक्रिय' : 'Active'}</span>
                            </span>
                          ) : (
                            <span className="font-bold text-slate-500">
                              {isMr ? 'बंद' : 'Closed'}
                            </span>
                          )}
                        </td>
                        {!isMemberMode && (
                          <td className="px-3 py-2.5 text-right">
                            {fd.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => handleOpenCloseFd(fd)}
                                className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {isMr ? 'FD बंद करा' : 'Close FD'}
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 5: DIGITAL PASSBOOK VIEW ==================== */}
      {subTab === 'passbook' && (
        <BachatGatDigitalPassbook
          state={state}
          selectedMonth={selectedMonth}
          activeMemberId={activePassbookMemberId}
          onSelectMember={setActivePassbookMemberId}
          onBackToMembers={() => setSubTab('members')}
          onOpenEntryModal={(action, memberId, presetLoan) =>
            openEntryModal(action, memberId, presetLoan)
          }
          onOpenOpeningModal={memberId => openOpeningModal(memberId, 'single')}
          onOpenCloseFd={handleOpenCloseFd}
          onDeleteTransaction={handleDeleteTransaction}
          onExportMemberCsv={memberId => handleExportCsv(memberId)}
          onOpenAllMembersPdf={() => setIsAllMembersPdfOpen(true)}
          readOnly={isMemberMode}
          lang={lang}
        />
      )}

      {/* ==================== TAB 6: MEMBER ISSUES, LOAN REQUESTS & DIRECTOR SETTINGS ==================== */}
      {subTab === 'issues' && (
        <BachatGatIssuesPanel
          role={bgSession.role}
          members={state.members}
          issues={isDirectorMode ? issues : []}
          loanRequests={loanRequests}
          loans={state.loans}
          transactions={state.transactions}
          selectedMonth={selectedMonth}
          defaultMonthlyShareAmount={state.config.monthlyShareAmount}
          onSubmitIssue={handleSubmitMemberIssue}
          onUpdateIssueStatus={isDirectorMode ? handleUpdateMemberIssue : undefined}
          onApproveInstallmentClaim={isDirectorMode ? handleApproveInstallmentClaim : undefined}
          onRejectInstallmentClaim={isDirectorMode ? handleRejectInstallmentClaim : undefined}
          onDeleteIssue={isDirectorMode ? handleDeleteMemberIssue : undefined}
          onSubmitLoanRequest={handleSubmitLoanRequest}
          onUpdateLoanRequestStatus={isDirectorMode ? handleUpdateLoanRequestStatus : undefined}
          onApproveAndDisburseLoanRequest={
            isDirectorMode ? handleApproveAndDisburseLoanRequest : undefined
          }
          onDeleteLoanRequest={isDirectorMode ? handleDeleteLoanRequest : undefined}
          onCredentialsUpdated={(targetRole, newUsername) => {
            if (targetRole === bgSession.role) {
              const updatedSession = setBachatGatSession(
                targetRole,
                newUsername,
                bgSession.loginAtMs
              );
              setBgSession(updatedSession);
            }
            showNotice(
              isMr
                ? `${targetRole === 'director' ? 'संचालक' : 'सभासद'} लॉगिन तपशील अपडेट झाले.`
                : 'Login credentials updated.'
            );
          }}
          lang={lang}
        />
      )}

      {/* ==================== UNIFIED TRANSACTION ENTRY MODAL ==================== */}
      {!isMemberMode && isEntryModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleEntrySubmit}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] overflow-y-auto p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                {modalAction === 'lump_sum'
                  ? isMr
                    ? 'एकदा रक्कम भरा — ऑटो खाते विभागणी'
                    : 'One-Time Lump-Sum Auto Allocation'
                  : modalAction === 'annual_share_12'
                  ? isMr
                    ? `एकदम १२ महिने शेअर्स भरणा (₹${(state.config.monthlyShareAmount * 12).toLocaleString('en-IN')} एक रक्कम)`
                    : '12 Months Lump-Sum Share Deposit'
                  : modalAction === 'dividend'
                  ? isMr
                    ? 'वार्षिक डिविडंट / लाभांश वाटप नोंद'
                    : 'Annual Dividend Payout'
                  : modalAction === 'bank_interest'
                  ? isMr
                    ? 'बँक व्याज जमा नोंद (गट खाते)'
                    : 'Bank Interest Credited'
                  : modalAction === 'other_expense'
                  ? isMr
                    ? 'इतर गट खर्च नोंद'
                    : 'Other Group Expense'
                  : isMr
                  ? 'बचत गट नवीन व्यवहार नोंद'
                  : 'New Bachat Gat Transaction'}
              </h2>
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Action Switcher */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
              {(
                [
                  { id: 'lump_sum', mr: 'एकदा रक्कम (Auto)', en: 'Auto Lump-Sum' },
                  { id: 'share', mr: 'शेअर्स जमा (१ महिना)', en: 'Share (1 Mo)' },
                  {
                    id: 'annual_share_12',
                    mr: `१२ महिने शेअर्स (₹${(state.config.monthlyShareAmount * 12).toLocaleString('en-IN')})`,
                    en: '12-Mo Shares (₹24k)'
                  },
                  { id: 'loan_issue', mr: 'कर्ज वाटप (१%)', en: 'Loan Out' },
                  { id: 'loan_repay', mr: 'हप्ता / व्याज', en: 'Repayment' },
                  { id: 'fd_create', mr: 'FD ठेव (१०%)', en: 'New FD' },
                  { id: 'dividend', mr: 'वार्षिक डिविडंट', en: 'Dividend' },
                  { id: 'bank_interest', mr: 'बँक व्याज जमा', en: 'Bank Interest' },
                  { id: 'other_expense', mr: 'इतर खर्च', en: 'Other Expense' }
                ] as const
              ).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => openEntryModal(opt.id, opt.id === 'dividend' ? undefined : formMemberId)}
                  className={`px-2 py-1.5 text-[11px] font-bold rounded-lg whitespace-nowrap cursor-pointer ${
                    modalAction === opt.id
                      ? opt.id === 'lump_sum'
                        ? 'bg-emerald-700 text-white'
                        : opt.id === 'annual_share_12'
                        ? 'bg-sky-700 text-white'
                        : opt.id === 'other_expense'
                        ? 'bg-rose-700 text-white'
                        : 'bg-[#002a54] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isMr ? opt.mr : opt.en}
                </button>
              ))}
            </div>

            {/* Dividend Scope Switcher */}
            {modalAction === 'dividend' && (
              <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-amber-950">
                    {isMr ? 'डिविडंट कोणास द्यायचा आहे?' : 'Dividend Recipient Scope'}
                  </span>
                  <div className="inline-flex rounded-lg border border-amber-300 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setDividendScope('all_active')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                        dividendScope === 'all_active'
                          ? 'bg-[#002a54] text-white'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isMr
                        ? `सर्व सक्रिय सभासद (${state.members.filter(m => m.active).length})`
                        : `All Active (${state.members.filter(m => m.active).length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDividendScope('single')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                        dividendScope === 'single'
                          ? 'bg-[#002a54] text-white'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isMr ? 'फक्त १ सभासद' : 'Single Member'}
                    </button>
                  </div>
                </div>

                {dividendScope === 'all_active' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    {(
                      [
                        {
                          id: 'per_member_equal',
                          mr: 'प्रत्येकी समान रक्कम',
                          en: 'Equal Per Member'
                        },
                        {
                          id: 'total_pool_equal',
                          mr: 'एकूण निधी सर्वांत समान',
                          en: 'Total Pool Equal Split'
                        },
                        {
                          id: 'total_pool_by_shares',
                          mr: 'जमा शेअर्स प्रमाणात वाटप',
                          en: 'Proportional to Shares'
                        }
                      ] as const
                    ).map(mode => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setDividendDistMode(mode.id)}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer text-center ${
                          dividendDistMode === mode.id
                            ? 'bg-amber-800 text-white border-amber-800'
                            : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-50'
                        }`}
                      >
                        {isMr ? mode.mr : mode.en}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3 text-xs">
              {modalAction !== 'bank_interest' &&
                modalAction !== 'other_expense' &&
                !(modalAction === 'dividend' && dividendScope === 'all_active') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-bold text-slate-700">
                    {modalAction === 'fd_create'
                      ? isMr ? 'FD धारक (नाव किंवा खाते क्र. शोधा)' : 'FD Holder (Search Name / Account)'
                      : isMr ? 'सभासद नाव किंवा खाते नंबर शोधा व निवडा' : 'Search & Select Member'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsMemberPickerOpen(prev => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#002a54] hover:underline cursor-pointer"
                  >
                    <span>
                      {isMemberPickerOpen
                        ? isMr ? 'यादी बंद करा' : 'Hide List'
                        : isMr ? `सर्व ${state.members.length} सभासद यादी` : `All ${state.members.length} Members`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        isMemberPickerOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* Selected Member Banner + Direct Search Input */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMemberPickerOpen(prev => !prev)}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      {formMemberId === GROUP_FD_HOLDER_ID ? (
                        <div className="font-bold text-[#002a54] truncate">
                          {isMr ? '★ बचत गट एकत्रित FD (बँक ठेव)' : '★ Group Collective FD'}
                        </div>
                      ) : (
                        (() => {
                          const sel = state.members.find(m => m.id === formMemberId);
                          if (!sel) return null;
                          return (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono font-extrabold text-[#002a54] bg-white px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                                {sel.accountNumber}
                              </span>
                              <span className="font-bold text-slate-900 truncate">
                                {sel.memberNo}. {sel.name}
                              </span>
                            </div>
                          );
                        })()
                      )}
                    </div>
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  </button>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={modalMemberSearch}
                      onFocus={() => setIsMemberPickerOpen(true)}
                      onChange={e => {
                        setModalMemberSearch(e.target.value);
                        setIsMemberPickerOpen(true);
                      }}
                      placeholder={
                        isMr
                          ? 'सभासद नाव, खाते क्र. (BG-1001) शोधा...'
                          : 'Search name, account no...'
                      }
                      className="w-full pl-8 pr-7 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                    />
                    {modalMemberSearch && (
                      <button
                        type="button"
                        onClick={() => setModalMemberSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        title={isMr ? 'शोध पुसा' : 'Clear search'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Searchable Member Dropdown Menu */}
                {(isMemberPickerOpen || modalMemberSearch.trim().length > 0) && (
                  <div className="border border-slate-200 rounded-xl bg-white max-h-52 overflow-y-auto divide-y divide-slate-100 shadow-sm">
                    {modalAction === 'fd_create' && (
                      <button
                        type="button"
                        onClick={() => handleSelectModalMember(GROUP_FD_HOLDER_ID)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-slate-50 cursor-pointer ${
                          formMemberId === GROUP_FD_HOLDER_ID ? 'bg-slate-100 font-extrabold' : ''
                        }`}
                      >
                        <span className="font-bold text-[#002a54]">
                          {isMr ? '★ बचत गट एकत्रित FD (बँक ठेव)' : '★ Group Collective FD'}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">GROUP</span>
                      </button>
                    )}

                    {filteredModalMembers.length === 0 ? (
                      <div className="px-3 py-4 text-center text-slate-500">
                        {isMr
                          ? `"${modalMemberSearch}" नावाचा किंवा खाते क्र. असलेला सभासद सापडला नाही.`
                          : 'No matching member found.'}
                      </div>
                    ) : (
                      filteredModalMembers.map(ms => {
                        const isSelected = formMemberId === ms.member.id;
                        return (
                          <button
                            key={ms.member.id}
                            type="button"
                            onClick={() => handleSelectModalMember(ms.member.id)}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer transition-colors ${
                              isSelected ? 'bg-emerald-50/70' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-[11px] font-bold text-[#002a54] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                                {ms.member.accountNumber}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate">
                                  {ms.member.memberNo}. {ms.member.name}
                                </div>
                                {ms.member.mobile && (
                                  <div className="text-[10px] font-mono text-slate-500">
                                    {ms.member.mobile}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="text-right font-mono tabular-nums text-[11px] shrink-0">
                              {ms.activeLoanPrincipal > 0 ? (
                                <span className="font-bold text-amber-700 block">
                                  {isMr ? 'कर्ज:' : 'Loan:'} ₹{ms.activeLoanPrincipal.toLocaleString('en-IN')}
                                </span>
                              ) : (
                                <span className="text-slate-400 block">{isMr ? 'कर्ज ₹0' : 'Loan ₹0'}</span>
                              )}
                              <span
                                className={
                                  ms.paidSelectedMonth
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-slate-500'
                                }
                              >
                                {ms.paidSelectedMonth
                                  ? isMr ? 'शेअर जमा ✓' : 'Share Paid'
                                  : isMr ? 'शेअर बाकी' : 'Share Due'}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}

                {/* Member live liability status strip for lump-sum mode */}
                {modalAction === 'lump_sum' && lumpSumMemberSummary && (
                  <div className="mt-2 grid grid-cols-3 divide-x divide-slate-200 border border-slate-200 rounded-lg bg-slate-50 text-[11px]">
                    <div className="px-2.5 py-1.5">
                      <span className="text-slate-500 block">{isMr ? 'चालू महिना शेअर बाकी' : 'Share Due'}</span>
                      <span className="font-mono font-bold text-slate-900">
                        ₹{lumpSumPreview.shareDueThisMonth.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5">
                      <span className="text-slate-500 block">{isMr ? 'सक्रिय कर्ज मुद्दल' : 'Loan Principal'}</span>
                      <span className="font-mono font-bold text-amber-700">
                        ₹{lumpSumMemberSummary.activeLoanPrincipal.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="px-2.5 py-1.5">
                      <span className="text-slate-500 block">{isMr ? 'कर्ज १% व्याज' : '1% Interest Due'}</span>
                      <span className="font-mono font-bold text-rose-700">
                        ₹{lumpSumMemberSummary.monthlyLoanInterestDue.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                )}
              </div>
                )}

              {modalAction === 'lump_sum' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'दिनांक' : 'Date'}
                      </label>
                      <input
                        type="date"
                        value={formDate}
                        onChange={e => setFormDate(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'शेअर महिना' : 'Share Month'}
                      </label>
                      <input
                        type="month"
                        value={formMonthKey}
                        onChange={e => setFormMonthKey(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'माध्यम' : 'Mode'}
                      </label>
                      <select
                        value={formPaymentMode}
                        onChange={e => setFormPaymentMode(e.target.value as 'cash' | 'bank')}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      >
                        <option value="cash">{isMr ? 'रोख (Cash)' : 'Cash'}</option>
                        <option value="bank">{isMr ? 'बँक / ऑनलाइन' : 'Bank / Online'}</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-slate-700">
                        {isMr ? 'एकदा भरलेली एकूण रक्कम (₹)' : 'Total Lump-Sum Amount Paid (₹)'}
                      </label>
                      <span className="text-[11px] text-slate-500">
                        {isMr ? 'क्रम: शेअर → १% व्याज → कर्ज मुद्दल' : 'Order: Share → 1% Int → Loan Principal'}
                      </span>
                    </div>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={formAmount}
                      onChange={e => setFormAmount(e.target.value)}
                      required
                      placeholder="20000"
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 font-mono text-base font-extrabold text-slate-900 focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  {/* Live Priority Breakdown Preview */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/70">
                    <div className="px-3.5 py-2 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between">
                      <span className="font-extrabold text-slate-800">
                        {isMr ? 'ऑटो रक्कम विभागणी तपशील (Live)' : 'Automatic Allocation Breakdown'}
                      </span>
                      <span className="font-mono font-bold text-slate-700">
                        ₹{lumpSumPreview.totalInput.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-200 text-xs">
                      {/* Step 1: Share */}
                      <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-white">
                        <div>
                          <div className="font-bold text-slate-800">
                            {isMr
                              ? `१. मासिक शेअर्स (${formatMonthKeyMr(formMonthKey, 'mr')})`
                              : `1. Monthly Share (${formatMonthKeyMr(formMonthKey, 'en')})`}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {lumpSumPreview.shareDueThisMonth === 0
                              ? isMr
                                ? `या महिन्याचे ₹${lumpSumPreview.alreadyPaidShareThisMonth.toLocaleString('en-IN')} शेअर्स आधीच जमा आहेत`
                                : 'Share already paid for this month'
                              : isMr
                              ? `मासिक लक्ष्य ₹${lumpSumPreview.monthlyShareTarget.toLocaleString('en-IN')} मधून`
                              : `Out of ₹${lumpSumPreview.monthlyShareTarget.toLocaleString('en-IN')} monthly share`}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-extrabold text-[#002a54]">
                          ₹{lumpSumPreview.shareAllocated.toLocaleString('en-IN')}
                        </span>
                      </div>

                      {/* Step 2: 1% Loan Interest */}
                      <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-white">
                        <div>
                          <div className="font-bold text-slate-800">
                            {isMr ? '२. कर्ज १% मासिक व्याज जमा' : '2. 1% Monthly Loan Interest'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {lumpSumPreview.loanAllocations.length === 0
                              ? isMr
                                ? 'या सभासदावर सक्रिय कर्ज नाही'
                                : 'No active loans'
                              : isMr
                              ? `एकूण देय १% व्याज: ₹${lumpSumPreview.loanAllocations
                                  .reduce((s, l) => s + l.interestDue, 0)
                                  .toLocaleString('en-IN')}`
                              : `Total 1% interest due`}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-extrabold text-emerald-700">
                          ₹{lumpSumPreview.totalInterestAllocated.toLocaleString('en-IN')}
                        </span>
                      </div>

                      {/* Step 3: Remaining Loan Principal */}
                      <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-white">
                        <div>
                          <div className="font-bold text-slate-800">
                            {isMr ? '३. शिल्लक रक्कम कर्ज मुद्दलात जमा' : '3. Remaining into Loan Principal'}
                          </div>
                          {lumpSumPreview.loanAllocations.length > 0 && (
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              {isMr ? 'बाकी कर्ज:' : 'Loan Balance:'} ₹
                              {lumpSumPreview.loanAllocations
                                .reduce((s, l) => s + l.outstandingBefore, 0)
                                .toLocaleString('en-IN')}{' '}
                              → ₹
                              {lumpSumPreview.loanAllocations
                                .reduce((s, l) => s + l.outstandingAfter, 0)
                                .toLocaleString('en-IN')}
                            </div>
                          )}
                        </div>
                        <span className="font-mono tabular-nums font-extrabold text-amber-700">
                          ₹{lumpSumPreview.totalPrincipalAllocated.toLocaleString('en-IN')}
                        </span>
                      </div>

                      {/* Step 4: Surplus handling if any */}
                      {lumpSumPreview.surplusAmount > 0 && (
                        <div className="px-3.5 py-2.5 bg-slate-50 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-800">
                              {isMr
                                ? '४. शेअर + कर्ज पूर्ण भरून शिल्लक रक्कम'
                                : '4. Surplus After Share & Loan'}
                            </span>
                            <span className="font-mono tabular-nums font-extrabold text-slate-900">
                              ₹{lumpSumPreview.surplusAmount.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                            {(
                              [
                                {
                                  id: 'return',
                                  mr: 'शिल्लक परत द्या (फक्त देय भरा)',
                                  en: 'Return Surplus'
                                },
                                {
                                  id: 'extra_share',
                                  mr: 'अतिरिक्त शेअर्स मध्ये जमा करा',
                                  en: 'Add as Extra Share'
                                },
                                {
                                  id: 'fd',
                                  mr: '१०% वार्षिक FD करा',
                                  en: 'Create 10% FD'
                                }
                              ] as const
                            ).map(opt => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setFormSurplusAction(opt.id)}
                                className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer text-center ${
                                  formSurplusAction === opt.id
                                    ? 'bg-[#002a54] text-white border-[#002a54]'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {isMr ? opt.mr : opt.en}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="px-3.5 py-2 bg-slate-100/90 border-t border-slate-200 flex items-center justify-between font-extrabold text-slate-900">
                      <span>{isMr ? 'खात्यात जमा होणारी एकूण रक्कम' : 'Total Applied to Accounts'}</span>
                      <span className="font-mono tabular-nums text-emerald-700">
                        ₹{lumpSumPreview.totalApplied.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </>
              ) : modalAction === 'annual_share_12' ? (
                <>
                  {/* Quick Month Count Presets */}
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-700">
                      {isMr ? 'एकत्रित शेअर्स कालावधी निवडा' : 'Select Lump-Sum Months'}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[12, 6, 3].map(mCount => {
                        const presetAmt = state.config.monthlyShareAmount * mCount;
                        const isActive =
                          Number(formShareMonthsCount) === mCount &&
                          Number(formAmount) === presetAmt;
                        return (
                          <button
                            key={mCount}
                            type="button"
                            onClick={() => {
                              setFormShareMonthsCount(String(mCount));
                              setFormAmount(String(presetAmt));
                            }}
                            className={`px-2.5 py-2 rounded-lg border text-center cursor-pointer transition-colors ${
                              isActive
                                ? 'bg-sky-700 text-white border-sky-700'
                                : 'bg-white text-slate-800 border-slate-300 hover:bg-sky-50'
                            }`}
                          >
                            <div className="text-xs font-extrabold">
                              {isMr ? `${mCount} महिने` : `${mCount} Months`}
                            </div>
                            <div
                              className={`text-[11px] font-mono font-bold ${
                                isActive ? 'text-sky-100' : 'text-sky-800'
                              }`}
                            >
                              ₹{presetAmt.toLocaleString('en-IN')}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'भरणा दिनांक' : 'Payment Date'}
                      </label>
                      <input
                        type="date"
                        value={formDate}
                        onChange={e => setFormDate(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'सुरुवात महिना' : 'Start Month'}
                      </label>
                      <input
                        type="month"
                        value={formMonthKey}
                        onChange={e => setFormMonthKey(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'माध्यम' : 'Mode'}
                      </label>
                      <select
                        value={formPaymentMode}
                        onChange={e => setFormPaymentMode(e.target.value as 'cash' | 'bank')}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      >
                        <option value="cash">{isMr ? 'रोख (Cash)' : 'Cash'}</option>
                        <option value="bank">{isMr ? 'बँक / ऑनलाइन' : 'Bank / Online'}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'महिने संख्या (१–३६)' : 'Months Count'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="36"
                        value={formShareMonthsCount}
                        onChange={e => {
                          const raw = e.target.value;
                          setFormShareMonthsCount(raw);
                          const m = Math.max(1, Math.min(36, Math.round(Number(raw) || 12)));
                          setFormAmount(String(m * state.config.monthlyShareAmount));
                        }}
                        required
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'एकूण एक रक्कम भरणा (₹)' : 'Total Lump-Sum Paid (₹)'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={formAmount}
                        onChange={e => setFormAmount(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm font-extrabold text-sky-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formSkipPaidMonths}
                      onChange={e => setFormSkipPaidMonths(e.target.checked)}
                      className="rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                    />
                    <span className="text-[11px] font-semibold text-slate-700">
                      {isMr
                        ? `आधीच जमा असलेले महिने वगळून पुढचे ${formShareMonthsCount || 12} न भरलेले महिने घ्या`
                        : `Skip already paid months & fill next ${formShareMonthsCount || 12} unpaid months`}
                    </span>
                  </label>

                  {/* Discount Menu (डिस्काउंट / सवलत मेनू) */}
                  <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-emerald-950">
                        {isMr ? 'डिस्काउंट / सवलत मेनू (ऐच्छिक)' : 'Advance Share Discount Menu'}
                      </span>
                      <div className="inline-flex rounded-lg border border-emerald-300 bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFormShareDiscountType('flat');
                            setFormShareDiscountValue('0');
                          }}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                            formShareDiscountType === 'flat'
                              ? 'bg-emerald-700 text-white'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {isMr ? '₹ रक्कम (Flat)' : '₹ Flat'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFormShareDiscountType('percent');
                            setFormShareDiscountValue('0');
                          }}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                            formShareDiscountType === 'percent'
                              ? 'bg-emerald-700 text-white'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {isMr ? '% टक्केवारी' : '% Percent'}
                        </button>
                      </div>
                    </div>

                    {/* Quick Discount Preset Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {(formShareDiscountType === 'flat'
                        ? [
                            { val: '0', label: isMr ? '० (सवलत नाही)' : 'No Discount' },
                            { val: '500', label: '₹500' },
                            { val: '1000', label: '₹1,000' },
                            { val: '1500', label: '₹1,500' },
                            {
                              val: String(state.config.monthlyShareAmount),
                              label: isMr
                                ? `₹${state.config.monthlyShareAmount.toLocaleString('en-IN')} (१ महिना फ्री)`
                                : `₹${state.config.monthlyShareAmount.toLocaleString('en-IN')} (1 Mo Free)`
                            }
                          ]
                        : [
                            { val: '0', label: '0%' },
                            { val: '2', label: '2%' },
                            { val: '5', label: '5%' },
                            { val: '8', label: '8%' },
                            { val: '10', label: '10%' }
                          ]
                      ).map(preset => (
                        <button
                          key={preset.val}
                          type="button"
                          onClick={() => setFormShareDiscountValue(preset.val)}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer ${
                            formShareDiscountValue === preset.val
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white text-slate-700 border-emerald-200 hover:bg-emerald-100/60'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {formShareDiscountType === 'flat'
                            ? isMr ? 'डिस्काउंट रक्कम (₹)' : 'Discount Amount (₹)'
                            : isMr ? 'डिस्काउंट टक्केवारी (%)' : 'Discount Percent (%)'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={formShareDiscountType === 'percent' ? 100 : undefined}
                          step="any"
                          value={formShareDiscountValue}
                          onChange={e => setFormShareDiscountValue(e.target.value)}
                          placeholder="0"
                          className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 bg-white font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-700"
                        />
                      </div>

                      <div className="px-3 py-2 rounded-lg bg-white border border-emerald-200 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-600">
                          {isMr ? 'सवलत / डिस्काउंट:' : 'Discount Applied:'}
                        </span>
                        <span className="font-mono font-extrabold text-emerald-700">
                          -₹{multiMonthSharePreview.discountAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {multiMonthSharePreview.discountAmount > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold text-slate-700">
                          {isMr ? 'डिस्काउंट हिशेब पद्धत:' : 'Discount Accounting Mode:'}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setFormShareDiscountAccounting('full_share_with_rebate')}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold text-left cursor-pointer ${
                              formShareDiscountAccounting === 'full_share_with_rebate'
                                ? 'bg-[#002a54] text-white border-[#002a54]'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {isMr
                              ? `पूर्ण ₹${multiMonthSharePreview.grossAmount.toLocaleString('en-IN')} शेअर्स जमा (सवलत गट खर्चातून)`
                              : `Full ₹${multiMonthSharePreview.grossAmount.toLocaleString('en-IN')} Share + Group Rebate`}
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormShareDiscountAccounting('net_share_only')}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold text-left cursor-pointer ${
                              formShareDiscountAccounting === 'net_share_only'
                                ? 'bg-[#002a54] text-white border-[#002a54]'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {isMr
                              ? `फक्त निव्वळ ₹${multiMonthSharePreview.netPayableAmount.toLocaleString('en-IN')} शेअर्स खात्यात जमा`
                              : `Credit Only Net ₹${multiMonthSharePreview.netPayableAmount.toLocaleString('en-IN')}`}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live 12-Month Breakdown Preview */}
                  <div className="border border-sky-200 rounded-xl overflow-hidden bg-sky-50/40">
                    <div className="px-3.5 py-2 bg-sky-100/70 border-b border-sky-200 flex items-center justify-between">
                      <span className="font-extrabold text-sky-950">
                        {isMr
                          ? `एकत्रित ${multiMonthSharePreview.items.filter(i => !i.alreadyPaid).length} महिने शेअर्स तपशील`
                          : `${multiMonthSharePreview.items.filter(i => !i.alreadyPaid).length} Months Share Breakdown`}
                      </span>
                      <span className="font-mono font-extrabold text-sky-900">
                        ₹{multiMonthSharePreview.grossAmount.toLocaleString('en-IN')}
                        {multiMonthSharePreview.discountAmount > 0 &&
                          ` − ₹${multiMonthSharePreview.discountAmount.toLocaleString('en-IN')}`}
                      </span>
                    </div>

                    {multiMonthSharePreview.skippedPaidCount > 0 && (
                      <div className="px-3.5 py-1.5 bg-amber-50 border-b border-amber-200 text-[11px] font-semibold text-amber-900">
                        {isMr
                          ? `नोंद: निवडलेल्या सुरुवात महिन्यापासून ${multiMonthSharePreview.skippedPaidCount} महिने आधीच जमा असल्याने पुढचे न भरलेले महिने घेतले आहेत.`
                          : `Skipped ${multiMonthSharePreview.skippedPaidCount} already-paid month(s).`}
                      </div>
                    )}

                    <div className="p-2.5 grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto bg-white">
                      {multiMonthSharePreview.items.map((it, idx) => (
                        <div
                          key={it.monthKey}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-1 ${
                            it.alreadyPaid
                              ? 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                              : 'bg-sky-50/50 border-sky-200 text-slate-800'
                          }`}
                        >
                          <span className="truncate font-semibold">
                            {idx + 1}. {it.label}
                          </span>
                          <span className="font-mono font-bold text-[#002a54] shrink-0">
                            {it.alreadyPaid
                              ? isMr ? 'जमा' : 'Paid'
                              : `₹${it.amount.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="px-3.5 py-2.5 bg-sky-100/50 border-t border-sky-200 space-y-1 text-xs">
                      <div className="flex items-center justify-between text-slate-700">
                        <span>{isMr ? 'मूळ शेअर्स रक्कम:' : 'Gross Shares:'}</span>
                        <span className="font-mono font-bold">
                          ₹{multiMonthSharePreview.grossAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                      {multiMonthSharePreview.discountAmount > 0 && (
                        <div className="flex items-center justify-between text-emerald-700 font-bold">
                          <span>{isMr ? 'डिस्काउंट / सवलत (-):' : 'Discount (-):'}</span>
                          <span className="font-mono">
                            -₹{multiMonthSharePreview.discountAmount.toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between font-extrabold text-slate-900 pt-1 border-t border-sky-200/80">
                        <span>
                          {isMr
                            ? 'प्रत्यक्ष भरायची निव्वळ रक्कम (Net Payable):'
                            : 'Net Payable Amount:'}
                        </span>
                        <span className="font-mono tabular-nums text-sm text-sky-900">
                          ₹{multiMonthSharePreview.netPayableAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                      {multiMonthSharePreview.discountAmount > 0 && (
                        <div className="flex items-center justify-between text-[11px] text-slate-600">
                          <span>{isMr ? 'सभासद पासबुक शेअर्स जमा:' : 'Credited to Share Passbook:'}</span>
                          <span className="font-mono font-bold text-[#002a54]">
                            ₹{multiMonthSharePreview.creditedShareTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'दिनांक' : 'Date'}
                      </label>
                      <input
                        type="date"
                        value={formDate}
                        onChange={e => setFormDate(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>

                    {modalAction === 'share' ? (
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {isMr ? 'शेअर महिना' : 'Share Month'}
                        </label>
                        <input
                          type="month"
                          value={formMonthKey}
                          onChange={e => setFormMonthKey(e.target.value)}
                          required
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {isMr ? 'माध्यम' : 'Mode'}
                        </label>
                        <select
                          value={formPaymentMode}
                          onChange={e => {
                            const nextMode = e.target.value as 'cash' | 'bank';
                            setFormPaymentMode(nextMode);
                            setLoanValidationError(null);
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                        >
                          <option value="cash">{isMr ? 'रोख (Cash)' : 'Cash'}</option>
                          <option value="bank">
                            {modalAction === 'loan_issue'
                              ? isMr ? 'बँक / चेक (Check Compulsory)' : 'Bank / Cheque'
                              : isMr ? 'बँक / ऑनलाइन' : 'Bank / Online'}
                          </option>
                        </select>
                      </div>
                    )}
                  </div>

                  {modalAction === 'loan_repay' ? (
                    <>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {isMr ? 'सक्रिय कर्ज निवडा' : 'Select Active Loan'}
                        </label>
                        {memberActiveLoansForForm.length === 0 ? (
                          <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-500">
                            {isMr
                              ? 'निवडलेल्या सभासदावर सध्या सक्रिय कर्ज नाही.'
                              : 'No active loan for selected member.'}
                          </div>
                        ) : (
                          <select
                            value={formLoanId}
                            onChange={e => {
                              const lId = e.target.value;
                              setFormLoanId(lId);
                              const l = memberActiveLoansForForm.find(x => x.id === lId);
                              if (l) {
                                setFormInterestPart(
                                  String(
                                    calcMonthlyLoanInterest(l.outstandingPrincipal, l.monthlyRatePct)
                                  )
                                );
                              }
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900"
                          >
                            {memberActiveLoansForForm.map(l => (
                              <option key={l.id} value={l.id}>
                                {l.startDate} — {isMr ? 'बाकी:' : 'Bal:'} ₹
                                {l.outstandingPrincipal.toLocaleString('en-IN')} ({l.monthlyRatePct}% = ₹
                                {calcMonthlyLoanInterest(
                                  l.outstandingPrincipal,
                                  l.monthlyRatePct
                                ).toLocaleString('en-IN')}
                                /{isMr ? 'महिना' : 'mo'})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            {isMr ? 'मुद्दल परतफेड (₹)' : 'Principal Repaid (₹)'}
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={formPrincipalPart}
                            onChange={e => setFormPrincipalPart(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            {isMr ? '१% मासिक व्याज (₹)' : '1% Monthly Interest (₹)'}
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={formInterestPart}
                            onChange={e => setFormInterestPart(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-emerald-700 focus:outline-none focus:border-[#002a54]"
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <div
                        className={
                          modalAction === 'fd_create' || modalAction === 'dividend'
                            ? ''
                            : 'col-span-2'
                        }
                      >
                        <label className="block font-bold text-slate-700 mb-1">
                          {modalAction === 'dividend' && dividendScope === 'all_active'
                            ? dividendDistMode === 'per_member_equal'
                              ? isMr
                                ? 'प्रति सभासद डिविडंट (₹)'
                                : 'Dividend Per Member (₹)'
                              : isMr
                              ? 'एकूण वाटप डिविडंट निधी (₹)'
                              : 'Total Dividend Pool (₹)'
                            : isMr
                            ? 'रक्कम (₹)'
                            : 'Amount (₹)'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="any"
                          value={formAmount}
                          onChange={e => setFormAmount(e.target.value)}
                          required
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                        />
                      </div>
                      {modalAction === 'fd_create' && (
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            {isMr ? 'मुदत (महिने)' : 'Tenure (Months)'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={formTenureMonths}
                            onChange={e => setFormTenureMonths(e.target.value)}
                            required
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                          />
                        </div>
                      )}
                      {modalAction === 'dividend' && (
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            {isMr ? 'आर्थिक वर्ष' : 'Financial Year'}
                          </label>
                          <input
                            type="text"
                            value={dividendYearLabel}
                            onChange={e => setDividendYearLabel(e.target.value)}
                            placeholder="2025-26"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Category Chips for Bank Interest */}
                  {modalAction === 'bank_interest' && (
                    <div className="space-y-1.5">
                      <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                        {isMr
                          ? 'बँक व्याज जमा केल्यास गटाचा एकूण शिल्लक निधी (+) वाढेल आणि एकत्रित व्यवहारात नोंद होईल.'
                          : 'Bank interest credited increases net group balance (+).'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(isMr
                          ? ['बचत खाते तिमाही व्याज', 'वार्षिक बँक व्याज', 'स्वीप खाते व्याज']
                          : ['Quarterly Savings Interest', 'Annual Bank Interest', 'Sweep Account Interest']
                        ).map(preset => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setFormNotes(preset)}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer ${
                              formNotes === preset
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Expense Category Chips for Other Expense */}
                  {modalAction === 'other_expense' && (
                    <div className="space-y-1.5">
                      <label className="block font-bold text-slate-700">
                        {isMr ? 'खर्चाचा प्रकार निवडा' : 'Expense Category'}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {(isMr
                          ? [
                              'मीटिंग व चहा-नाश्ता',
                              'रजिस्टर / स्टेशनरी',
                              'बँक चार्जेस / SMS',
                              'ऑडिट / प्रवास खर्च',
                              'इतर किरकोळ खर्च'
                            ]
                          : [
                              'Meeting & Refreshments',
                              'Register & Stationery',
                              'Bank / SMS Charges',
                              'Audit & Travel',
                              'Miscellaneous'
                            ]
                        ).map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setExpenseCategory(cat)}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer ${
                              expenseCategory === cat
                                ? 'bg-rose-700 text-white border-rose-700'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                      <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[11px]">
                        {isMr
                          ? 'इतर खर्च नोंदवल्यास गटाचा निव्वळ शिल्लक निधी (-) कमी होईल.'
                          : 'Other expense reduces the net group cash balance (-).'}
                      </div>
                    </div>
                  )}

                  {/* Live Dividend Preview */}
                  {modalAction === 'dividend' && dividendPreview.totalDividendAmount > 0 && (
                    <div className="border border-amber-200 rounded-xl overflow-hidden bg-amber-50/40">
                      <div className="px-3.5 py-2 bg-amber-100/70 border-b border-amber-200 flex items-center justify-between text-xs">
                        <span className="font-extrabold text-amber-950">
                          {isMr
                            ? `डिविडंट वाटप प्रिव्ह्यू (${dividendPreview.targetMembersCount} सभासद)`
                            : `Dividend Preview (${dividendPreview.targetMembersCount} members)`}
                        </span>
                        <span className="font-mono font-extrabold text-amber-900">
                          {isMr ? 'एकूण:' : 'Total:'} ₹
                          {dividendPreview.totalDividendAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="max-h-36 overflow-y-auto divide-y divide-amber-100 text-[11px]">
                        {dividendPreview.items.slice(0, 8).map(item => (
                          <div
                            key={item.member.id}
                            className="px-3.5 py-1.5 flex items-center justify-between gap-2 bg-white"
                          >
                            <span className="font-semibold text-slate-800 truncate">
                              <span className="font-mono text-[#002a54] mr-1.5">
                                {item.member.accountNumber}
                              </span>
                              {item.member.memberNo}. {item.member.name}
                              <span className="text-slate-400 ml-1.5 font-mono">
                                ({isMr ? 'शेअर्स:' : 'Sh:'} ₹
                                {item.sharesBalance.toLocaleString('en-IN')})
                              </span>
                            </span>
                            <span className="font-mono font-extrabold text-amber-800 shrink-0">
                              ₹{item.dividendAmount.toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                        {dividendPreview.items.length > 8 && (
                          <div className="px-3.5 py-1.5 text-center text-slate-500 bg-slate-50 font-semibold">
                            {isMr
                              ? `+ आणखी ${dividendPreview.items.length - 8} सभासद समाविष्ट`
                              : `+ ${dividendPreview.items.length - 8} more members included`}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Compulsory Cheque Number (Bank) OR 2 Member Witnesses (Cash) for Loan Disbursement */}
                  {modalAction === 'loan_issue' && (
                    <div className="space-y-2.5">
                      {formPaymentMode === 'bank' ? (
                        <div className="p-3 rounded-xl border border-[#002a54]/25 bg-sky-50/50 space-y-1.5">
                          <label className="block font-extrabold text-[#002a54]">
                            {isMr
                              ? 'बँक चेक नंबर (अनिवार्य / Compulsory) *'
                              : 'Bank Cheque Number (Compulsory) *'}
                          </label>
                          <input
                            type="text"
                            value={formLoanChequeNo}
                            onChange={e => {
                              setFormLoanChequeNo(e.target.value);
                              if (loanValidationError) setLoanValidationError(null);
                            }}
                            required
                            placeholder={isMr ? 'उदा. 458921 किंवा CHQ-1024' : 'e.g. 458921'}
                            className="w-full px-3 py-2 rounded-lg border border-[#002a54]/40 bg-white font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                          />
                          <div className="text-[11px] text-slate-600">
                            {isMr
                              ? 'कर्ज वाटप बँक खात्यातून केले असल्यास बँकेचा चेक नंबर नोंदवणे बंधनकारक आहे.'
                              : 'Cheque number is mandatory whenever loan is disbursed via bank.'}
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/60 space-y-2.5">
                          <div>
                            <div className="font-extrabold text-amber-950">
                              {isMr
                                ? 'रोख कर्ज साक्षीदार — इतर दोन सभासद समोर व्यवहार झाला (अनिवार्य) *'
                                : 'Cash Loan Witnesses — 2 Other Members Present (Compulsory) *'}
                            </div>
                            <div className="text-[11px] text-amber-900/80">
                              {isMr
                                ? 'रोख रक्कम कर्ज देताना कर्जदाराव्यतिरिक्त इतर दोन सभासद समोर व्यवहार झाल्याची नोंद आवश्यक आहे.'
                                : 'Select two other distinct members in whose presence the cash loan is disbursed.'}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block font-bold text-slate-700 mb-1">
                                {isMr ? 'साक्षीदार सभासद १ *' : 'Witness Member 1 *'}
                              </label>
                              <select
                                value={formWitness1Id}
                                onChange={e => {
                                  setFormWitness1Id(e.target.value);
                                  if (loanValidationError) setLoanValidationError(null);
                                }}
                                required
                                className="w-full px-2.5 py-2 rounded-lg border border-amber-300 bg-white font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                              >
                                <option value="">
                                  {isMr ? '-- सभासद १ निवडा --' : '-- Select Member 1 --'}
                                </option>
                                {state.members
                                  .filter(m => m.id !== formMemberId)
                                  .map(m => (
                                    <option key={m.id} value={m.id}>
                                      {m.accountNumber} · {m.memberNo}. {m.name}
                                    </option>
                                  ))}
                              </select>
                            </div>

                            <div>
                              <label className="block font-bold text-slate-700 mb-1">
                                {isMr ? 'साक्षीदार सभासद २ *' : 'Witness Member 2 *'}
                              </label>
                              <select
                                value={formWitness2Id}
                                onChange={e => {
                                  setFormWitness2Id(e.target.value);
                                  if (loanValidationError) setLoanValidationError(null);
                                }}
                                required
                                className="w-full px-2.5 py-2 rounded-lg border border-amber-300 bg-white font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                              >
                                <option value="">
                                  {isMr ? '-- सभासद २ निवडा --' : '-- Select Member 2 --'}
                                </option>
                                {state.members
                                  .filter(m => m.id !== formMemberId && m.id !== formWitness1Id)
                                  .map(m => (
                                    <option key={m.id} value={m.id}>
                                      {m.accountNumber} · {m.memberNo}. {m.name}
                                    </option>
                                  ))}
                              </select>
                            </div>
                          </div>

                          {formWitness1Id &&
                            formWitness2Id &&
                            formWitness1Id !== formWitness2Id &&
                            formWitness1Id !== formMemberId &&
                            formWitness2Id !== formMemberId && (
                              <div className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-[11px] font-semibold text-slate-800">
                                ✓{' '}
                                {isMr
                                  ? `नोंद: इतर दोन सभासद समोर रोख व्यवहार झाला (${getMemberDisplayName(formWitness1Id, state.members, lang)}, ${getMemberDisplayName(formWitness2Id, state.members, lang)})`
                                  : `Recorded: Cash loan in presence of ${getMemberDisplayName(formWitness1Id, state.members, lang)}, ${getMemberDisplayName(formWitness2Id, state.members, lang)}`}
                              </div>
                            )}
                        </div>
                      )}

                      {(Number(formAmount) || 0) > 0 && (
                        <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-mono tabular-nums">
                          {isMr ? 'मासिक १% व्याज:' : 'Monthly 1% interest:'}{' '}
                          <strong className="text-rose-700">
                            ₹
                            {calcMonthlyLoanInterest(
                              Number(formAmount) || 0,
                              state.config.loanMonthlyInterestRatePct
                            ).toLocaleString('en-IN')}
                            /{isMr ? 'महिना' : 'mo'}
                          </strong>
                        </div>
                      )}
                    </div>
                  )}

                  {modalAction === 'fd_create' && (Number(formAmount) || 0) > 0 && (
                    <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-mono tabular-nums">
                      {(() => {
                        const preview = calcFdInterestDetails(
                          Number(formAmount) || 0,
                          state.config.fdAnnualInterestRatePct,
                          formDate,
                          Number(formTenureMonths) || 12
                        );
                        return isMr
                          ? `वार्षिक १०% व्याज: ₹${preview.annualInterest.toLocaleString('en-IN')} · ${formTenureMonths} महिन्यांनी परिपक्वता: ₹${preview.maturityValue.toLocaleString('en-IN')}`
                          : `Annual 10% Int: ₹${preview.annualInterest.toLocaleString('en-IN')} · Maturity: ₹${preview.maturityValue.toLocaleString('en-IN')}`;
                      })()}
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {isMr ? 'नोंद / शेरा (ऐच्छिक)' : 'Notes (Optional)'}
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  placeholder={isMr ? 'उदा. बैठकीत जमा / घरगुती कारणासाठी कर्ज' : 'Optional note...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:border-[#002a54]"
                />
              </div>
            </div>

            {loanValidationError && modalAction === 'loan_issue' && (
              <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                {loanValidationError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                {isMr ? 'रद्द करा' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={
                  (modalAction === 'loan_repay' && !formLoanId) ||
                  (modalAction === 'lump_sum' && lumpSumPreview.totalApplied <= 0) ||
                  (modalAction === 'annual_share_12' &&
                    multiMonthSharePreview.creditedShareTotal <= 0) ||
                  (modalAction === 'dividend' && dividendPreview.totalDividendAmount <= 0)
                }
                className={`px-4 py-2 rounded-lg disabled:opacity-40 text-white text-xs font-bold cursor-pointer ${
                  modalAction === 'lump_sum'
                    ? 'bg-emerald-700 hover:bg-emerald-600'
                    : modalAction === 'annual_share_12'
                    ? 'bg-sky-700 hover:bg-sky-600'
                    : modalAction === 'other_expense'
                    ? 'bg-rose-700 hover:bg-rose-600'
                    : 'bg-[#002a54] hover:bg-[#093e78]'
                }`}
              >
                {modalAction === 'lump_sum'
                  ? isMr
                    ? `ऑटो जमा सेव्ह करा (₹${lumpSumPreview.totalApplied.toLocaleString('en-IN')})`
                    : `Save Auto Allocation (₹${lumpSumPreview.totalApplied.toLocaleString('en-IN')})`
                  : modalAction === 'annual_share_12'
                  ? isMr
                    ? `शेअर्स जमा सेव्ह करा (निव्वळ ₹${multiMonthSharePreview.netPayableAmount.toLocaleString('en-IN')})`
                    : `Save Multi-Month Shares (Net ₹${multiMonthSharePreview.netPayableAmount.toLocaleString('en-IN')})`
                  : modalAction === 'dividend'
                  ? isMr
                    ? `डिविडंट वाटप सेव्ह करा (₹${dividendPreview.totalDividendAmount.toLocaleString('en-IN')})`
                    : `Save Dividend (₹${dividendPreview.totalDividendAmount.toLocaleString('en-IN')})`
                  : isMr
                  ? 'नोंद सेव्ह करा'
                  : 'Save Entry'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== CLOSE FD MODAL ==================== */}
      {!isMemberMode && closingFd && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCloseFd}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                {isMr ? 'FD बंद / परिपक्वता परतफेड' : 'Close & Settle FD'}
              </h2>
              <button
                type="button"
                onClick={() => setClosingFd(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-bold text-slate-900">
                  {getMemberDisplayName(closingFd.memberId, state.members, lang)}
                </div>
                <div className="font-mono tabular-nums text-slate-600">
                  {isMr ? 'मूळ FD रक्कम:' : 'Principal:'} ₹
                  {closingFd.principal.toLocaleString('en-IN')} ({closingFd.annualRatePct}%{' '}
                  {isMr ? 'वार्षिक' : 'p.a.'})
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {isMr ? 'बंद दिनांक' : 'Close Date'}
                  </label>
                  <input
                    type="date"
                    value={closeFdDate}
                    onChange={e => setCloseFdDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {isMr ? 'मिळालेले १०% व्याज (₹)' : 'Settled Interest (₹)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={closeFdInterest}
                    onChange={e => setCloseFdInterest(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {isMr ? 'जमा माध्यम' : 'Payout Mode'}
                </label>
                <select
                  value={closeFdMode}
                  onChange={e => setCloseFdMode(e.target.value as 'cash' | 'bank')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900"
                >
                  <option value="bank">{isMr ? 'बँक खाते' : 'Bank'}</option>
                  <option value="cash">{isMr ? 'रोख' : 'Cash'}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setClosingFd(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                {isMr ? 'रद्द करा' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] text-white text-xs font-bold cursor-pointer"
              >
                {isMr ? 'FD बंद करा' : 'Confirm Close'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== BULK RENAME 50 MEMBERS MODAL ==================== */}
      {!isMemberMode && isBulkRenameOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                {isMr ? '५० सभासदांची नावे एकाच वेळी बदला' : 'Bulk Edit Member Names'}
              </h2>
              <button
                type="button"
                onClick={() => setIsBulkRenameOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              {isMr
                ? 'प्रत्येक ओळीवर एका सभासदाचे नाव लिहा किंवा पेस्ट करा (क्रम १ ते ५० प्रमाणे अपडेट होतील).'
                : 'Enter one member name per line (updated in order 1 to 50).'}
            </p>

            <textarea
              rows={12}
              value={bulkNamesText}
              onChange={e => setBulkNamesText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-[#002a54]"
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsBulkRenameOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                {isMr ? 'रद्द करा' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleBulkRenameSave}
                className="px-4 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] text-white text-xs font-bold cursor-pointer"
              >
                {isMr ? 'सर्व नावे सेव्ह करा' : 'Save All Names'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== OPENING / PREVIOUS BALANCES MODAL (SHARES, LOAN, FD) ==================== */}
      {!isMemberMode && isOpeningModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {isMr
                    ? 'अगोदरची शिल्लक भरा — जुने शेअर्स, चालू कर्ज व FD'
                    : 'Enter Previous / Opening Balances (Shares, Loan & FD)'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isMr
                    ? 'यापूर्वी जमा झालेले शेअर्स, आधीचे शिल्लक कर्ज (१%) व जुनी चालू FD एकाच ठिकाणी नोंदवा.'
                    : 'Record prior accumulated shares, active loans, and existing FDs.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpeningModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Switcher: Single Member (Shares+Loan+FD) vs Bulk 50 Shares */}
            <div className="px-5 pt-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setOpeningTab('single')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
                    openingTab === 'single'
                      ? 'bg-[#002a54] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isMr
                    ? 'एक सभासद (शेअर्स + कर्ज + FD)'
                    : 'Single Member (Shares + Loan + FD)'}
                </button>
                <button
                  type="button"
                  onClick={() => setOpeningTab('bulk_shares')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
                    openingTab === 'bulk_shares'
                      ? 'bg-[#002a54] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isMr
                    ? 'सर्व ५० सभासद — एकत्रित शेअर्स भरा'
                    : 'All 50 Members — Bulk Opening Shares'}
                </button>
              </div>
            </div>

            {openingTab === 'single' ? (
              <form
                onSubmit={handleOpeningSingleSubmit}
                className="p-5 overflow-y-auto space-y-4 text-xs"
              >
                {/* Member Searchable Picker */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-slate-700">
                      {isMr ? 'सभासद नाव किंवा खाते नंबर शोधा व निवडा' : 'Search & Select Member'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsOpPickerOpen(prev => !prev)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#002a54] hover:underline cursor-pointer"
                    >
                      <span>
                        {isOpPickerOpen
                          ? isMr ? 'यादी बंद करा' : 'Hide List'
                          : isMr ? `सर्व ${state.members.length} सभासद यादी` : 'All Members'}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          isOpPickerOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsOpPickerOpen(prev => !prev)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
                    >
                      {(() => {
                        const sel = state.members.find(m => m.id === opMemberId);
                        if (!sel) return null;
                        return (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono font-extrabold text-[#002a54] bg-white px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                              {sel.accountNumber}
                            </span>
                            <span className="font-bold text-slate-900 truncate">
                              {sel.memberNo}. {sel.name}
                            </span>
                          </div>
                        );
                      })()}
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                    </button>

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={opMemberSearch}
                        onFocus={() => setIsOpPickerOpen(true)}
                        onChange={e => {
                          setOpMemberSearch(e.target.value);
                          setIsOpPickerOpen(true);
                        }}
                        placeholder={
                          isMr
                            ? 'नाव, खाते क्र. (BG-1001) शोधा...'
                            : 'Search name, account no...'
                        }
                        className="w-full pl-8 pr-7 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                      {opMemberSearch && (
                        <button
                          type="button"
                          onClick={() => setOpMemberSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {(isOpPickerOpen || opMemberSearch.trim().length > 0) && (
                    <div className="border border-slate-200 rounded-xl bg-white max-h-44 overflow-y-auto divide-y divide-slate-100 shadow-sm">
                      {filteredOpMembers.length === 0 ? (
                        <div className="px-3 py-4 text-center text-slate-500">
                          {isMr ? 'जुळणारा सभासद सापडला नाही.' : 'No matching member.'}
                        </div>
                      ) : (
                        filteredOpMembers.map(ms => (
                          <button
                            key={ms.member.id}
                            type="button"
                            onClick={() => {
                              setOpMemberId(ms.member.id);
                              setOpMemberSearch('');
                              setIsOpPickerOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer ${
                              opMemberId === ms.member.id ? 'bg-slate-100' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-[11px] font-bold text-[#002a54] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                                {ms.member.accountNumber}
                              </span>
                              <span className="font-bold text-slate-900 truncate">
                                {ms.member.memberNo}. {ms.member.name}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums text-[11px] text-slate-600 shrink-0">
                              {isMr ? 'शेअर:' : 'Sh:'} ₹{ms.totalSharesDeposited.toLocaleString('en-IN')} ·{' '}
                              {isMr ? 'कर्ज:' : 'Ln:'} ₹{ms.activeLoanPrincipal.toLocaleString('en-IN')}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  {opSelectedSummary && (
                    <div className="grid grid-cols-3 divide-x divide-slate-200 border border-slate-200 rounded-lg bg-slate-50 text-[11px]">
                      <div className="px-2.5 py-1.5">
                        <span className="text-slate-500 block">{isMr ? 'सध्याचे जमा शेअर्स' : 'Current Shares'}</span>
                        <span className="font-mono font-bold text-slate-900">
                          ₹{opSelectedSummary.totalSharesDeposited.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="px-2.5 py-1.5">
                        <span className="text-slate-500 block">{isMr ? 'सध्याचे बाकी कर्ज' : 'Current Loan'}</span>
                        <span className="font-mono font-bold text-amber-700">
                          ₹{opSelectedSummary.activeLoanPrincipal.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="px-2.5 py-1.5">
                        <span className="text-slate-500 block">{isMr ? 'सध्याची सक्रिय FD' : 'Current FD'}</span>
                        <span className="font-mono font-bold text-[#002a54]">
                          ₹{opSelectedSummary.activeFdPrincipal.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Common Date & Payment Mode */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isMr ? 'शिल्लक नोंदीचा दिनांक (अगोदरचा)' : 'Opening As-Of Date'}
                    </label>
                    <input
                      type="date"
                      value={opDate}
                      onChange={e => setOpDate(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isMr ? 'माध्यम' : 'Mode'}
                    </label>
                    <select
                      value={opPaymentMode}
                      onChange={e => setOpPaymentMode(e.target.value as 'cash' | 'bank')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900"
                    >
                      <option value="cash">{isMr ? 'रोख / खातेवही शिल्लक' : 'Cash / Ledger'}</option>
                      <option value="bank">{isMr ? 'बँक खाते' : 'Bank'}</option>
                    </select>
                  </div>
                </div>

                {/* Section 1: Previous Shares */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#002a54]">
                      {isMr ? '१. अगोदरचे जमा शेअर्स (रक्कम नसेल तर रिकामे ठेवा)' : '1. Previous Shares'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {isMr ? 'चालू महिन्याचा ₹२,००० शेअर वेगळा राहील' : 'Keeps current month share separate'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'अगोदरची जमा शेअर्स रक्कम (₹)' : 'Previous Shares Amount (₹)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={opShareAmount}
                        onChange={e => setOpShareAmount(e.target.value)}
                        placeholder="उदा. 36000"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'कोणत्या महिन्यापर्यंतचे शेअर्स' : 'Shares Up To Month'}
                      </label>
                      <input
                        type="month"
                        value={opShareMonthKey}
                        onChange={e => setOpShareMonthKey(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Previous Active Loan */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-amber-800">
                      {isMr ? '२. अगोदरचे चालू कर्ज (१% मासिक व्याज)' : '2. Previous Active Loan (1%/mo)'}
                    </span>
                    {(Number(opLoanOutstanding) || 0) > 0 && (
                      <span className="font-mono font-bold text-rose-700 text-[11px]">
                        {isMr ? 'मासिक १% व्याज:' : '1% Mo. Int:'} ₹
                        {calcMonthlyLoanInterest(
                          Number(opLoanOutstanding) || 0,
                          state.config.loanMonthlyInterestRatePct
                        ).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'सध्या बाकी मुद्दल (₹)' : 'Remaining Bal (₹)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={opLoanOutstanding}
                        onChange={e => setOpLoanOutstanding(e.target.value)}
                        placeholder="उदा. 25000"
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono font-bold text-amber-800 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'मूळ कर्ज (₹ ऐच्छिक)' : 'Orig. Loan (Opt)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={opLoanOriginal}
                        onChange={e => setOpLoanOriginal(e.target.value)}
                        placeholder={opLoanOutstanding || 'उदा. 50000'}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'आधी भरलेले व्याज (₹)' : 'Int. Paid Earlier'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={opLoanInterestPaid}
                        onChange={e => setOpLoanInterestPaid(e.target.value)}
                        placeholder="0"
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'कर्ज दिनांक' : 'Loan Start Date'}
                      </label>
                      <input
                        type="date"
                        value={opLoanStartDate}
                        onChange={e => setOpLoanStartDate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Previous Active FD */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-[#002a54]">
                      {isMr ? '३. अगोदरची चालू FD (१०% वार्षिक व्याज)' : '3. Previous Active FD (10% p.a.)'}
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={opFdIsGroup}
                        onChange={e => setOpFdIsGroup(e.target.checked)}
                        className="rounded border-slate-300 text-[#002a54]"
                      />
                      <span>{isMr ? 'बचत गट एकत्रित बँक FD' : 'Group Collective FD'}</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'FD रक्कम (₹)' : 'FD Principal (₹)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={opFdPrincipal}
                        onChange={e => setOpFdPrincipal(e.target.value)}
                        placeholder="उदा. 50000"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono font-bold text-[#002a54] focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'FD सुरू दिनांक' : 'FD Start Date'}
                      </label>
                      <input
                        type="date"
                        value={opFdStartDate}
                        onChange={e => setOpFdStartDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {isMr ? 'मुदत (महिने)' : 'Tenure (Months)'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={opFdTenureMonths}
                        onChange={e => setOpFdTenureMonths(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                  </div>
                  {(Number(opFdPrincipal) || 0) > 0 && (
                    <div className="text-[11px] font-mono tabular-nums text-emerald-700 font-semibold">
                      {(() => {
                        const fdPrev = calcFdInterestDetails(
                          Number(opFdPrincipal) || 0,
                          state.config.fdAnnualInterestRatePct,
                          opFdStartDate,
                          Number(opFdTenureMonths) || 12
                        );
                        return isMr
                          ? `वार्षिक १०% व्याज: ₹${fdPrev.annualInterest.toLocaleString('en-IN')} · आजपर्यंत जमा व्याज (${fdPrev.daysElapsed} दिवस): ₹${fdPrev.accruedInterest.toLocaleString('en-IN')}`
                          : `Annual 10%: ₹${fdPrev.annualInterest.toLocaleString('en-IN')} · Accrued (${fdPrev.daysElapsed}d): ₹${fdPrev.accruedInterest.toLocaleString('en-IN')}`;
                      })()}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {isMr ? 'नोंद / शेरा (ऐच्छिक)' : 'Notes (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={opNotes}
                    onChange={e => setOpNotes(e.target.value)}
                    placeholder={isMr ? 'उदा. मागील १ वर्षाची एकत्रित शिल्लक नोंद' : 'Optional note...'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:border-[#002a54]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsOpeningModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    {isMr ? 'रद्द करा' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={
                      (Number(opShareAmount) || 0) +
                        (Number(opLoanOutstanding) || 0) +
                        (Number(opFdPrincipal) || 0) <=
                      0
                    }
                    className="px-4 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                  >
                    {isMr ? 'अगोदरची शिल्लक सेव्ह करा' : 'Save Opening Balances'}
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={handleOpeningBulkSubmit}
                className="p-5 overflow-y-auto space-y-3.5 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isMr ? 'कोणत्या महिन्यापर्यंत' : 'Up To Month'}
                    </label>
                    <input
                      type="month"
                      value={bulkOpMonthKey}
                      onChange={e => setBulkOpMonthKey(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isMr ? 'नोंद दिनांक' : 'Date'}
                    </label>
                    <input
                      type="date"
                      value={bulkOpDate}
                      onChange={e => setBulkOpDate(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {isMr ? 'माध्यम' : 'Mode'}
                    </label>
                    <select
                      value={bulkOpMode}
                      onChange={e => setBulkOpMode(e.target.value as 'cash' | 'bank')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900"
                    >
                      <option value="cash">{isMr ? 'रोख / खातेवही' : 'Cash'}</option>
                      <option value="bank">{isMr ? 'बँक खाते' : 'Bank'}</option>
                    </select>
                  </div>
                </div>

                {/* Quick Fill All 50 Bar */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">
                    {isMr
                      ? 'सर्व ५० सभासदांसाठी एकच रक्कम भरायची असल्यास:'
                      : 'Fill same opening share amount for all 50:'}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      value={bulkFillAllAmount}
                      onChange={e => setBulkFillAllAmount(e.target.value)}
                      placeholder="उदा. 24000"
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = bulkFillAllAmount.trim();
                        const next: Record<string, string> = {};
                        state.members.forEach(m => {
                          next[m.id] = val;
                        });
                        setBulkOpSharesMap(next);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#002a54] hover:bg-[#093e78] text-white font-bold cursor-pointer whitespace-nowrap"
                    >
                      {isMr ? 'सर्व ५० मध्ये भरा' : 'Fill All 50'}
                    </button>
                  </div>
                </div>

                {/* 50 Members Grid */}
                <div className="border border-slate-200 rounded-xl max-h-64 overflow-y-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-600 font-bold">
                      <tr>
                        <th className="px-3 py-2 w-10 text-center">#</th>
                        <th className="px-3 py-2">{isMr ? 'खाते क्र.' : 'Acct No.'}</th>
                        <th className="px-3 py-2">{isMr ? 'सभासदाचे नाव' : 'Member'}</th>
                        <th className="px-3 py-2 text-right">{isMr ? 'अगोदरचे शेअर्स (₹)' : 'Opening Share (₹)'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {state.members.map(m => (
                        <tr key={m.id} className="hover:bg-slate-50">
                          <td className="px-3 py-1.5 text-center font-mono font-bold text-slate-500">
                            {m.memberNo}
                          </td>
                          <td className="px-3 py-1.5 font-mono font-bold text-[#002a54] whitespace-nowrap">
                            {m.accountNumber}
                          </td>
                          <td className="px-3 py-1.5 font-semibold text-slate-900">{m.name}</td>
                          <td className="px-3 py-1.5 text-right">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={bulkOpSharesMap[m.id] ?? ''}
                              onChange={e =>
                                setBulkOpSharesMap(prev => ({
                                  ...prev,
                                  [m.id]: e.target.value
                                }))
                              }
                              placeholder="0"
                              className="w-28 px-2.5 py-1 rounded border border-slate-300 bg-white text-right font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="font-mono font-bold text-slate-700">
                    {isMr
                      ? `निवडलेले: ${bulkOpTotals.count} सभासद · एकूण ₹${bulkOpTotals.total.toLocaleString('en-IN')}`
                      : `Selected: ${bulkOpTotals.count} · Total ₹${bulkOpTotals.total.toLocaleString('en-IN')}`}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsOpeningModalOpen(false)}
                      className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                    >
                      {isMr ? 'रद्द करा' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={bulkOpTotals.count === 0}
                      className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                    >
                      {isMr ? 'अगोदरचे शेअर्स सेव्ह करा' : 'Save Bulk Opening Shares'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <BachatGatProjectedPdfModal
        isOpen={isProjectedPdfOpen}
        onClose={() => setIsProjectedPdfOpen(false)}
        state={state}
        selectedMonth={selectedMonth}
        lang={lang}
      />

      <BachatGatAllMembersPdfModal
        isOpen={isAllMembersPdfOpen}
        onClose={() => setIsAllMembersPdfOpen(false)}
        state={state}
        selectedMonth={selectedMonth}
        lang={lang}
      />
    </div>
  );
};
