import React, { useMemo, useState } from 'react';
import {
  MessageSquarePlus,
  Send,
  CheckCircle2,
  Clock,
  Trash2,
  ShieldCheck,
  KeyRound,
  Lock,
  IndianRupee,
  XCircle,
  Check,
  HandCoins,
  PlusCircle
} from 'lucide-react';
import {
  BachatGatLoan,
  BachatGatMember,
  BachatGatTransaction
} from '../types/bachatGat';
import {
  BachatGatClaimKind,
  BachatGatInstallmentClaim,
  BachatGatLoanRequest,
  BachatGatLoanRequestStatus,
  BachatGatMemberIssue,
  BachatGatRole,
  BachatGatSubmissionType,
  getBgRoleLoginId,
  updateBachatGatRoleCredentials
} from '../utils/bachatGatAuthUtils';
import {
  formatMonthKeyMr,
  getCurrentMonthKey,
  getMemberPriorLoanHistory,
  getTodayIsoDate
} from '../utils/bachatGatUtils';

interface BachatGatIssuesPanelProps {
  role: BachatGatRole;
  members: BachatGatMember[];
  issues: BachatGatMemberIssue[];
  loanRequests: BachatGatLoanRequest[];
  loans: BachatGatLoan[];
  transactions: BachatGatTransaction[];
  selectedMonth: string;
  defaultMonthlyShareAmount?: number;
  initialViewMode?: 'loan_request' | 'issues';
  onSubmitIssue: (params: {
    submissionType?: BachatGatSubmissionType;
    memberId?: string;
    memberLabel: string;
    category: string;
    message: string;
    installmentClaim?: BachatGatInstallmentClaim;
  }) => void;
  onUpdateIssueStatus?: (
    issueId: string,
    status: 'pending' | 'resolved',
    directorNote?: string
  ) => void;
  onApproveInstallmentClaim?: (
    issue: BachatGatMemberIssue,
    directorNote?: string
  ) => void;
  onRejectInstallmentClaim?: (
    issueId: string,
    directorNote?: string
  ) => void;
  onDeleteIssue?: (issueId: string) => void;
  onSubmitLoanRequest: (params: {
    memberId: string;
    memberLabel: string;
    requestedAmount: number;
    monthKey: string;
    requestedDate: string;
    purpose: string;
  }) => void;
  onUpdateLoanRequestStatus?: (
    requestId: string,
    status: BachatGatLoanRequestStatus,
    directorNote?: string
  ) => void;
  onApproveAndDisburseLoanRequest?: (req: BachatGatLoanRequest) => void;
  onDeleteLoanRequest?: (requestId: string) => void;
  onCredentialsUpdated?: (targetRole: BachatGatRole, newUsername: string) => void;
  lang?: 'mr' | 'en';
}

const ISSUE_CATEGORIES_MR = [
  'शेअर्स / हप्ता नोंद तफावत',
  'कर्ज / व्याज हिशोब अडचण',
  'FD / डिविडंट माहिती',
  'नाव / खाते क्र. दुरुस्ती विनंती',
  'पासबुक / PDF बाबत अडचण',
  'इतर अडचण / सूचना'
];

export const BachatGatIssuesPanel: React.FC<BachatGatIssuesPanelProps> = ({
  role,
  members,
  issues,
  loanRequests,
  loans,
  transactions,
  selectedMonth,
  defaultMonthlyShareAmount = 2000,
  initialViewMode = 'loan_request',
  onSubmitIssue,
  onUpdateIssueStatus,
  onApproveInstallmentClaim,
  onRejectInstallmentClaim,
  onDeleteIssue,
  onSubmitLoanRequest,
  onUpdateLoanRequestStatus,
  onApproveAndDisburseLoanRequest,
  onDeleteLoanRequest,
  onCredentialsUpdated,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const isDirector = role === 'director';
  const activeMonthKey = /^\d{4}-\d{2}$/.test(selectedMonth)
    ? selectedMonth
    : getCurrentMonthKey();

  // Member 3-tab mode: Loan Demand (Public to All) vs Paid Installment Claim (Private) vs General Issue (Private)
  const [memberTabMode, setMemberTabMode] = useState<
    'loan_request' | 'installment_claim' | 'issue'
  >(initialViewMode === 'loan_request' ? 'loan_request' : 'installment_claim');

  // Director 2-tab mode: Loan Demand (Public to All) vs Confidential Issues & Installment Verification + Passwords
  const [directorTabMode, setDirectorTabMode] = useState<'loan_requests' | 'issues_inbox'>(
    initialViewMode === 'loan_request' ? 'loan_requests' : 'issues_inbox'
  );

  // Member Submission State
  const [selectedMemberId, setSelectedMemberId] = useState<string>(members[0]?.id || '');
  const [category, setCategory] = useState<string>(ISSUE_CATEGORIES_MR[0]);
  const [message, setMessage] = useState<string>('');

  // Paid Installment Claim fields
  const [claimKind, setClaimKind] = useState<BachatGatClaimKind>('share_deposit');
  const [claimAmount, setClaimAmount] = useState<string>(String(defaultMonthlyShareAmount));
  const [claimMonthKey, setClaimMonthKey] = useState<string>(() => activeMonthKey);
  const [claimDate, setClaimDate] = useState<string>(() => getTodayIsoDate());
  const [claimPaymentMode, setClaimPaymentMode] = useState<'cash' | 'bank'>('bank');
  const [claimRefNo, setClaimRefNo] = useState<string>('');

  const [submittedConfirmation, setSubmittedConfirmation] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Loan Demand (कर्ज मागणी) Form & Filter State
  const [loanReqMemberId, setLoanReqMemberId] = useState<string>(members[0]?.id || '');
  const [loanReqAmount, setLoanReqAmount] = useState<string>('10000');
  const [loanReqMonthKey, setLoanReqMonthKey] = useState<string>(activeMonthKey);
  const [loanReqDate, setLoanReqDate] = useState<string>(() => getTodayIsoDate());
  const [loanReqPurpose, setLoanReqPurpose] = useState<string>('');
  const [loanReqError, setLoanReqError] = useState<string | null>(null);
  const [loanReqConfirmation, setLoanReqConfirmation] = useState<string | null>(null);
  const [loanMonthScope, setLoanMonthScope] = useState<'current_month' | 'all'>('current_month');
  const [loanStatusFilter, setLoanStatusFilter] = useState<
    'all' | BachatGatLoanRequestStatus
  >('all');
  const [loanNoteDrafts, setLoanNoteDrafts] = useState<Record<string, string>>({});

  // Director Inbox Filter & Note State
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'claims' | 'done'>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Director Credential Settings State
  const [dirUserInput, setDirUserInput] = useState(() => getBgRoleLoginId('director'));
  const [dirPassInput, setDirPassInput] = useState('');
  const [memUserInput, setMemUserInput] = useState(() => getBgRoleLoginId('member'));
  const [memPassInput, setMemPassInput] = useState('');
  const [credFeedback, setCredFeedback] = useState<{
    role: BachatGatRole;
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Enrich Loan Requests with Prior-Month Loan History (no loan in prior months => DARK highlight)
  const currentMonthRequests = useMemo(
    () => loanRequests.filter(r => r.monthKey === activeMonthKey),
    [loanRequests, activeMonthKey]
  );

  const currentMonthMemberCount = useMemo(() => {
    return new Set(currentMonthRequests.map(r => r.memberId)).size;
  }, [currentMonthRequests]);

  const currentMonthTotalAmount = useMemo(
    () => currentMonthRequests.reduce((s, r) => s + (Number(r.requestedAmount) || 0), 0),
    [currentMonthRequests]
  );

  const enrichedLoanRequests = useMemo(() => {
    const scoped =
      loanMonthScope === 'current_month'
        ? loanRequests.filter(r => r.monthKey === activeMonthKey)
        : loanRequests;

    const statusFiltered =
      loanStatusFilter === 'all' ? scoped : scoped.filter(r => r.status === loanStatusFilter);

    const mapped = statusFiltered.map(req => {
      const prior = getMemberPriorLoanHistory(
        req.memberId,
        req.monthKey,
        loans,
        transactions
      );
      return {
        req,
        prior,
        highlightDark: !prior.hadLoanInPreviousMonths
      };
    });

    // Sort: members without loan in previous months (Dark priority) first, then newest
    mapped.sort((a, b) => {
      if (a.highlightDark !== b.highlightDark) {
        return a.highlightDark ? -1 : 1;
      }
      return b.req.createdAt.localeCompare(a.req.createdAt);
    });

    return mapped;
  }, [loanRequests, loanMonthScope, activeMonthKey, loanStatusFilter, loans, transactions]);

  const darkPriorityCountInCurrentMonth = useMemo(() => {
    return currentMonthRequests.filter(
      r => !getMemberPriorLoanHistory(r.memberId, r.monthKey, loans, transactions).hadLoanInPreviousMonths
    ).length;
  }, [currentMonthRequests, loans, transactions]);

  const priorLoanHoldersCountInCurrentMonth = Math.max(
    0,
    currentMonthRequests.length - darkPriorityCountInCurrentMonth
  );

  const getClaimKindLabel = (kind: BachatGatClaimKind): string => {
    if (kind === 'share_deposit') {
      return isMr ? 'मासिक शेअर्स हप्ता' : 'Monthly Share Deposit';
    }
    if (kind === 'loan_repayment') {
      return isMr ? 'कर्ज हप्ता / व्याज परतफेड' : 'Loan Repayment / Interest';
    }
    return isMr ? 'एकत्रित रक्कम (शेअर + कर्ज)' : 'Lump-Sum (Share + Loan)';
  };

  const handleLoanRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoanReqError(null);
    setLoanReqConfirmation(null);

    const foundMember = members.find(m => m.id === loanReqMemberId);
    if (!foundMember) {
      setLoanReqError(
        isMr
          ? 'कर्ज मागणी नोंदवण्यासाठी सभासदाचे नाव निवडा.'
          : 'Please select a member for the loan request.'
      );
      return;
    }

    const amt = Math.round((Number(loanReqAmount) || 0) * 100) / 100;
    if (amt <= 0) {
      setLoanReqError(
        isMr
          ? 'कृपया वैध कर्जाची रक्कम (₹) प्रविष्ट करा.'
          : 'Please enter a valid requested loan amount (> ₹0).'
      );
      return;
    }

    if (!/^\d{4}-\d{2}$/.test(loanReqMonthKey)) {
      setLoanReqError(isMr ? 'कृपया महिना निवडा.' : 'Please select a valid month.');
      return;
    }

    const duplicatePending = loanRequests.some(
      r =>
        r.memberId === foundMember.id &&
        r.monthKey === loanReqMonthKey &&
        r.status === 'pending'
    );
    if (duplicatePending) {
      setLoanReqError(
        isMr
          ? `${foundMember.memberNo}. ${foundMember.name} यांची ${formatMonthKeyMr(loanReqMonthKey, 'mr')} साठी प्रलंबित कर्ज मागणी आधीच नोंदवलेली आहे.`
          : `A pending loan request already exists for ${foundMember.name} in ${loanReqMonthKey}.`
      );
      return;
    }

    const memberLabel = `${foundMember.memberNo}. ${foundMember.name} (${foundMember.accountNumber})`;
    onSubmitLoanRequest({
      memberId: foundMember.id,
      memberLabel,
      requestedAmount: amt,
      monthKey: loanReqMonthKey,
      requestedDate: loanReqDate || getTodayIsoDate(),
      purpose: loanReqPurpose.trim() || (isMr ? 'वैयक्तिक / व्यवसाय गरज' : 'Personal / Business Need')
    });

    setLoanReqPurpose('');
    setLoanReqConfirmation(
      isMr
        ? `✓ ${foundMember.memberNo}. ${foundMember.name} यांची ₹${amt.toLocaleString('en-IN')} ची कर्ज मागणी (${formatMonthKeyMr(loanReqMonthKey, 'mr')}) सर्वांच्या यादीत नोंदवली आहे.`
        : `Loan request of ₹${amt.toLocaleString('en-IN')} submitted for ${foundMember.name}.`
    );
  };

  const handleMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmittedConfirmation(null);

    if (memberTabMode === 'installment_claim') {
      const foundMember = members.find(m => m.id === selectedMemberId);
      if (!foundMember) {
        setSubmitError(
          isMr
            ? 'भरलेला हप्ता नोंदवण्यासाठी तुमचे नाव / सभासद खाते निवडणे आवश्यक आहे.'
            : 'Please select your member name to submit a paid installment.'
        );
        return;
      }

      const parsedAmount = Math.round((Number(claimAmount) || 0) * 100) / 100;
      if (parsedAmount <= 0) {
        setSubmitError(
          isMr
            ? 'कृपया भरलेल्या हप्त्याची योग्य रक्कम (₹) टाका.'
            : 'Please enter a valid installment amount (> ₹0).'
        );
        return;
      }

      if (!/^\d{4}-\d{2}$/.test(claimMonthKey) || !claimDate) {
        setSubmitError(
          isMr
            ? 'कृपया हप्त्याचा महिना व भरणा दिनांक निवडा.'
            : 'Please select the installment month and payment date.'
        );
        return;
      }

      const kindLabel = getClaimKindLabel(claimKind);
      const memberLabel = `${foundMember.memberNo}. ${foundMember.name} (${foundMember.accountNumber})`;
      const fallbackMsg = `${kindLabel} · ₹${parsedAmount.toLocaleString('en-IN')} (${formatMonthKeyMr(claimMonthKey, 'mr')}, ${claimPaymentMode === 'cash' ? 'रोख' : 'बँक / UPI'})`;

      onSubmitIssue({
        submissionType: 'installment_claim',
        memberId: foundMember.id,
        memberLabel,
        category: `${isMr ? 'भरलेला हप्ता:' : 'Paid Installment:'} ${kindLabel}`,
        message: message.trim() || fallbackMsg,
        installmentClaim: {
          kind: claimKind,
          amount: parsedAmount,
          monthKey: claimMonthKey,
          paymentDate: claimDate,
          paymentMode: claimPaymentMode,
          referenceNo: claimRefNo.trim() || undefined
        }
      });

      setMessage('');
      setClaimRefNo('');
      setSubmittedConfirmation(
        isMr
          ? `तुमचा ₹${parsedAmount.toLocaleString('en-IN')} चा हप्ता तपशील संचालकांकडे पडताळणीसाठी पाठवला आहे. संचालकांनी 'बरोबर' नोंदवल्यास हा व्यवहार तुमच्या नावाने पासबुकमध्ये जमा होईल.`
          : 'Your paid installment details have been sent for Director verification. Once approved, it will be posted under your name.'
      );
      return;
    }

    // Standard Issue / Suggestion Mode
    if (message.trim().length < 5) {
      setSubmitError(
        isMr
          ? 'कृपया तुमची अडचण किंवा सूचना किमान ५ अक्षरांत सविस्तर लिहा.'
          : 'Please describe your issue or suggestion (at least 5 characters).'
      );
      return;
    }

    const foundMember = members.find(m => m.id === selectedMemberId);
    const memberLabel = foundMember
      ? `${foundMember.memberNo}. ${foundMember.name} (${foundMember.accountNumber})`
      : isMr
        ? 'बचत गट सभासद (निनावी)'
        : 'Member (Anonymous)';

    onSubmitIssue({
      submissionType: 'issue',
      memberId: foundMember?.id,
      memberLabel,
      category,
      message: message.trim()
    });

    setMessage('');
    setSubmittedConfirmation(
      isMr
        ? 'तुमची अडचण / सूचना यशस्वीरीत्या नोंदवली आहे. ती गोपनीय असून फक्त संचालक यांनाच दिसेल.'
        : 'Your issue/suggestion has been sent confidentially and is visible only to the Director.'
    );
  };

  const handleSaveRoleCredentials = (targetRole: BachatGatRole, e: React.FormEvent) => {
    e.preventDefault();
    setCredFeedback(null);
    const newUsername = targetRole === 'director' ? dirUserInput : memUserInput;
    const newPassword = targetRole === 'director' ? dirPassInput : memPassInput;

    const res = updateBachatGatRoleCredentials({
      targetRole,
      newUsername,
      newPassword
    });

    if (!res.ok) {
      setCredFeedback({
        role: targetRole,
        type: 'error',
        text: isMr ? res.errorMr || 'त्रुटी आली.' : res.errorEn || 'Error saving credentials.'
      });
      return;
    }

    if (targetRole === 'director') setDirPassInput('');
    else setMemPassInput('');

    setCredFeedback({
      role: targetRole,
      type: 'success',
      text: isMr
        ? `${targetRole === 'director' ? 'संचालक' : 'सभासद'} लॉगिन आयडी (${newUsername.trim()}) व पासवर्ड यशस्वीरीत्या अपडेट झाला!`
        : `${targetRole === 'director' ? 'Director' : 'Member'} credentials updated!`
    });
    onCredentialsUpdated?.(targetRole, newUsername.trim());
  };

  // ==================== SHARED LOAN DEMAND SECTION (VISIBLE TO ALL: MEMBER & DIRECTOR) ====================
  const renderSharedLoanRequestsSection = () => (
    <div className="space-y-5">
      {/* Current Month Demand Count Strip (Visible to Everyone) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#002a54]/20 bg-sky-50/70 p-4">
          <div className="text-xs font-bold text-[#002a54]">
            {isMr
              ? `${formatMonthKeyMr(activeMonthKey, 'mr')} — चालू महिना कर्ज मागणी`
              : `${formatMonthKeyMr(activeMonthKey, 'en')} — Loan Requests`}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900">
              {currentMonthRequests.length}
            </span>
            <span className="text-xs font-bold text-slate-700">
              {isMr
                ? `मागण्या (${currentMonthMemberCount} सभासद)`
                : `Requests (${currentMonthMemberCount} members)`}
            </span>
          </div>
          <div className="text-xs font-mono font-bold text-emerald-800 mt-1">
            {isMr ? 'एकूण मागणी रक्कम:' : 'Total Requested:'} ₹
            {currentMonthTotalAmount.toLocaleString('en-IN')}
          </div>
        </div>

        {/* Dark Priority Count Card */}
        <div className="rounded-xl border border-slate-950 bg-slate-900 text-white p-4">
          <div className="text-xs font-bold text-amber-300">
            {isMr
              ? 'पूर्वीच्या महिन्यात कर्ज न मिळालेले (डार्क)'
              : 'No Prior-Month Loan (Dark Priority)'}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-white">
              {darkPriorityCountInCurrentMonth}
            </span>
            <span className="text-xs font-bold text-slate-200">
              {isMr ? 'सभासद (प्राधान्य यादी)' : 'Members (Priority)'}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 mt-1">
            {isMr
              ? 'यांना पूर्वीच्या महिन्यांत कर्ज मिळालेले नाही — डार्क मध्ये दाखवले'
              : 'Members with no prior-month loans are highlighted dark'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-bold text-slate-600">
            {isMr ? 'पूर्वी कर्ज मिळालेले सभासद' : 'Previous Loan Recipients'}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900">
              {priorLoanHoldersCountInCurrentMonth}
            </span>
            <span className="text-xs font-bold text-slate-600">
              {isMr ? 'सभासद' : 'Members'}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {isMr
              ? 'यांनी आधीच्या महिन्यांत कर्ज घेतलेले आहे'
              : 'Members who received a loan in earlier months'}
          </div>
        </div>
      </div>

      {/* Submit Loan Demand Form */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <HandCoins className="w-5 h-5 text-[#002a54]" />
              <span>
                {isMr
                  ? 'नवीन कर्ज मागणी नोंदवा (सर्वांसाठी खुला टॅब)'
                  : 'Submit Loan Demand Request (Visible to All)'}
              </span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {isMr
                ? 'चालू महिन्यामध्ये ज्यांना कर्ज हवे आहे त्यांची मागणी येथे नोंदवा. चालू महिन्याची एकूण कर्ज मागणी संख्या व यादी सर्वांना दिसेल.'
                : 'Register your loan demand for the month. Everyone can see how many members requested loans this month.'}
            </p>
          </div>
        </div>

        {loanReqConfirmation && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{loanReqConfirmation}</span>
          </div>
        )}

        {loanReqError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold"
          >
            {loanReqError}
          </div>
        )}

        <form onSubmit={handleLoanRequestSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isMr ? 'सभासदाचे नाव निवडा' : 'Select Member'}
              </label>
              <select
                value={loanReqMemberId}
                onChange={e => setLoanReqMemberId(e.target.value)}
                required
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
              >
                {members.map(m => {
                  const prior = getMemberPriorLoanHistory(
                    m.id,
                    loanReqMonthKey,
                    loans,
                    transactions
                  );
                  return (
                    <option key={m.id} value={m.id}>
                      {m.memberNo}. {m.name} ({m.accountNumber}) —{' '}
                      {!prior.hadLoanInPreviousMonths
                        ? isMr
                          ? '★ पूर्वी कर्ज नाही (प्राधान्य)'
                          : '★ No Prior Loan'
                        : isMr
                        ? `पूर्वी कर्ज (${formatMonthKeyMr(prior.lastPriorLoanMonthKey || '', 'mr')})`
                        : `Prior Loan (${prior.lastPriorLoanMonthKey})`}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isMr ? 'मागणी रक्कम (₹)' : 'Requested Amount (₹)'}
              </label>
              <input
                type="number"
                min="100"
                step="100"
                required
                value={loanReqAmount}
                onChange={e => setLoanReqAmount(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isMr ? 'मागणीचा महिना' : 'Demand Month'}
              </label>
              <input
                type="month"
                required
                value={loanReqMonthKey}
                onChange={e => setLoanReqMonthKey(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isMr ? 'मागणी दिनांक' : 'Request Date'}
              </label>
              <input
                type="date"
                required
                value={loanReqDate}
                onChange={e => setLoanReqDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isMr ? 'कर्ज मागणीचे कारण' : 'Purpose of Loan'}
              </label>
              <input
                type="text"
                value={loanReqPurpose}
                onChange={e => setLoanReqPurpose(e.target.value)}
                placeholder={isMr ? 'उदा. शेती, व्यवसाय, घरगुती गरज...' : 'e.g. Farming, Business...'}
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#002a54]"
              />
            </div>

            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 bg-[#002a54] hover:bg-[#083b6e] text-white text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{isMr ? 'कर्ज मागणी नोंदवा' : 'Submit Loan Request'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Shared Loan Requests Registry (Dark vs Light) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {isMr
                ? `कर्ज मागणी यादी — ${loanMonthScope === 'current_month' ? formatMonthKeyMr(activeMonthKey, 'mr') : 'सर्व महिने'} (${enrichedLoanRequests.length})`
                : `Loan Requests Registry (${enrichedLoanRequests.length})`}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {isMr
                ? 'ज्या सभासदांना पूर्वीच्या महिन्यांत कर्ज मिळालेले नाही त्यांची नोंद गडद (डार्क) रंगात ठळकपणे दिसते.'
                : 'Members who did not receive a loan in earlier months appear highlighted in dark.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setLoanMonthScope('current_month')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                  loanMonthScope === 'current_month'
                    ? 'bg-[#002a54] text-white'
                    : 'text-slate-700'
                }`}
              >
                {isMr ? `चालू महिना (${currentMonthRequests.length})` : `This Month (${currentMonthRequests.length})`}
              </button>
              <button
                type="button"
                onClick={() => setLoanMonthScope('all')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                  loanMonthScope === 'all'
                    ? 'bg-[#002a54] text-white'
                    : 'text-slate-700'
                }`}
              >
                {isMr ? `सर्व (${loanRequests.length})` : `All (${loanRequests.length})`}
              </button>
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              {(
                [
                  { id: 'all', mr: 'सर्व', en: 'All' },
                  { id: 'pending', mr: 'प्रलंबित', en: 'Pending' },
                  { id: 'approved', mr: 'मंजूर', en: 'Approved' },
                  { id: 'rejected', mr: 'नाकारले', en: 'Rejected' }
                ] as const
              ).map(st => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setLoanStatusFilter(st.id)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                    loanStatusFilter === st.id
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  {isMr ? st.mr : st.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {enrichedLoanRequests.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
            {isMr
              ? `${loanMonthScope === 'current_month' ? formatMonthKeyMr(activeMonthKey, 'mr') + ' मध्ये ' : ''}अद्याप कोणतीही कर्ज मागणी नोंदवलेली नाही.`
              : 'No loan requests recorded for this filter.'}
          </div>
        ) : (
          <div className="space-y-3">
            {enrichedLoanRequests.map(({ req, prior, highlightDark }) => {
              const draftNote =
                loanNoteDrafts[req.id] !== undefined
                  ? loanNoteDrafts[req.id]
                  : req.directorNote || '';

              return (
                <div
                  key={req.id}
                  data-prior-loan={highlightDark ? 'none-dark' : 'had-prior'}
                  className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                    highlightDark
                      ? 'bg-slate-900 text-white border-slate-950 shadow-sm'
                      : 'bg-white text-slate-900 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-extrabold ${
                            highlightDark ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {req.memberLabel}
                        </span>

                        {highlightDark ? (
                          <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                            {isMr
                              ? '★ पूर्वीच्या महिन्यात कर्ज मिळालेले नाही (डार्क · प्राधान्य)'
                              : '★ No Loan in Previous Months (Dark Priority)'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold">
                            {isMr
                              ? `पूर्वी कर्ज मिळाले आहे (${formatMonthKeyMr(prior.lastPriorLoanMonthKey || '', 'mr')} · ₹${(prior.lastPriorLoanAmount || 0).toLocaleString('en-IN')})`
                              : `Previous Loan (${prior.lastPriorLoanMonthKey})`}
                          </span>
                        )}
                      </div>

                      <div
                        className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${
                          highlightDark ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        <span className="font-mono font-bold">
                          {formatMonthKeyMr(req.monthKey, lang)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{req.requestedDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isMr ? 'कारण:' : 'Purpose:'}{' '}
                          <strong className={highlightDark ? 'text-white' : 'text-slate-800'}>
                            {req.purpose}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div
                          className={`text-base sm:text-lg font-extrabold font-mono tabular-nums ${
                            highlightDark ? 'text-emerald-300' : 'text-[#002a54]'
                          }`}
                        >
                          ₹{req.requestedAmount.toLocaleString('en-IN')}
                        </div>
                        <div className="mt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded ${
                              req.status === 'approved'
                                ? highlightDark
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : req.status === 'rejected'
                                ? highlightDark
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                                  : 'bg-rose-50 text-rose-800 border border-rose-200'
                                : highlightDark
                                ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {req.status === 'approved'
                              ? isMr
                                ? 'मंजूर ✓'
                                : 'Approved'
                              : req.status === 'rejected'
                              ? isMr
                                ? 'नाकारले'
                                : 'Rejected'
                              : isMr
                              ? 'प्रलंबित'
                              : 'Pending'}
                          </span>
                        </div>
                      </div>

                      {isDirector && onDeleteLoanRequest && (
                        <button
                          type="button"
                          onClick={() => onDeleteLoanRequest(req.id)}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            highlightDark
                              ? 'text-slate-400 hover:text-rose-300 hover:bg-white/10'
                              : 'text-slate-400 hover:text-rose-700 hover:bg-slate-100'
                          }`}
                          title={isMr ? 'मागणी हटवा' : 'Delete Request'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {req.directorNote && req.status !== 'pending' && (
                    <div
                      className={`text-xs rounded-lg px-3 py-1.5 ${
                        highlightDark
                          ? 'bg-white/10 text-slate-200'
                          : 'bg-slate-50 text-slate-700 border border-slate-200'
                      }`}
                    >
                      <span className="font-bold">
                        {isMr ? 'संचालक शेरा:' : 'Director Note:'}
                      </span>{' '}
                      {req.directorNote}
                    </div>
                  )}

                  {/* Director Action Controls */}
                  {isDirector && req.status === 'pending' && (
                    <div
                      className={`flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t ${
                        highlightDark ? 'border-slate-700' : 'border-slate-100'
                      }`}
                    >
                      <input
                        type="text"
                        value={draftNote}
                        onChange={e =>
                          setLoanNoteDrafts(prev => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder={
                          isMr ? 'संचालक शेरा (ऐच्छिक)...' : 'Director note (optional)...'
                        }
                        className={`flex-1 px-3 py-1.5 text-xs rounded-lg border focus:outline-none ${
                          highlightDark
                            ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400 focus:border-amber-300'
                            : 'bg-white border-slate-300 text-slate-900 focus:border-[#002a54]'
                        }`}
                      />
                      {onApproveAndDisburseLoanRequest && (
                        <button
                          type="button"
                          onClick={() => onApproveAndDisburseLoanRequest(req)}
                          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          <HandCoins className="w-3.5 h-3.5" />
                          <span>{isMr ? 'मंजूर व कर्ज वाटप करा' : 'Approve & Issue Loan'}</span>
                        </button>
                      )}
                      {onUpdateLoanRequestStatus && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateLoanRequestStatus(req.id, 'approved', draftNote.trim())
                            }
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#002a54] hover:bg-[#083b6e] text-white text-xs font-bold whitespace-nowrap cursor-pointer border border-white/15"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isMr ? 'मंजूर करा' : 'Approve'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateLoanRequestStatus(req.id, 'rejected', draftNote.trim())
                            }
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 text-xs font-bold whitespace-nowrap cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{isMr ? 'नाकारा' : 'Reject'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  // ==================== MEMBER VIEW ====================
  // Strictly enforces: Loan Requests tab is visible to ALL; Issues & Installment lists are NEVER shown to Member
  if (!isDirector) {
    return (
      <div className="space-y-5">
        {/* Top 3-Tab Switcher for Member: Loan Request (Public) | Paid Installment (Private) | Issue (Private) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-2 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMemberTabMode('loan_request');
              setSubmitError(null);
              setSubmittedConfirmation(null);
            }}
            className={`px-3 py-2.5 text-xs font-extrabold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              memberTabMode === 'loan_request'
                ? 'bg-[#002a54] text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <HandCoins className="w-4 h-4 shrink-0" />
            <span>
              {isMr
                ? `कर्ज मागणी (${currentMonthRequests.length})`
                : `Loan Requests (${currentMonthRequests.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMemberTabMode('installment_claim');
              if (!selectedMemberId && members[0]?.id) {
                setSelectedMemberId(members[0].id);
              }
              setSubmitError(null);
              setSubmittedConfirmation(null);
            }}
            className={`px-3 py-2.5 text-xs font-extrabold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              memberTabMode === 'installment_claim'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <IndianRupee className="w-4 h-4 shrink-0" />
            <span>{isMr ? 'भरलेला हप्ता माहिती नोंदवा' : 'Report Paid Installment'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMemberTabMode('issue');
              setSubmitError(null);
              setSubmittedConfirmation(null);
            }}
            className={`px-3 py-2.5 text-xs font-extrabold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              memberTabMode === 'issue'
                ? 'bg-[#002a54] text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4 shrink-0" />
            <span>{isMr ? 'अडचण / सूचना पाठवा' : 'Send Issue / Suggestion'}</span>
          </button>
        </div>

        {memberTabMode === 'loan_request' ? (
          renderSharedLoanRequestsSection()
        ) : (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 max-w-2xl mx-auto space-y-5">
            <div className="space-y-1 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {isMr
                    ? 'गोपनीय सभासद विभाग — अडचण व भरलेला हप्ता नोंदणी (फक्त संचालकांसाठी)'
                    : 'Confidential Member Desk — Issues & Paid Installment Claims (Director Eyes Only)'}
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                {memberTabMode === 'installment_claim' ? (
                  <IndianRupee className="w-5 h-5 text-emerald-700" />
                ) : (
                  <MessageSquarePlus className="w-5 h-5 text-[#002a54]" />
                )}
                <span>
                  {memberTabMode === 'installment_claim'
                    ? isMr
                      ? 'भरलेल्या हप्त्याची माहिती नोंदवा'
                      : 'Submit Paid Installment Details'
                    : isMr
                    ? 'तुमची अडचण किंवा सूचना कळवा'
                    : 'Submit an Issue or Suggestion'}
                </span>
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isMr
                  ? 'तुम्ही भरलेल्या हप्त्याची माहिती किंवा कोणतीही अडचण येथे पाठवू शकता. ही माहिती गोपनीय असून फक्त संचालक यांनाच दिसेल.'
                  : 'Submit paid installment details or report any concern. All submissions are confidential and visible only to the Director.'}
              </p>
            </div>

            {submittedConfirmation && (
              <div
                role="status"
                className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{submittedConfirmation}</span>
              </div>
            )}

            {submitError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold"
              >
                {submitError}
              </div>
            )}

            <form onSubmit={handleMemberSubmit} className="space-y-4">
              {memberTabMode === 'installment_claim' ? (
                <>
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-[#002a54] font-semibold leading-relaxed">
                    {isMr
                      ? 'टीप: ही माहिती बरोबर आहे की नाही ते ठरवण्याचे अधिकार संचालक यांना आहेत. संचालकांनी "बरोबर" असे नोंदवल्यावरच तो व्यवहार तुमच्या नावाने पासबुकमध्ये जमा केला जाईल.'
                      : 'Note: The Director verifies whether your submitted installment is accurate. Once marked approved by the Director, the transaction is posted under your name.'}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'सभासदाचे नाव निवडा (आवश्यक)' : 'Select Member (Required)'}
                      </label>
                      <select
                        value={selectedMemberId}
                        onChange={e => setSelectedMemberId(e.target.value)}
                        required
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      >
                        {members.map(m => (
                          <option key={m.id} value={m.id}>
                            {m.memberNo}. {m.name} ({m.accountNumber})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'हप्त्याचा प्रकार' : 'Installment Type'}
                      </label>
                      <select
                        value={claimKind}
                        onChange={e => {
                          const nextKind = e.target.value as BachatGatClaimKind;
                          setClaimKind(nextKind);
                          if (
                            nextKind === 'share_deposit' &&
                            (!claimAmount || Number(claimAmount) <= 0)
                          ) {
                            setClaimAmount(String(defaultMonthlyShareAmount));
                          }
                        }}
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      >
                        <option value="share_deposit">
                          {isMr
                            ? `मासिक शेअर्स हप्ता (₹${defaultMonthlyShareAmount.toLocaleString('en-IN')})`
                            : `Monthly Share (₹${defaultMonthlyShareAmount.toLocaleString('en-IN')})`}
                        </option>
                        <option value="loan_repayment">
                          {isMr ? 'कर्ज हप्ता / व्याज परतफेड' : 'Loan Repayment / Interest'}
                        </option>
                        <option value="lump_sum">
                          {isMr ? 'एकत्रित रक्कम (शेअर + कर्ज)' : 'Lump-Sum (Share + Loan)'}
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'भरलेली रक्कम (₹)' : 'Amount Paid (₹)'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={claimAmount}
                        onChange={e => setClaimAmount(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'हप्त्याचा महिना' : 'Installment Month'}
                      </label>
                      <input
                        type="month"
                        required
                        value={claimMonthKey}
                        onChange={e => setClaimMonthKey(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'भरणा दिनांक' : 'Payment Date'}
                      </label>
                      <input
                        type="date"
                        required
                        value={claimDate}
                        onChange={e => setClaimDate(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'भरणा माध्यम' : 'Payment Mode'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setClaimPaymentMode('bank')}
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                            claimPaymentMode === 'bank'
                              ? 'bg-[#002a54] text-white border-[#002a54]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {isMr ? 'बँक / UPI' : 'Bank / UPI'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setClaimPaymentMode('cash')}
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                            claimPaymentMode === 'cash'
                              ? 'bg-[#002a54] text-white border-[#002a54]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {isMr ? 'रोख (Cash)' : 'Cash'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'UTR / पावती क्र. (ऐच्छिक)' : 'UTR / Receipt No. (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={claimRefNo}
                        onChange={e => setClaimRefNo(e.target.value)}
                        placeholder={
                          isMr ? 'उदा. UPI 4321... किंवा पावती क्र.' : 'e.g. UPI Ref / Receipt No.'
                        }
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'अतिरिक्त टीप (ऐच्छिक)' : 'Notes (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={message}
                        onChange={e => setMessage(e.target.value)}
                        placeholder={isMr ? 'उदा. गुगल पे / बँक खात्यातून पाठवले...' : 'e.g. Paid via GPay...'}
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#002a54]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {isMr
                        ? 'संचालक पडताळणीसाठी हप्ता माहिती पाठवा'
                        : 'Submit Installment for Verification'}
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'तुमचे नाव / सभासद निवडा' : 'Select Your Name / Member'}
                      </label>
                      <select
                        value={selectedMemberId}
                        onChange={e => setSelectedMemberId(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      >
                        <option value="">
                          {isMr ? 'नाव न सांगता (निनावी पाठवा)' : 'Submit Anonymously'}
                        </option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>
                            {m.memberNo}. {m.name} ({m.accountNumber})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isMr ? 'अडचणीचा विषय / प्रकार' : 'Issue Category'}
                      </label>
                      <select
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                      >
                        {ISSUE_CATEGORIES_MR.map(cat => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {isMr ? 'अडचण / सूचना सविस्तर लिहा' : 'Describe Your Issue / Suggestion'}
                    </label>
                    <textarea
                      rows={4}
                      value={message}
                      onChange={e => {
                        setMessage(e.target.value);
                        if (submitError) setSubmitError(null);
                      }}
                      placeholder={
                        isMr
                          ? 'उदा. माझा पासबुकमधील व्यवहार तपासावा किंवा मला नवीन माहिती हवी आहे...'
                          : 'Write details of your issue or suggestion...'
                      }
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#002a54]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#002a54] hover:bg-[#083b6e] text-white text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isMr ? 'संचालकांना अडचण पाठवा' : 'Send Confidentially to Director'}</span>
                  </button>
                </>
              )}
            </form>
          </section>
        )}
      </div>
    );
  }

  // ==================== DIRECTOR VIEW ====================
  const pendingCount = issues.filter(i => i.status === 'pending').length;
  const claimsCount = issues.filter(i => i.submissionType === 'installment_claim').length;
  const doneCount = issues.filter(i => i.status !== 'pending').length;

  const filteredIssues = issues.filter(i => {
    if (statusFilter === 'pending') return i.status === 'pending';
    if (statusFilter === 'claims') return i.submissionType === 'installment_claim';
    if (statusFilter === 'done') return i.status !== 'pending';
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Top 2-Tab Switcher for Director: Loan Demand (Visible to All) vs Confidential Issues & Installments */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setDirectorTabMode('loan_requests')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            directorTabMode === 'loan_requests'
              ? 'bg-[#002a54] text-white shadow-xs'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <HandCoins className="w-4 h-4 shrink-0" />
          <span>
            {isMr
              ? `कर्ज मागणी (${currentMonthRequests.length} · डार्क प्राधान्य: ${darkPriorityCountInCurrentMonth})`
              : `Loan Requests (${currentMonthRequests.length})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDirectorTabMode('issues_inbox')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            directorTabMode === 'issues_inbox'
              ? 'bg-[#002a54] text-white shadow-xs'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {isMr
              ? `अडचणी व हप्ता पडताळणी (${pendingCount} प्रलंबित)`
              : `Issues & Verification (${pendingCount} Pending)`}
          </span>
        </button>
      </div>

      {directorTabMode === 'loan_requests' ? (
        renderSharedLoanRequestsSection()
      ) : (
        <>
          {/* Director-Only Member Issues & Paid Installment Verification Inbox */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#002a54]" />
                  <span>
                    {isMr
                      ? 'सभासद अडचणी व भरलेल्या हप्त्यांची पडताळणी (फक्त संचालकांसाठी)'
                      : 'Member Issues & Paid Installment Verification (Director Only)'}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isMr
                    ? 'सभासदांनी भरलेल्या हप्त्याची माहिती तपासून "बरोबर" ठरवल्यास तो व्यवहार आपोआप त्या सभासदाच्या नावाने जमा होईल.'
                    : 'Review member-submitted installment details. Marking Approved posts the transaction under that member.'}
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200 self-start sm:self-auto">
                {(
                  [
                    { id: 'all', mr: `सर्व (${issues.length})`, en: `All (${issues.length})` },
                    { id: 'pending', mr: `पडताळणी / प्रलंबित (${pendingCount})`, en: `Pending (${pendingCount})` },
                    { id: 'claims', mr: `हप्ता नोंदी (${claimsCount})`, en: `Installments (${claimsCount})` },
                    { id: 'done', mr: `पूर्ण (${doneCount})`, en: `Completed (${doneCount})` }
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                      statusFilter === tab.id
                        ? 'bg-[#002a54] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isMr ? tab.mr : tab.en}
                  </button>
                ))}
              </div>
            </div>

            {filteredIssues.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {isMr
                  ? 'या गटात सध्या कोणतीही सभासद अडचण किंवा हप्ता नोंद नाही.'
                  : 'No member issues or installment claims in this filter.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {filteredIssues.map(issue => {
                  const isClaim =
                    issue.submissionType === 'installment_claim' && !!issue.installmentClaim;
                  const claim = issue.installmentClaim;
                  const isPending = issue.status === 'pending';
                  const isApproved = issue.status === 'approved';
                  const isRejected = issue.status === 'rejected';
                  const isResolved = issue.status === 'resolved';

                  const draftNote =
                    noteDrafts[issue.id] !== undefined
                      ? noteDrafts[issue.id]
                      : issue.directorNote || '';

                  return (
                    <div key={issue.id} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {isClaim && (
                            <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-[#002a54] font-extrabold text-[10px]">
                              {isMr ? 'हप्ता नोंद' : 'Installment Claim'}
                            </span>
                          )}
                          <span className="font-extrabold text-slate-900">{issue.memberLabel}</span>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="font-semibold text-[#002a54]">{issue.category}</span>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {new Date(issue.createdAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN')}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                              isApproved || isResolved
                                ? 'text-emerald-700'
                                : isRejected
                                ? 'text-rose-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {isApproved || isResolved ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : isRejected ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isApproved
                                ? isMr
                                  ? 'बरोबर · व्यवहार नोंदवला ✓'
                                  : 'Approved & Posted'
                                : isRejected
                                ? isMr
                                  ? 'चुकीचे आहे · नाकारले'
                                  : 'Rejected'
                                : isResolved
                                ? isMr
                                  ? 'सोडवले'
                                  : 'Resolved'
                                : isMr
                                ? 'पडताळणी / प्रलंबित'
                                : 'Pending'}
                            </span>
                          </span>

                          {onDeleteIssue && (
                            <button
                              type="button"
                              onClick={() => onDeleteIssue(issue.id)}
                              className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"
                              title={isMr ? 'नोंद हटवा' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Structured Installment Claim Card */}
                      {isClaim && claim && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                            <div>
                              <div className="text-[10px] font-bold text-slate-500">
                                {isMr ? 'रक्कम' : 'Amount'}
                              </div>
                              <div className="font-mono font-extrabold text-emerald-800 text-sm">
                                ₹{claim.amount.toLocaleString('en-IN')}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-500">
                                {isMr ? 'प्रकार' : 'Type'}
                              </div>
                              <div className="font-bold text-slate-900">
                                {getClaimKindLabel(claim.kind)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-500">
                                {isMr ? 'हप्त्याचा महिना' : 'Month'}
                              </div>
                              <div className="font-mono font-bold text-slate-800">
                                {formatMonthKeyMr(claim.monthKey, lang)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-500">
                                {isMr ? 'भरणा दिनांक' : 'Payment Date'}
                              </div>
                              <div className="font-mono font-bold text-slate-800">
                                {claim.paymentDate}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-500">
                                {isMr ? 'माध्यम / संदर्भ' : 'Mode / Ref'}
                              </div>
                              <div className="font-bold text-slate-800">
                                {claim.paymentMode === 'cash'
                                  ? isMr ? 'रोख' : 'Cash'
                                  : isMr ? 'बँक / UPI' : 'Bank / UPI'}
                                {claim.referenceNo && (
                                  <span className="block text-[10px] font-mono text-[#002a54]">
                                    #{claim.referenceNo}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {issue.message && (
                            <div className="text-xs text-slate-700 border-t border-slate-200 pt-1.5">
                              <span className="font-bold text-slate-600">
                                {isMr ? 'सभासद टीप:' : 'Member Note:'}{' '}
                              </span>
                              {issue.message}
                            </div>
                          )}

                          {isApproved && issue.approvedTxnNote && (
                            <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                              ✓ {isMr ? 'खातेवही नोंद:' : 'Ledger Entry:'} {issue.approvedTxnNote}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Standard Issue Body */}
                      {!isClaim && (
                        <p className="text-xs sm:text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                          {issue.message}
                        </p>
                      )}

                      {/* Director Action Controls */}
                      {isClaim ? (
                        isPending ? (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={draftNote}
                              onChange={e =>
                                setNoteDrafts(prev => ({ ...prev, [issue.id]: e.target.value }))
                              }
                              placeholder={
                                isMr
                                  ? 'संचालक तपासणी टीप (ऐच्छिक)...'
                                  : 'Director verification note (optional)...'
                              }
                              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#002a54]"
                            />
                            {onApproveInstallmentClaim && (
                              <button
                                type="button"
                                onClick={() => onApproveInstallmentClaim(issue, draftNote.trim())}
                                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>
                                  {isMr
                                    ? 'बरोबर आहे (व्यवहार नोंदवा)'
                                    : 'Approve & Post Txn'}
                                </span>
                              </button>
                            )}
                            {onRejectInstallmentClaim && (
                              <button
                                type="button"
                                onClick={() => onRejectInstallmentClaim(issue.id, draftNote.trim())}
                                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold whitespace-nowrap cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>{isMr ? 'चुकीचे आहे (नाकारा)' : 'Reject'}</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          issue.directorNote && (
                            <div className="text-[11px] text-slate-600">
                              <span className="font-bold">
                                {isMr ? 'संचालक शेरा:' : 'Director Note:'}
                              </span>{' '}
                              {issue.directorNote}
                            </div>
                          )
                        )
                      ) : (
                        onUpdateIssueStatus && (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={draftNote}
                              onChange={e =>
                                setNoteDrafts(prev => ({ ...prev, [issue.id]: e.target.value }))
                              }
                              placeholder={
                                isMr
                                  ? 'संचालक कार्यवाही नोंद (ऐच्छिक)...'
                                  : 'Director resolution note (optional)...'
                              }
                              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#002a54]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateIssueStatus(
                                  issue.id,
                                  isResolved ? 'pending' : 'resolved',
                                  draftNote.trim()
                                )
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                                isResolved
                                  ? 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                                  : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                              }`}
                            >
                              {isResolved
                                ? isMr ? 'पुन्हा प्रलंबित करा' : 'Reopen'
                                : isMr ? 'सोडवले म्हणून चिन्हांकित करा' : 'Mark Resolved'}
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Two-Role Credential Settings for Bachat Gat (Director Only) */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <KeyRound className="w-5 h-5 text-[#002a54]" />
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {isMr
                    ? 'बचत गट दोन लॉगिन व पासवर्ड व्यवस्थापन'
                    : 'Bachat Gat Two-Role Login & Password Settings'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isMr
                    ? 'संचालक लॉगिन (पूर्ण बदल अधिकार) आणि सभासद लॉगिन (फक्त पाहणे) यांचे आयडी व पासवर्ड स्वतंत्रपणे बदला.'
                    : 'Manage separate Login IDs and Passwords for Director and Member roles.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Director Credentials Form */}
              <form
                onSubmit={e => handleSaveRoleCredentials('director', e)}
                className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/60"
              >
                <div className="text-xs font-extrabold text-[#002a54]">
                  {isMr ? '१. संचालक लॉगिन व पासवर्ड (पूर्ण अपडेट अधिकार)' : '1. Director Login & Password'}
                </div>
                {credFeedback?.role === 'director' && (
                  <div
                    className={`p-2.5 rounded-lg text-xs font-semibold border ${
                      credFeedback.type === 'error'
                        ? 'bg-rose-50 text-rose-900 border-rose-200'
                        : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    }`}
                  >
                    {credFeedback.text}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isMr ? 'संचालक आयडी' : 'Director ID'}
                    </label>
                    <input
                      type="text"
                      value={dirUserInput}
                      onChange={e => setDirUserInput(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isMr ? 'नवीन पासवर्ड' : 'New Password'}
                    </label>
                    <input
                      type="password"
                      value={dirPassInput}
                      onChange={e => setDirPassInput(e.target.value)}
                      placeholder={isMr ? 'किमान ४ अक्षरे' : 'Min 4 chars'}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-[#002a54] hover:bg-[#083b6e] text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  {isMr ? 'संचालक लॉगिन सेव्ह करा' : 'Update Director Login'}
                </button>
              </form>

              {/* Member Credentials Form */}
              <form
                onSubmit={e => handleSaveRoleCredentials('member', e)}
                className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/60"
              >
                <div className="text-xs font-extrabold text-emerald-800">
                  {isMr ? '२. सभासद लॉगिन व पासवर्ड (फक्त पाहण्यासाठी)' : '2. Member Login & Password (View Only)'}
                </div>
                {credFeedback?.role === 'member' && (
                  <div
                    className={`p-2.5 rounded-lg text-xs font-semibold border ${
                      credFeedback.type === 'error'
                        ? 'bg-rose-50 text-rose-900 border-rose-200'
                        : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    }`}
                  >
                    {credFeedback.text}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isMr ? 'सभासद आयडी' : 'Member ID'}
                    </label>
                    <input
                      type="text"
                      value={memUserInput}
                      onChange={e => setMemUserInput(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isMr ? 'नवीन पासवर्ड' : 'New Password'}
                    </label>
                    <input
                      type="password"
                      value={memPassInput}
                      onChange={e => setMemPassInput(e.target.value)}
                      placeholder={isMr ? 'किमान ४ अक्षरे' : 'Min 4 chars'}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#002a54]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  {isMr ? 'सभासद लॉगिन सेव्ह करा' : 'Update Member Login'}
                </button>
              </form>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
