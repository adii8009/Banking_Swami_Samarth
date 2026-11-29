import {
  BachatGatConfig,
  BachatGatEntrySource,
  BachatGatFd,
  BachatGatLoan,
  BachatGatMember,
  BachatGatState,
  BachatGatTransaction,
  ConsolidatedBachatGatSummary,
  MemberFinancialSummary
} from '../types/bachatGat';

export const STORAGE_KEY_BACHAT_GAT_V1 = 'swami_samarth_bachat_gat_v1';
export const GROUP_FD_HOLDER_ID = 'GROUP_FD';
export const GROUP_ACCOUNT_HOLDER_ID = 'GROUP_ACCOUNT';

export const DEFAULT_BACHAT_GAT_CONFIG: BachatGatConfig = {
  groupName: 'Swami Vivekanand Bachat Gat Tuljapur',
  bankAccountNumber: '145410 4000 158879',
  ifscCode: 'IBKL0001454',
  bankNameBranch: 'IDBI Bank Tuljapur',
  totalMembersTarget: 50,
  monthlyShareAmount: 2000,
  loanMonthlyInterestRatePct: 1, // १% मासिक व्याज दर
  fdAnnualInterestRatePct: 10    // १०% वार्षिक व्याज दर
};

export function getCurrentMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPreviousMonthKey(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getNextMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  const d = new Date(y, m, 1); // m is 1-based, so JS Date(y, m, 1) is next month!
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getLastDayOfMonthIso(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return getTodayIsoDate();
  const lastDay = new Date(y, m, 0).getDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

export function formatMonthKeyMr(monthKey: string, lang: 'mr' | 'en' = 'mr'): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return monthKey;
  const namesMr = [
    'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
    'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'
  ];
  const namesEn = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  return `${lang === 'mr' ? namesMr[m - 1] : namesEn[m - 1]} ${y}`;
}

export function formatDefaultAccountNo(memberNo: number): string {
  return `BG-${1000 + Math.max(1, Number(memberNo) || 1)}`;
}

export function normalizeMembersWithAccountNumbers(
  members: BachatGatMember[]
): BachatGatMember[] {
  const used = new Set<string>();
  return members.map((m, idx) => {
    const memberNo = Number(m.memberNo) || idx + 1;
    let candidate = (m.accountNumber || '').trim();
    if (!candidate || used.has(candidate.toLowerCase())) {
      candidate = formatDefaultAccountNo(memberNo);
    }
    let counter = 1;
    while (used.has(candidate.toLowerCase())) {
      candidate = `${formatDefaultAccountNo(memberNo)}-${counter++}`;
    }
    used.add(candidate.toLowerCase());
    return {
      ...m,
      memberNo,
      accountNumber: candidate
    };
  });
}

export function createInitial50Members(count: number = 50): BachatGatMember[] {
  const list: BachatGatMember[] = [];
  for (let i = 1; i <= count; i++) {
    const padded = String(i).padStart(2, '0');
    list.push({
      id: `BG-${padded}`,
      memberNo: i,
      accountNumber: formatDefaultAccountNo(i),
      name: `सभासद ${i}`,
      mobile: '',
      active: true
    });
  }
  return list;
}

export function createInitialBachatGatState(): BachatGatState {
  return {
    config: { ...DEFAULT_BACHAT_GAT_CONFIG },
    members: createInitial50Members(50),
    loans: [],
    fds: [],
    transactions: []
  };
}

export function loadBachatGatState(): BachatGatState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BACHAT_GAT_V1);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.members)) {
        const rawMembers: BachatGatMember[] =
          parsed.members.length > 0 ? parsed.members : createInitial50Members(50);
        const savedConfig = parsed.config || {};
        const migratedGroupName =
          !savedConfig.groupName || savedConfig.groupName === 'बचत गट खातेवही'
            ? DEFAULT_BACHAT_GAT_CONFIG.groupName
            : savedConfig.groupName;
        return {
          config: {
            ...DEFAULT_BACHAT_GAT_CONFIG,
            ...savedConfig,
            groupName: migratedGroupName,
            bankAccountNumber:
              savedConfig.bankAccountNumber || DEFAULT_BACHAT_GAT_CONFIG.bankAccountNumber,
            ifscCode: savedConfig.ifscCode || DEFAULT_BACHAT_GAT_CONFIG.ifscCode,
            bankNameBranch:
              savedConfig.bankNameBranch || DEFAULT_BACHAT_GAT_CONFIG.bankNameBranch
          },
          members: normalizeMembersWithAccountNumbers(rawMembers),
          loans: Array.isArray(parsed.loans) ? parsed.loans : [],
          fds: Array.isArray(parsed.fds) ? parsed.fds : [],
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
        };
      }
    }
  } catch (err) {
    console.error('Failed to load Bachat Gat state', err);
  }
  return createInitialBachatGatState();
}

export function saveBachatGatState(state: BachatGatState): void {
  try {
    localStorage.setItem(STORAGE_KEY_BACHAT_GAT_V1, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save Bachat Gat state', err);
  }
}

/**
 * 1% monthly loan interest on outstanding principal
 */
export function calcMonthlyLoanInterest(
  outstandingPrincipal: number,
  monthlyRatePct: number = 1
): number {
  if (outstandingPrincipal <= 0 || monthlyRatePct <= 0) return 0;
  return Math.round(outstandingPrincipal * (monthlyRatePct / 100) * 100) / 100;
}

/**
 * 10% annual FD interest calculation (annual, monthly, accrued to date, maturity)
 */
export function calcFdInterestDetails(
  principal: number,
  annualRatePct: number = 10,
  startDateIso: string,
  tenureMonths: number = 12,
  asOfDate: Date = new Date()
): {
  annualInterest: number;
  monthlyInterest: number;
  daysElapsed: number;
  accruedInterest: number;
  maturityInterest: number;
  maturityValue: number;
} {
  const safePrincipal = Math.max(0, Number(principal) || 0);
  const safeRate = Math.max(0, Number(annualRatePct) || 0);
  const safeTenure = Math.max(1, Number(tenureMonths) || 12);

  const annualInterest = Math.round(safePrincipal * (safeRate / 100) * 100) / 100;
  const monthlyInterest = Math.round((annualInterest / 12) * 100) / 100;
  const maturityInterest = Math.round(safePrincipal * (safeRate / 100) * (safeTenure / 12));
  const maturityValue = Math.round(safePrincipal + maturityInterest);

  let daysElapsed = 0;
  if (startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(startDateIso)) {
    const [y, m, d] = startDateIso.split('-').map(Number);
    const startMs = new Date(y, m - 1, d).getTime();
    const asOfMs = new Date(asOfDate.getFullYear(), asOfDate.getMonth(), asOfDate.getDate()).getTime();
    if (asOfMs > startMs) {
      daysElapsed = Math.floor((asOfMs - startMs) / (24 * 60 * 60 * 1000));
    }
  }

  const accruedInterest = Math.round(safePrincipal * (safeRate / 100) * (daysElapsed / 365));

  return {
    annualInterest,
    monthlyInterest,
    daysElapsed,
    accruedInterest,
    maturityInterest,
    maturityValue
  };
}

export function computeMemberFinancialSummary(
  member: BachatGatMember,
  state: BachatGatState,
  selectedMonthKey: string,
  asOfDate: Date = new Date()
): MemberFinancialSummary {
  const memberTxns = state.transactions.filter(t => t.memberId === member.id);
  const shareTxns = memberTxns.filter(t => t.type === 'share_deposit');
  const totalSharesDeposited = shareTxns.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const shareMonthsSet = new Set(shareTxns.map(t => t.monthKey || t.date.slice(0, 7)));
  const selectedMonthShareTxns = shareTxns.filter(
    t => (t.monthKey || t.date.slice(0, 7)) === selectedMonthKey
  );
  const selectedMonthShareAmount = selectedMonthShareTxns.reduce(
    (s, t) => s + (Number(t.amount) || 0),
    0
  );
  const selectedMonthEntrySource: BachatGatEntrySource | undefined =
    selectedMonthShareTxns.length > 0
      ? selectedMonthShareTxns.some(t => t.entrySource === 'member_verified')
        ? 'member_verified'
        : 'director_direct'
      : undefined;

  const memberLoans = state.loans.filter(l => l.memberId === member.id);
  const activeLoans = memberLoans.filter(l => l.status === 'active' && l.outstandingPrincipal > 0);
  const activeLoanPrincipal = activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const totalLoanDisbursed = memberLoans.reduce((s, l) => s + l.principal, 0);
  const totalLoanInterestPaid = memberLoans.reduce((s, l) => s + l.interestPaidTotal, 0);
  const totalLoanPrincipalRepaid = Math.max(0, totalLoanDisbursed - activeLoanPrincipal);
  const monthlyLoanInterestDue = activeLoans.reduce(
    (s, l) => s + calcMonthlyLoanInterest(l.outstandingPrincipal, l.monthlyRatePct || state.config.loanMonthlyInterestRatePct),
    0
  );

  const memberFds = state.fds.filter(f => f.memberId === member.id);
  const activeFds = memberFds.filter(f => f.status === 'active');
  const activeFdPrincipal = activeFds.reduce((s, f) => s + f.principal, 0);
  const annualFdInterestExpected = activeFds.reduce(
    (s, f) => s + calcFdInterestDetails(f.principal, f.annualRatePct, f.startDate, f.tenureMonths, asOfDate).annualInterest,
    0
  );
  const accruedFdInterestToDate = activeFds.reduce(
    (s, f) => s + calcFdInterestDetails(f.principal, f.annualRatePct, f.startDate, f.tenureMonths, asOfDate).accruedInterest,
    0
  );

  const totalDividendReceived = memberTxns
    .filter(t => t.type === 'dividend_payout')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);

  return {
    member,
    totalSharesDeposited,
    shareMonthsCount: shareMonthsSet.size,
    paidSelectedMonth: selectedMonthShareAmount > 0,
    selectedMonthShareAmount,
    selectedMonthEntrySource,
    activeLoanPrincipal,
    totalLoanDisbursed,
    totalLoanPrincipalRepaid,
    totalLoanInterestPaid,
    monthlyLoanInterestDue: Math.round(monthlyLoanInterestDue * 100) / 100,
    activeFdPrincipal,
    annualFdInterestExpected: Math.round(annualFdInterestExpected * 100) / 100,
    accruedFdInterestToDate,
    totalDividendReceived: Math.round(totalDividendReceived * 100) / 100,
    txnCount: memberTxns.length
  };
}

export function computeConsolidatedSummary(
  state: BachatGatState,
  selectedMonthKey: string,
  asOfDate: Date = new Date()
): ConsolidatedBachatGatSummary {
  const activeMembers = state.members.filter(m => m.active);
  let selectedMonthPaidCount = 0;
  let selectedMonthCollectedAmount = 0;

  for (const m of activeMembers) {
    const monthAmt = state.transactions
      .filter(
        t =>
          t.memberId === m.id &&
          t.type === 'share_deposit' &&
          (t.monthKey || t.date.slice(0, 7)) === selectedMonthKey
      )
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    if (monthAmt > 0) {
      selectedMonthPaidCount += 1;
      selectedMonthCollectedAmount += monthAmt;
    }
  }

  const selectedMonthExpectedAmount = activeMembers.length * state.config.monthlyShareAmount;
  const selectedMonthPendingAmount = Math.max(0, selectedMonthExpectedAmount - selectedMonthCollectedAmount);

  const totalSharesAllTime = state.transactions
    .filter(t => t.type === 'share_deposit')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);

  const totalLoansDisbursed = state.loans.reduce((s, l) => s + l.principal, 0);
  const activeLoans = state.loans.filter(l => l.status === 'active' && l.outstandingPrincipal > 0);
  const totalLoanOutstanding = activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const totalMonthlyLoanInterestExpected =
    Math.round(
      activeLoans.reduce(
        (s, l) => s + calcMonthlyLoanInterest(l.outstandingPrincipal, l.monthlyRatePct || state.config.loanMonthlyInterestRatePct),
        0
      ) * 100
    ) / 100;
  const totalLoanInterestCollected = state.loans.reduce((s, l) => s + l.interestPaidTotal, 0);

  const activeFds = state.fds.filter(f => f.status === 'active');
  const closedFds = state.fds.filter(f => f.status === 'closed');
  const totalActiveFdPrincipal = activeFds.reduce((s, f) => s + f.principal, 0);
  const totalAnnualFdInterestExpected =
    Math.round(
      activeFds.reduce(
        (s, f) => s + calcFdInterestDetails(f.principal, f.annualRatePct, f.startDate, f.tenureMonths, asOfDate).annualInterest,
        0
      ) * 100
    ) / 100;
  const totalAccruedFdInterest = activeFds.reduce(
    (s, f) => s + calcFdInterestDetails(f.principal, f.annualRatePct, f.startDate, f.tenureMonths, asOfDate).accruedInterest,
    0
  );
  const totalFdInterestSettled = closedFds.reduce((s, f) => s + (Number(f.settledInterest) || 0), 0);

  const totalDividendPaid = state.transactions
    .filter(t => t.type === 'dividend_payout')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);

  const totalBankInterestEarned = state.transactions
    .filter(t => t.type === 'bank_interest')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);

  const totalOtherExpenses = state.transactions
    .filter(t => t.type === 'other_expense')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);

  // Net cash balance in group treasury:
  // Inflows: Shares + Loan Interest + Bank Interest + Member FD deposits
  // Outflows: Outstanding Loans + Group Bank FDs + Settled FD Interest + Annual Dividend Paid + Other Expenses
  const groupActiveFdPrincipal = activeFds
    .filter(f => f.memberId === GROUP_FD_HOLDER_ID)
    .reduce((s, f) => s + f.principal, 0);
  const memberActiveFdPrincipal = activeFds
    .filter(f => f.memberId !== GROUP_FD_HOLDER_ID)
    .reduce((s, f) => s + f.principal, 0);

  const netCashBalanceInHand = Math.round(
    (totalSharesAllTime +
      totalLoanInterestCollected +
      totalBankInterestEarned +
      memberActiveFdPrincipal -
      totalLoanOutstanding -
      groupActiveFdPrincipal -
      totalFdInterestSettled -
      totalDividendPaid -
      totalOtherExpenses) *
      100
  ) / 100;

  return {
    totalMembersCount: state.members.length,
    activeMembersCount: activeMembers.length,
    selectedMonthPaidCount,
    selectedMonthCollectedAmount,
    selectedMonthExpectedAmount,
    selectedMonthPendingAmount,
    totalSharesAllTime,
    totalLoansDisbursed,
    totalLoanOutstanding,
    totalMonthlyLoanInterestExpected,
    totalLoanInterestCollected,
    activeFdCount: activeFds.length,
    totalActiveFdPrincipal,
    totalAnnualFdInterestExpected,
    totalAccruedFdInterest,
    totalFdInterestSettled,
    totalDividendPaid: Math.round(totalDividendPaid * 100) / 100,
    totalBankInterestEarned: Math.round(totalBankInterestEarned * 100) / 100,
    totalOtherExpenses: Math.round(totalOtherExpenses * 100) / 100,
    netCashBalanceInHand
  };
}

export function generateBgId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function getMemberDisplayName(
  memberId: string,
  members: BachatGatMember[],
  lang: 'mr' | 'en' = 'mr'
): string {
  if (memberId === GROUP_FD_HOLDER_ID) {
    return lang === 'mr' ? 'बचत गट एकत्रित FD (बँक ठेव)' : 'Group Collective FD';
  }
  if (memberId === GROUP_ACCOUNT_HOLDER_ID) {
    return lang === 'mr' ? 'बचत गट मुख्य खाते (बँक / खर्च)' : 'Bachat Gat Group Account';
  }
  const found = members.find(m => m.id === memberId);
  if (!found) return memberId;
  return `${found.memberNo}. ${found.name}`;
}

export function recordMonthlyShareForMembers(
  state: BachatGatState,
  memberIds: string[],
  monthKey: string,
  dateIso: string,
  paymentMode: 'cash' | 'bank' = 'cash',
  amountOverride?: number,
  entrySource: BachatGatEntrySource = 'director_direct',
  notesOverride?: string,
  verifiedFromClaimId?: string
): BachatGatState {
  const amt = amountOverride ?? state.config.monthlyShareAmount;
  const newTxns: BachatGatTransaction[] = [];
  const nowIso = new Date().toISOString();

  for (const mId of memberIds) {
    const alreadyPaid = state.transactions.some(
      t =>
        t.memberId === mId &&
        t.type === 'share_deposit' &&
        (t.monthKey || t.date.slice(0, 7)) === monthKey
    );
    if (alreadyPaid) continue;

    newTxns.push({
      id: generateBgId('SHR'),
      date: dateIso,
      monthKey,
      memberId: mId,
      type: 'share_deposit',
      amount: amt,
      paymentMode,
      notes: notesOverride?.trim() || `${formatMonthKeyMr(monthKey, 'mr')} मासिक शेअर जमा`,
      entrySource,
      verifiedFromClaimId,
      createdAt: nowIso
    });
  }

  if (newTxns.length === 0) return state;

  return {
    ...state,
    transactions: [...newTxns, ...state.transactions]
  };
}

export type MultiMonthDiscountType = 'flat' | 'percent';
export type MultiMonthDiscountAccounting = 'full_share_with_rebate' | 'net_share_only';

export interface MultiMonthShareItem {
  monthKey: string;
  label: string;
  alreadyPaid: boolean;
  amount: number;
}

export interface MultiMonthSharePreview {
  monthsCount: number;
  amountPerMonth: number;
  startMonthKey: string;
  items: MultiMonthShareItem[];
  skippedPaidCount: number;
  grossAmount: number;
  discountType: MultiMonthDiscountType;
  discountValue: number;
  discountAmount: number;
  discountAccounting: MultiMonthDiscountAccounting;
  netPayableAmount: number;
  creditedShareTotal: number;
  totalAmount: number;
}

/**
 * Preview multi-month advance/lump-sum share deposit (e.g. 12 months × ₹2,000 = ₹24,000)
 * with optional advance-payment discount (flat ₹ or %).
 */
export function previewMultiMonthShareDeposit(
  state: BachatGatState,
  params: {
    memberId: string;
    startMonthKey: string;
    monthsCount?: number;
    amountPerMonth?: number;
    skipAlreadyPaidMonths?: boolean;
    discountType?: MultiMonthDiscountType;
    discountValue?: number;
    discountAccounting?: MultiMonthDiscountAccounting;
    lang?: 'mr' | 'en';
  }
): MultiMonthSharePreview {
  const monthsCount = Math.max(1, Math.min(36, Math.round(Number(params.monthsCount) || 12)));
  const amountPerMonth = Math.max(
    0,
    round2(params.amountPerMonth ?? state.config.monthlyShareAmount)
  );
  const skipPaid = params.skipAlreadyPaidMonths ?? true;
  const discountType: MultiMonthDiscountType = params.discountType || 'flat';
  const rawDiscountVal = Math.max(0, Number(params.discountValue) || 0);
  const discountAccounting: MultiMonthDiscountAccounting =
    params.discountAccounting || 'full_share_with_rebate';
  const lang = params.lang || 'mr';

  const paidMonthSet = new Set(
    state.transactions
      .filter(t => t.memberId === params.memberId && t.type === 'share_deposit')
      .map(t => t.monthKey || t.date.slice(0, 7))
  );

  const items: MultiMonthShareItem[] = [];
  let cursor = params.startMonthKey || getCurrentMonthKey();
  let skippedPaidCount = 0;
  let guard = 0;

  while (items.length < monthsCount && guard < 72) {
    const alreadyPaid = paidMonthSet.has(cursor);
    if (alreadyPaid && skipPaid) {
      skippedPaidCount += 1;
    } else if (!alreadyPaid) {
      items.push({
        monthKey: cursor,
        label: formatMonthKeyMr(cursor, lang),
        alreadyPaid: false,
        amount: amountPerMonth
      });
    } else {
      items.push({
        monthKey: cursor,
        label: formatMonthKeyMr(cursor, lang),
        alreadyPaid: true,
        amount: 0
      });
    }
    cursor = getNextMonthKey(cursor);
    guard += 1;
  }

  const payableIndices = items
    .map((it, idx) => (!it.alreadyPaid ? idx : -1))
    .filter(idx => idx >= 0);

  const grossAmount = round2(payableIndices.length * amountPerMonth);
  const discountAmount =
    grossAmount <= 0
      ? 0
      : discountType === 'percent'
      ? Math.min(grossAmount, round2(grossAmount * (Math.min(100, rawDiscountVal) / 100)))
      : Math.min(grossAmount, round2(rawDiscountVal));

  const netPayableAmount = Math.max(0, round2(grossAmount - discountAmount));

  // Under 'net_share_only', distribute exact netPayableAmount evenly across payable months
  if (
    discountAccounting === 'net_share_only' &&
    discountAmount > 0 &&
    payableIndices.length > 0
  ) {
    const count = payableIndices.length;
    const basePerMonth = Math.floor((netPayableAmount / count) * 100) / 100;
    let runningSum = 0;
    payableIndices.forEach((itemIdx, pos) => {
      if (pos === count - 1) {
        items[itemIdx].amount = Math.max(0, round2(netPayableAmount - runningSum));
      } else {
        items[itemIdx].amount = basePerMonth;
        runningSum = round2(runningSum + basePerMonth);
      }
    });
  }

  const creditedShareTotal = round2(items.reduce((s, it) => s + it.amount, 0));

  return {
    monthsCount,
    amountPerMonth,
    startMonthKey: params.startMonthKey,
    items,
    skippedPaidCount,
    grossAmount,
    discountType,
    discountValue: rawDiscountVal,
    discountAmount,
    discountAccounting,
    netPayableAmount,
    creditedShareTotal,
    totalAmount: netPayableAmount
  };
}

/**
 * Record multi-month lump-sum share payment (e.g. 12 months ₹24,000 at once)
 * with optional Discount support.
 */
export function recordMultiMonthShareDeposit(
  state: BachatGatState,
  params: {
    memberId: string;
    startMonthKey: string;
    monthsCount?: number;
    amountPerMonth?: number;
    date: string;
    paymentMode?: 'cash' | 'bank';
    skipAlreadyPaidMonths?: boolean;
    discountType?: MultiMonthDiscountType;
    discountValue?: number;
    discountAccounting?: MultiMonthDiscountAccounting;
    notes?: string;
  }
): { nextState: BachatGatState; preview: MultiMonthSharePreview } {
  const preview = previewMultiMonthShareDeposit(state, {
    memberId: params.memberId,
    startMonthKey: params.startMonthKey,
    monthsCount: params.monthsCount,
    amountPerMonth: params.amountPerMonth,
    skipAlreadyPaidMonths: params.skipAlreadyPaidMonths ?? true,
    discountType: params.discountType,
    discountValue: params.discountValue,
    discountAccounting: params.discountAccounting,
    lang: 'mr'
  });

  const payableItems = preview.items.filter(it => !it.alreadyPaid && it.amount > 0);
  if (payableItems.length === 0) {
    return { nextState: state, preview };
  }

  const mode = params.paymentMode || 'cash';
  const noteSuffix = params.notes?.trim() ? ` (${params.notes.trim()})` : '';
  const nowIso = new Date().toISOString();
  const discountTag =
    preview.discountAmount > 0
      ? ` · डिस्काउंट ₹${preview.discountAmount.toLocaleString('en-IN')} नंतर निव्वळ ₹${preview.netPayableAmount.toLocaleString('en-IN')}`
      : ` (एकूण ₹${preview.netPayableAmount.toLocaleString('en-IN')})`;

  const newTxns: BachatGatTransaction[] = [];
  for (let i = payableItems.length - 1; i >= 0; i--) {
    const it = payableItems[i];
    newTxns.push({
      id: generateBgId('SHR'),
      date: params.date,
      monthKey: it.monthKey,
      memberId: params.memberId,
      type: 'share_deposit',
      amount: it.amount,
      paymentMode: mode,
      notes: `${payableItems.length} महिने एकत्रित शेअर्स${discountTag} — ${it.label} (${i + 1}/${payableItems.length})${noteSuffix}`,
      entrySource: 'director_direct',
      createdAt: nowIso
    });
  }

  let nextState: BachatGatState = {
    ...state,
    transactions: [...newTxns, ...state.transactions]
  };

  // Under full_share_with_rebate, record the advance discount rebate against Group Account
  // so member gets full ₹24,000 share credit while group cash reflects exact net cash collected (₹24,000 - Discount)
  if (
    preview.discountAmount > 0 &&
    preview.discountAccounting === 'full_share_with_rebate'
  ) {
    const memberName = getMemberDisplayName(params.memberId, state.members, 'mr');
    nextState = recordOtherExpense(nextState, {
      amount: preview.discountAmount,
      date: params.date,
      category: 'शेअर्स अ‍ॅडव्हान्स डिस्काउंट सवलत',
      paymentMode: mode,
      notes: `${memberName} — ${payableItems.length} महिने एकत्रित शेअर्स (₹${preview.grossAmount.toLocaleString('en-IN')}) वर सवलत${noteSuffix}`
    });
  }

  return {
    nextState,
    preview
  };
}

export function issueMemberLoan(
  state: BachatGatState,
  params: {
    memberId: string;
    principal: number;
    date: string;
    monthlyRatePct?: number;
    paymentMode?: 'cash' | 'bank';
    chequeNumber?: string;
    witnessMemberIds?: string[];
    notes?: string;
  }
): BachatGatState {
  const principal = Math.max(0, Number(params.principal) || 0);
  if (principal <= 0) return state;

  const mode: 'cash' | 'bank' = params.paymentMode || 'cash';
  const chequeNumber = (params.chequeNumber || '').trim();
  let witnessIds: string[] | undefined;
  let witnessSummary: string | undefined;

  if (mode === 'bank') {
    if (!chequeNumber) {
      return state; // बँक कर्ज वाटपासाठी चेक नंबर अनिवार्य आहे
    }
  } else {
    const rawWitnesses = Array.isArray(params.witnessMemberIds)
      ? params.witnessMemberIds
      : [];
    const uniqueValidWitnesses: BachatGatMember[] = [];
    const seen = new Set<string>();
    for (const wId of rawWitnesses) {
      if (!wId || wId === params.memberId || seen.has(wId)) continue;
      const found = state.members.find(m => m.id === wId);
      if (found) {
        seen.add(wId);
        uniqueValidWitnesses.push(found);
      }
      if (uniqueValidWitnesses.length === 2) break;
    }
    if (uniqueValidWitnesses.length < 2) {
      return state; // रोख कर्ज वाटपासाठी इतर दोन सभासद समोर असणे अनिवार्य आहे
    }
    witnessIds = uniqueValidWitnesses.map(w => w.id);
    const wNames = uniqueValidWitnesses
      .map(w => `${w.memberNo}. ${w.name} (${w.accountNumber})`)
      .join(', ');
    witnessSummary = `इतर दोन सभासद समोर रोख व्यवहार झाला: ${wNames}`;
  }

  const rate = params.monthlyRatePct ?? state.config.loanMonthlyInterestRatePct;
  const loanId = generateBgId('LN');
  const nowIso = new Date().toISOString();
  const userNote = params.notes?.trim() ? ` · ${params.notes.trim()}` : '';
  const disbursementDetail =
    mode === 'bank'
      ? `बँक चेक क्र.: ${chequeNumber}`
      : witnessSummary || '';
  const combinedNotes =
    mode === 'bank'
      ? `कर्ज वाटप (${rate}% मासिक) · ${disbursementDetail}${userNote}`
      : `रोख कर्ज वाटप (${rate}% मासिक) · ${disbursementDetail}${userNote}`;

  const newLoan: BachatGatLoan = {
    id: loanId,
    memberId: params.memberId,
    principal,
    outstandingPrincipal: principal,
    monthlyRatePct: rate,
    interestPaidTotal: 0,
    startDate: params.date,
    status: 'active',
    disbursementMode: mode,
    chequeNumber: mode === 'bank' ? chequeNumber : undefined,
    witnessMemberIds: mode === 'cash' ? witnessIds : undefined,
    witnessSummary: mode === 'cash' ? witnessSummary : undefined,
    notes: combinedNotes
  };

  const newTxn: BachatGatTransaction = {
    id: generateBgId('TXN'),
    date: params.date,
    monthKey: params.date.slice(0, 7),
    memberId: params.memberId,
    type: 'loan_disbursed',
    amount: principal,
    principalPart: principal,
    loanId,
    paymentMode: mode,
    chequeNumber: mode === 'bank' ? chequeNumber : undefined,
    witnessMemberIds: mode === 'cash' ? witnessIds : undefined,
    witnessSummary: mode === 'cash' ? witnessSummary : undefined,
    notes: combinedNotes,
    createdAt: nowIso
  };

  return {
    ...state,
    loans: [newLoan, ...state.loans],
    transactions: [newTxn, ...state.transactions]
  };
}

export function recordLoanRepayment(
  state: BachatGatState,
  params: {
    loanId: string;
    principalRepaid: number;
    interestPaid: number;
    date: string;
    paymentMode?: 'cash' | 'bank';
    notes?: string;
    entrySource?: BachatGatEntrySource;
    verifiedFromClaimId?: string;
  }
): BachatGatState {
  const loan = state.loans.find(l => l.id === params.loanId);
  if (!loan) return state;

  const principalRepaid = Math.min(loan.outstandingPrincipal, Math.max(0, Number(params.principalRepaid) || 0));
  const interestPaid = Math.max(0, Number(params.interestPaid) || 0);
  const totalPaid = principalRepaid + interestPaid;
  if (totalPaid <= 0) return state;

  const nextOutstanding = Math.max(0, Math.round((loan.outstandingPrincipal - principalRepaid) * 100) / 100);
  const nextStatus: 'active' | 'closed' = nextOutstanding <= 0 ? 'closed' : 'active';

  const updatedLoans = state.loans.map(l =>
    l.id === loan.id
      ? {
          ...l,
          outstandingPrincipal: nextOutstanding,
          interestPaidTotal: Math.round((l.interestPaidTotal + interestPaid) * 100) / 100,
          status: nextStatus
        }
      : l
  );

  const newTxn: BachatGatTransaction = {
    id: generateBgId('TXN'),
    date: params.date,
    monthKey: params.date.slice(0, 7),
    memberId: loan.memberId,
    type: 'loan_repayment',
    amount: totalPaid,
    principalPart: principalRepaid,
    interestPart: interestPaid,
    loanId: loan.id,
    paymentMode: params.paymentMode || 'cash',
    notes:
      params.notes ||
      `कर्ज परतफेड (मुद्दल ₹${principalRepaid.toLocaleString('en-IN')} + व्याज ₹${interestPaid.toLocaleString('en-IN')})`,
    entrySource: params.entrySource || 'director_direct',
    verifiedFromClaimId: params.verifiedFromClaimId,
    createdAt: new Date().toISOString()
  };

  return {
    ...state,
    loans: updatedLoans,
    transactions: [newTxn, ...state.transactions]
  };
}

export function createFdEntry(
  state: BachatGatState,
  params: {
    memberId: string;
    principal: number;
    date: string;
    tenureMonths?: number;
    annualRatePct?: number;
    paymentMode?: 'cash' | 'bank';
    notes?: string;
  }
): BachatGatState {
  const principal = Math.max(0, Number(params.principal) || 0);
  if (principal <= 0) return state;

  const annualRatePct = params.annualRatePct ?? state.config.fdAnnualInterestRatePct;
  const tenureMonths = Math.max(1, Number(params.tenureMonths) || 12);
  const fdId = generateBgId('FD');
  const holderLabel = getMemberDisplayName(params.memberId, state.members, 'mr');

  const newFd: BachatGatFd = {
    id: fdId,
    memberId: params.memberId,
    holderLabel,
    principal,
    annualRatePct,
    tenureMonths,
    startDate: params.date,
    status: 'active',
    notes: params.notes
  };

  const newTxn: BachatGatTransaction = {
    id: generateBgId('TXN'),
    date: params.date,
    monthKey: params.date.slice(0, 7),
    memberId: params.memberId,
    type: 'fd_deposit',
    amount: principal,
    principalPart: principal,
    fdId,
    paymentMode: params.paymentMode || 'bank',
    notes: params.notes || `नवीन FD (${annualRatePct}% वार्षिक, ${tenureMonths} महिने)`,
    createdAt: new Date().toISOString()
  };

  return {
    ...state,
    fds: [newFd, ...state.fds],
    transactions: [newTxn, ...state.transactions]
  };
}

export function closeFdEntry(
  state: BachatGatState,
  params: {
    fdId: string;
    settledInterest: number;
    date: string;
    paymentMode?: 'cash' | 'bank';
    notes?: string;
  }
): BachatGatState {
  const fd = state.fds.find(f => f.id === params.fdId);
  if (!fd || fd.status === 'closed') return state;

  const interest = Math.max(0, Number(params.settledInterest) || 0);
  const totalPayout = fd.principal + interest;

  const updatedFds = state.fds.map(f =>
    f.id === fd.id
      ? {
          ...f,
          status: 'closed' as const,
          closedDate: params.date,
          settledInterest: interest
        }
      : f
  );

  const newTxn: BachatGatTransaction = {
    id: generateBgId('TXN'),
    date: params.date,
    monthKey: params.date.slice(0, 7),
    memberId: fd.memberId,
    type: 'fd_withdrawal',
    amount: totalPayout,
    principalPart: fd.principal,
    interestPart: interest,
    fdId: fd.id,
    paymentMode: params.paymentMode || 'bank',
    notes:
      params.notes ||
      `FD बंद / परतफेड (मुद्दल ₹${fd.principal.toLocaleString('en-IN')} + व्याज ₹${interest.toLocaleString('en-IN')})`,
    createdAt: new Date().toISOString()
  };

  return {
    ...state,
    fds: updatedFds,
    transactions: [newTxn, ...state.transactions]
  };
}

export function deleteBachatGatTransaction(
  state: BachatGatState,
  txnId: string
): BachatGatState {
  const target = state.transactions.find(t => t.id === txnId);
  if (!target) return state;

  let nextLoans = state.loans;
  let nextFds = state.fds;

  if (target.type === 'loan_disbursed' && target.loanId) {
    // Only remove loan if no repayments remain; otherwise filter loan and all its transactions
    const loanTxnsRemaining = state.transactions.filter(
      t => t.id !== txnId && t.loanId === target.loanId && t.type === 'loan_repayment'
    );
    if (loanTxnsRemaining.length === 0) {
      nextLoans = state.loans.filter(l => l.id !== target.loanId);
    } else {
      return state; // Prevent orphan repayments
    }
  } else if (target.type === 'loan_repayment' && target.loanId) {
    const pPart = Number(target.principalPart) || 0;
    const iPart = Number(target.interestPart) || 0;
    nextLoans = state.loans.map(l => {
      if (l.id !== target.loanId) return l;
      const restoredOutstanding = Math.min(l.principal, Math.round((l.outstandingPrincipal + pPart) * 100) / 100);
      const restoredInterest = Math.max(0, Math.round((l.interestPaidTotal - iPart) * 100) / 100);
      return {
        ...l,
        outstandingPrincipal: restoredOutstanding,
        interestPaidTotal: restoredInterest,
        status: restoredOutstanding > 0 ? 'active' : 'closed'
      };
    });
  } else if (target.type === 'fd_deposit' && target.fdId) {
    const hasWithdrawal = state.transactions.some(
      t => t.id !== txnId && t.fdId === target.fdId && t.type === 'fd_withdrawal'
    );
    if (!hasWithdrawal) {
      nextFds = state.fds.filter(f => f.id !== target.fdId);
    } else {
      return state;
    }
  } else if (target.type === 'fd_withdrawal' && target.fdId) {
    nextFds = state.fds.map(f =>
      f.id === target.fdId
        ? {
            ...f,
            status: 'active',
            closedDate: undefined,
            settledInterest: undefined
          }
        : f
    );
  }

  return {
    ...state,
    loans: nextLoans,
    fds: nextFds,
    transactions: state.transactions.filter(t => t.id !== txnId)
  };
}

export function bulkUpdateMemberNames(
  state: BachatGatState,
  linesText: string
): BachatGatState {
  const lines = linesText
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return state;

  const updatedMembers = state.members.map((m, idx) => {
    if (idx < lines.length && lines[idx]) {
      return { ...m, name: lines[idx] };
    }
    return m;
  });

  return {
    ...state,
    members: updatedMembers
  };
}

export type LumpSumSurplusAction = 'return' | 'extra_share' | 'fd';

export interface LumpSumLoanAllocationItem {
  loanId: string;
  startDate: string;
  outstandingBefore: number;
  monthlyRatePct: number;
  interestDue: number;
  interestAllocated: number;
  principalAllocated: number;
  outstandingAfter: number;
}

export interface LumpSumAllocationPreview {
  totalInput: number;
  monthlyShareTarget: number;
  alreadyPaidShareThisMonth: number;
  shareDueThisMonth: number;
  shareAllocated: number;
  loanAllocations: LumpSumLoanAllocationItem[];
  totalInterestAllocated: number;
  totalPrincipalAllocated: number;
  surplusAmount: number;
  surplusAction: LumpSumSurplusAction;
  extraShareAllocated: number;
  fdAllocated: number;
  returnedSurplus: number;
  totalApplied: number;
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Preview strict-priority automatic lump-sum allocation for a member:
 * 1) Current month's share due (default ₹2,000 minus already paid this month)
 * 2) 1% monthly interest on active loans
 * 3) Remaining amount into active loan principal
 * 4) Surplus handling (return / extra_share / 10% FD)
 */
export function previewLumpSumAllocation(
  state: BachatGatState,
  params: {
    memberId: string;
    totalAmount: number;
    monthKey: string;
    surplusAction?: LumpSumSurplusAction;
  }
): LumpSumAllocationPreview {
  const totalInput = Math.max(0, round2(params.totalAmount));
  const surplusAction: LumpSumSurplusAction = params.surplusAction || 'return';

  let remaining = totalInput;

  // Priority 1: Monthly Share due for selected month
  const monthlyShareTarget = state.config.monthlyShareAmount;
  const alreadyPaidShareThisMonth = round2(
    state.transactions
      .filter(
        t =>
          t.memberId === params.memberId &&
          t.type === 'share_deposit' &&
          (t.monthKey || t.date.slice(0, 7)) === params.monthKey
      )
      .reduce((s, t) => s + (Number(t.amount) || 0), 0)
  );
  const shareDueThisMonth = Math.max(0, round2(monthlyShareTarget - alreadyPaidShareThisMonth));
  const shareAllocated = Math.min(remaining, shareDueThisMonth);
  remaining = Math.max(0, round2(remaining - shareAllocated));

  // Gather active loans (oldest first)
  const activeLoans = state.loans
    .filter(l => l.memberId === params.memberId && l.status === 'active' && l.outstandingPrincipal > 0)
    .slice()
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const loanAllocations: LumpSumLoanAllocationItem[] = activeLoans.map(l => {
    const rate = l.monthlyRatePct || state.config.loanMonthlyInterestRatePct;
    const interestDue = calcMonthlyLoanInterest(l.outstandingPrincipal, rate);
    return {
      loanId: l.id,
      startDate: l.startDate,
      outstandingBefore: l.outstandingPrincipal,
      monthlyRatePct: rate,
      interestDue,
      interestAllocated: 0,
      principalAllocated: 0,
      outstandingAfter: l.outstandingPrincipal
    };
  });

  // Priority 2: 1% monthly loan interest first across active loans
  let totalInterestAllocated = 0;
  for (const item of loanAllocations) {
    if (remaining <= 0) break;
    const alloc = Math.min(remaining, item.interestDue);
    item.interestAllocated = round2(alloc);
    totalInterestAllocated = round2(totalInterestAllocated + item.interestAllocated);
    remaining = Math.max(0, round2(remaining - item.interestAllocated));
  }

  // Priority 3: Remaining amount into loan principal
  let totalPrincipalAllocated = 0;
  for (const item of loanAllocations) {
    if (remaining <= 0) break;
    const alloc = Math.min(remaining, item.outstandingBefore);
    item.principalAllocated = round2(alloc);
    item.outstandingAfter = Math.max(0, round2(item.outstandingBefore - item.principalAllocated));
    totalPrincipalAllocated = round2(totalPrincipalAllocated + item.principalAllocated);
    remaining = Math.max(0, round2(remaining - item.principalAllocated));
  }

  // Priority 4: Any leftover surplus
  const surplusAmount = remaining;
  let extraShareAllocated = 0;
  let fdAllocated = 0;
  let returnedSurplus = 0;

  if (surplusAmount > 0) {
    if (surplusAction === 'extra_share') {
      extraShareAllocated = surplusAmount;
    } else if (surplusAction === 'fd') {
      fdAllocated = surplusAmount;
    } else {
      returnedSurplus = surplusAmount;
    }
  }

  const totalApplied = round2(
    shareAllocated +
      totalInterestAllocated +
      totalPrincipalAllocated +
      extraShareAllocated +
      fdAllocated
  );

  return {
    totalInput,
    monthlyShareTarget,
    alreadyPaidShareThisMonth,
    shareDueThisMonth,
    shareAllocated,
    loanAllocations,
    totalInterestAllocated,
    totalPrincipalAllocated,
    surplusAmount,
    surplusAction,
    extraShareAllocated,
    fdAllocated,
    returnedSurplus,
    totalApplied
  };
}

/**
 * Apply one-time lump-sum payment atomically using strict priority order:
 * 1) Monthly share deposit
 * 2) 1% monthly loan interest + remaining loan principal repayments
 * 3) Optional surplus (extra share or 10% FD)
 */
export function applyLumpSumCollection(
  state: BachatGatState,
  params: {
    memberId: string;
    totalAmount: number;
    monthKey: string;
    date: string;
    paymentMode?: 'cash' | 'bank';
    surplusAction?: LumpSumSurplusAction;
    fdTenureMonths?: number;
    notes?: string;
    entrySource?: BachatGatEntrySource;
    verifiedFromClaimId?: string;
  }
): { nextState: BachatGatState; preview: LumpSumAllocationPreview } {
  const preview = previewLumpSumAllocation(state, {
    memberId: params.memberId,
    totalAmount: params.totalAmount,
    monthKey: params.monthKey,
    surplusAction: params.surplusAction
  });

  if (preview.totalApplied <= 0) {
    return { nextState: state, preview };
  }

  let nextState = state;
  const mode = params.paymentMode || 'cash';
  const entrySource: BachatGatEntrySource = params.entrySource || 'director_direct';
  const noteSuffix = params.notes?.trim() ? ` (${params.notes.trim()})` : '';
  const monthLabel = formatMonthKeyMr(params.monthKey, 'mr');

  // Apply Priority 4 (optional surplus) first so Priority 1 appears at top of newest-first ledger
  if (preview.fdAllocated > 0) {
    nextState = createFdEntry(nextState, {
      memberId: params.memberId,
      principal: preview.fdAllocated,
      date: params.date,
      tenureMonths: Math.max(1, Number(params.fdTenureMonths) || 12),
      annualRatePct: state.config.fdAnnualInterestRatePct,
      paymentMode: mode,
      notes: `ऑटो उर्वरित रकमेतून १०% FD (एकूण ₹${preview.totalInput.toLocaleString('en-IN')})${noteSuffix}`
    });
  }

  if (preview.extraShareAllocated > 0) {
    const extraShareTxn: BachatGatTransaction = {
      id: generateBgId('SHR'),
      date: params.date,
      monthKey: params.monthKey,
      memberId: params.memberId,
      type: 'share_deposit',
      amount: preview.extraShareAllocated,
      paymentMode: mode,
      notes: `अतिरिक्त शेअर जमा — ऑटो उर्वरित (एकूण ₹${preview.totalInput.toLocaleString('en-IN')})${noteSuffix}`,
      entrySource,
      verifiedFromClaimId: params.verifiedFromClaimId,
      createdAt: new Date().toISOString()
    };
    nextState = {
      ...nextState,
      transactions: [extraShareTxn, ...nextState.transactions]
    };
  }

  // Apply Priority 2 & 3 (loan interest + principal) in reverse loan order so first loan appears above
  for (let i = preview.loanAllocations.length - 1; i >= 0; i--) {
    const item = preview.loanAllocations[i];
    if (item.interestAllocated + item.principalAllocated <= 0) continue;
    nextState = recordLoanRepayment(nextState, {
      loanId: item.loanId,
      principalRepaid: item.principalAllocated,
      interestPaid: item.interestAllocated,
      date: params.date,
      paymentMode: mode,
      notes: `ऑटो कर्ज परतफेड (${item.monthlyRatePct}% व्याज ₹${item.interestAllocated.toLocaleString('en-IN')} + मुद्दल ₹${item.principalAllocated.toLocaleString('en-IN')})${noteSuffix}`,
      entrySource,
      verifiedFromClaimId: params.verifiedFromClaimId
    });
  }

  // Apply Priority 1 (monthly share deposit) last so it sits at top of newest-first list
  if (preview.shareAllocated > 0) {
    const shareTxn: BachatGatTransaction = {
      id: generateBgId('SHR'),
      date: params.date,
      monthKey: params.monthKey,
      memberId: params.memberId,
      type: 'share_deposit',
      amount: preview.shareAllocated,
      paymentMode: mode,
      notes: `${monthLabel} मासिक शेअर — ऑटो जमा (एकूण ₹${preview.totalInput.toLocaleString('en-IN')})${noteSuffix}`,
      entrySource,
      verifiedFromClaimId: params.verifiedFromClaimId,
      createdAt: new Date().toISOString()
    };
    nextState = {
      ...nextState,
      transactions: [shareTxn, ...nextState.transactions]
    };
  }

  return { nextState, preview };
}

export interface OpeningBalancesInput {
  memberId: string;
  openingDate: string;
  shareAmount?: number;
  shareMonthKey?: string;
  loanOriginalPrincipal?: number;
  loanOutstandingPrincipal?: number;
  loanInterestPaidTotal?: number;
  loanStartDate?: string;
  loanMonthlyRatePct?: number;
  fdPrincipal?: number;
  fdHolderIsGroup?: boolean;
  fdStartDate?: string;
  fdTenureMonths?: number;
  fdAnnualRatePct?: number;
  paymentMode?: 'cash' | 'bank';
  notes?: string;
}

/**
 * Record previous / opening balances for a single member (Shares, Active Loan, and/or Active FD).
 */
export function recordOpeningBalancesForMember(
  state: BachatGatState,
  input: OpeningBalancesInput
): {
  nextState: BachatGatState;
  added: { share: number; loanOutstanding: number; fd: number };
} {
  let nextState = state;
  const mode = input.paymentMode || 'cash';
  const noteSuffix = input.notes?.trim() ? ` (${input.notes.trim()})` : '';
  const nowIso = new Date().toISOString();

  const shareAmt = Math.max(0, round2(input.shareAmount || 0));
  const loanOutstanding = Math.max(0, round2(input.loanOutstandingPrincipal || 0));
  const loanOriginalRaw = Math.max(0, round2(input.loanOriginalPrincipal || 0));
  const loanOriginal = Math.max(loanOutstanding, loanOriginalRaw);
  const loanInterestPaid = Math.max(0, round2(input.loanInterestPaidTotal || 0));
  const fdAmt = Math.max(0, round2(input.fdPrincipal || 0));

  // 1. Opening FD (if any)
  if (fdAmt > 0) {
    const fdDate = input.fdStartDate || input.openingDate;
    const holderId = input.fdHolderIsGroup ? GROUP_FD_HOLDER_ID : input.memberId;
    nextState = createFdEntry(nextState, {
      memberId: holderId,
      principal: fdAmt,
      date: fdDate,
      tenureMonths: Math.max(1, Number(input.fdTenureMonths) || 12),
      annualRatePct: input.fdAnnualRatePct ?? state.config.fdAnnualInterestRatePct,
      paymentMode: 'bank',
      notes: `अगोदरची शिल्लक — चालू FD ठेव (दि. ${fdDate})${noteSuffix}`
    });
  }

  // 2. Opening Active Loan (if any)
  if (loanOutstanding > 0) {
    const loanDate = input.loanStartDate || input.openingDate;
    const rate = input.loanMonthlyRatePct ?? state.config.loanMonthlyInterestRatePct;
    const loanId = generateBgId('LN');

    const newLoan: BachatGatLoan = {
      id: loanId,
      memberId: input.memberId,
      principal: loanOriginal,
      outstandingPrincipal: loanOutstanding,
      monthlyRatePct: rate,
      interestPaidTotal: loanInterestPaid,
      startDate: loanDate,
      status: 'active',
      notes: `अगोदरचे चालू कर्ज (मूळ ₹${loanOriginal.toLocaleString('en-IN')}, बाकी ₹${loanOutstanding.toLocaleString('en-IN')})${noteSuffix}`
    };

    const alreadyRepaidPrincipal = Math.max(0, round2(loanOriginal - loanOutstanding));
    const txnsToPrepend: BachatGatTransaction[] = [];

    if (alreadyRepaidPrincipal > 0 || loanInterestPaid > 0) {
      txnsToPrepend.push({
        id: generateBgId('TXN'),
        date: input.openingDate,
        monthKey: input.openingDate.slice(0, 7),
        memberId: input.memberId,
        type: 'loan_repayment',
        amount: round2(alreadyRepaidPrincipal + loanInterestPaid),
        principalPart: alreadyRepaidPrincipal,
        interestPart: loanInterestPaid,
        loanId,
        paymentMode: mode,
        notes: `अगोदरची कर्ज परतफेड नोंद (मुद्दल ₹${alreadyRepaidPrincipal.toLocaleString('en-IN')} + व्याज ₹${loanInterestPaid.toLocaleString('en-IN')})${noteSuffix}`,
        createdAt: nowIso
      });
    }

    txnsToPrepend.push({
      id: generateBgId('TXN'),
      date: loanDate,
      monthKey: loanDate.slice(0, 7),
      memberId: input.memberId,
      type: 'loan_disbursed',
      amount: loanOriginal,
      principalPart: loanOriginal,
      loanId,
      paymentMode: mode,
      notes: `अगोदरची शिल्लक — चालू कर्ज (${rate}% मासिक व्याज)${noteSuffix}`,
      createdAt: nowIso
    });

    nextState = {
      ...nextState,
      loans: [newLoan, ...nextState.loans],
      transactions: [...txnsToPrepend, ...nextState.transactions]
    };
  }

  // 3. Opening Shares (recorded against opening/previous month so active collection month stays intact)
  if (shareAmt > 0) {
    const shareMonthKey = input.shareMonthKey || getPreviousMonthKey();
    const shareTxn: BachatGatTransaction = {
      id: generateBgId('SHR'),
      date: input.openingDate,
      monthKey: shareMonthKey,
      memberId: input.memberId,
      type: 'share_deposit',
      amount: shareAmt,
      paymentMode: mode,
      notes: `अगोदरची शिल्लक — मागील जमा शेअर्स (${formatMonthKeyMr(shareMonthKey, 'mr')} पर्यंत)${noteSuffix}`,
      entrySource: 'director_direct',
      createdAt: nowIso
    };
    nextState = {
      ...nextState,
      transactions: [shareTxn, ...nextState.transactions]
    };
  }

  return {
    nextState,
    added: {
      share: shareAmt,
      loanOutstanding,
      fd: fdAmt
    }
  };
}

/**
 * Bulk-enter previous/opening shares for multiple members at once (e.g. all 50 members).
 */
export function recordBulkOpeningShares(
  state: BachatGatState,
  entries: Array<{ memberId: string; amount: number }>,
  params: {
    monthKey: string;
    date: string;
    paymentMode?: 'cash' | 'bank';
    notes?: string;
  }
): { nextState: BachatGatState; count: number; totalAmount: number } {
  const mode = params.paymentMode || 'cash';
  const nowIso = new Date().toISOString();
  const noteSuffix = params.notes?.trim() ? ` (${params.notes.trim()})` : '';
  const monthLabel = formatMonthKeyMr(params.monthKey, 'mr');
  const newTxns: BachatGatTransaction[] = [];
  let totalAmount = 0;

  for (const item of entries) {
    const amt = Math.max(0, round2(item.amount));
    if (amt <= 0) continue;
    totalAmount = round2(totalAmount + amt);
    newTxns.push({
      id: generateBgId('SHR'),
      date: params.date,
      monthKey: params.monthKey,
      memberId: item.memberId,
      type: 'share_deposit',
      amount: amt,
      paymentMode: mode,
      notes: `अगोदरची शिल्लक — मागील जमा शेअर्स (${monthLabel} पर्यंत)${noteSuffix}`,
      entrySource: 'director_direct',
      createdAt: nowIso
    });
  }

  if (newTxns.length === 0) {
    return { nextState: state, count: 0, totalAmount: 0 };
  }

  return {
    nextState: {
      ...state,
      transactions: [...newTxns, ...state.transactions]
    },
    count: newTxns.length,
    totalAmount
  };
}

export type ProjectedLoanMode = 'total_min' | 'emi_plus_share';

export interface ProjectedMemberCollectionItem {
  member: BachatGatMember;
  activeLoanPrincipal: number;
  projectedShare: number;
  projectedInterest: number;
  projectedPrincipal: number;
  projectedTotal: number;
  projectedBalanceAfter: number;
  hasLoan: boolean;
}

export interface ProjectedNextMonthReport {
  targetMonthKey: string;
  loanMode: ProjectedLoanMode;
  nonLoanAmount: number;
  loanMinTotalPerLakh: number;
  items: ProjectedMemberCollectionItem[];
  borrowerCount: number;
  nonLoanCount: number;
  totalLoanOutstandingBefore: number;
  totalProjectedShare: number;
  totalProjectedInterest: number;
  totalProjectedPrincipal: number;
  totalProjectedCollection: number;
  totalLoanOutstandingAfter: number;
}

/**
 * Compute next-month projected collection schedule for all active members:
 * - Non-loan members: ₹2,000 monthly share
 * - Loan members (total_min, default): minimum ₹5,000 total for up to ₹1,00,000 loan
 *   (₹2,000 share + 1% monthly interest + remaining principal, scaled proportionally for >₹1L,
 *    and capped at share + interest + remaining loan if remaining loan is smaller)
 * - Loan members (emi_plus_share): ₹2,000 share + separate minimum ₹5,000 loan EMI per ₹1L
 */
export function computeProjectedNextMonthReport(
  state: BachatGatState,
  params: {
    targetMonthKey: string;
    loanMode?: ProjectedLoanMode;
    loanMinPerLakh?: number;
  }
): ProjectedNextMonthReport {
  const loanMode: ProjectedLoanMode = params.loanMode || 'total_min';
  const nonLoanAmount = state.config.monthlyShareAmount; // 2000
  const loanMinTotalPerLakh = Math.max(nonLoanAmount, Number(params.loanMinPerLakh) || 5000);
  const loanRatePct = state.config.loanMonthlyInterestRatePct; // 1%

  // For ₹1,00,000 loan under total_min: ₹2,000 share + ₹1,000 interest + ₹2,000 principal = ₹5,000 (2% principal ratio)
  const principalRatioInTotalMin = Math.max(
    0,
    (loanMinTotalPerLakh - nonLoanAmount - 100000 * (loanRatePct / 100)) / 100000
  );
  // For ₹1,00,000 loan under emi_plus_share: ₹5,000 loan EMI = ₹1,000 interest + ₹4,000 principal (4% principal ratio)
  const emiRatioPerLakh = loanMinTotalPerLakh / 100000;

  const activeMembers = state.members.filter(m => m.active);
  const items: ProjectedMemberCollectionItem[] = [];

  let borrowerCount = 0;
  let nonLoanCount = 0;
  let totalLoanOutstandingBefore = 0;
  let totalProjectedShare = 0;
  let totalProjectedInterest = 0;
  let totalProjectedPrincipal = 0;
  let totalProjectedCollection = 0;
  let totalLoanOutstandingAfter = 0;

  for (const m of activeMembers) {
    const activeLoans = state.loans.filter(
      l => l.memberId === m.id && l.status === 'active' && l.outstandingPrincipal > 0
    );
    const activeLoanPrincipal = round2(
      activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0)
    );
    const hasLoan = activeLoanPrincipal > 0;
    const targetMonthShareTxns = state.transactions.filter(
      t =>
        t.memberId === m.id &&
        t.type === 'share_deposit' &&
        (t.monthKey || t.date.slice(0, 7)) === params.targetMonthKey
    );
    const alreadyPaidTargetShare = round2(
      targetMonthShareTxns.reduce((s, t) => s + (Number(t.amount) || 0), 0)
    );
    const settledViaAnnualAdvance = targetMonthShareTxns.some(t =>
      (t.notes || '').includes('एकत्रित शेअर्स')
    );
    const projectedShare = settledViaAnnualAdvance
      ? 0
      : Math.max(0, round2(nonLoanAmount - alreadyPaidTargetShare));

    let projectedInterest = 0;
    let projectedPrincipal = 0;

    if (hasLoan) {
      borrowerCount += 1;
      projectedInterest = round2(
        activeLoans.reduce(
          (s, l) =>
            s + calcMonthlyLoanInterest(l.outstandingPrincipal, l.monthlyRatePct || loanRatePct),
          0
        )
      );

      if (loanMode === 'emi_plus_share') {
        const scaledEmi = Math.max(
          loanMinTotalPerLakh,
          Math.round(activeLoanPrincipal * emiRatioPerLakh)
        );
        const desiredPrincipal = Math.max(0, round2(scaledEmi - projectedInterest));
        projectedPrincipal = Math.min(activeLoanPrincipal, desiredPrincipal);
      } else {
        const minPrincipalForFloor = Math.max(
          0,
          round2(loanMinTotalPerLakh - projectedShare - projectedInterest)
        );
        const proportionalPrincipal = Math.round(activeLoanPrincipal * principalRatioInTotalMin);
        const desiredPrincipal = Math.max(minPrincipalForFloor, proportionalPrincipal);
        projectedPrincipal = Math.min(activeLoanPrincipal, desiredPrincipal);
      }
    } else {
      nonLoanCount += 1;
    }

    const projectedTotal = round2(projectedShare + projectedInterest + projectedPrincipal);
    const projectedBalanceAfter = Math.max(0, round2(activeLoanPrincipal - projectedPrincipal));

    totalLoanOutstandingBefore = round2(totalLoanOutstandingBefore + activeLoanPrincipal);
    totalProjectedShare = round2(totalProjectedShare + projectedShare);
    totalProjectedInterest = round2(totalProjectedInterest + projectedInterest);
    totalProjectedPrincipal = round2(totalProjectedPrincipal + projectedPrincipal);
    totalProjectedCollection = round2(totalProjectedCollection + projectedTotal);
    totalLoanOutstandingAfter = round2(totalLoanOutstandingAfter + projectedBalanceAfter);

    items.push({
      member: m,
      activeLoanPrincipal,
      projectedShare,
      projectedInterest,
      projectedPrincipal,
      projectedTotal,
      projectedBalanceAfter,
      hasLoan
    });
  }

  return {
    targetMonthKey: params.targetMonthKey,
    loanMode,
    nonLoanAmount,
    loanMinTotalPerLakh,
    items,
    borrowerCount,
    nonLoanCount,
    totalLoanOutstandingBefore,
    totalProjectedShare,
    totalProjectedInterest,
    totalProjectedPrincipal,
    totalProjectedCollection,
    totalLoanOutstandingAfter
  };
}

export type DividendDistributionMode =
  | 'per_member_equal'
  | 'total_pool_equal'
  | 'total_pool_by_shares';

export interface DividendPreviewItem {
  member: BachatGatMember;
  sharesBalance: number;
  dividendAmount: number;
}

export interface DividendAllocationPreview {
  scope: 'all_active' | 'single';
  distributionMode: DividendDistributionMode;
  targetMembersCount: number;
  inputAmount: number;
  totalDividendAmount: number;
  items: DividendPreviewItem[];
}

export function previewAnnualDividend(
  state: BachatGatState,
  params: {
    scope: 'all_active' | 'single';
    memberId?: string;
    distributionMode: DividendDistributionMode;
    amount: number;
  }
): DividendAllocationPreview {
  const inputAmount = Math.max(0, round2(params.amount));

  const getMemberShares = (memberId: string): number =>
    round2(
      state.transactions
        .filter(t => t.memberId === memberId && t.type === 'share_deposit')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0)
    );

  if (params.scope === 'single') {
    const member = state.members.find(m => m.id === params.memberId) || state.members[0];
    if (!member) {
      return {
        scope: 'single',
        distributionMode: params.distributionMode,
        targetMembersCount: 0,
        inputAmount,
        totalDividendAmount: 0,
        items: []
      };
    }
    return {
      scope: 'single',
      distributionMode: params.distributionMode,
      targetMembersCount: 1,
      inputAmount,
      totalDividendAmount: inputAmount,
      items: [
        {
          member,
          sharesBalance: getMemberShares(member.id),
          dividendAmount: inputAmount
        }
      ]
    };
  }

  const activeMembers = state.members.filter(m => m.active);
  if (activeMembers.length === 0 || inputAmount <= 0) {
    return {
      scope: 'all_active',
      distributionMode: params.distributionMode,
      targetMembersCount: activeMembers.length,
      inputAmount,
      totalDividendAmount: 0,
      items: activeMembers.map(m => ({
        member: m,
        sharesBalance: getMemberShares(m.id),
        dividendAmount: 0
      }))
    };
  }

  const sharesList = activeMembers.map(m => ({
    member: m,
    sharesBalance: getMemberShares(m.id)
  }));

  let items: DividendPreviewItem[] = [];

  if (params.distributionMode === 'per_member_equal') {
    items = sharesList.map(s => ({
      member: s.member,
      sharesBalance: s.sharesBalance,
      dividendAmount: inputAmount
    }));
  } else if (params.distributionMode === 'total_pool_equal') {
    const count = sharesList.length;
    const base = round2(inputAmount / count);
    let allocated = 0;
    items = sharesList.map((s, idx) => {
      const amt =
        idx === count - 1
          ? Math.max(0, round2(inputAmount - allocated))
          : base;
      allocated = round2(allocated + amt);
      return {
        member: s.member,
        sharesBalance: s.sharesBalance,
        dividendAmount: amt
      };
    });
  } else {
    // total_pool_by_shares
    const totalShares = sharesList.reduce((s, item) => s + item.sharesBalance, 0);
    if (totalShares <= 0) {
      const count = sharesList.length;
      const base = round2(inputAmount / count);
      let allocated = 0;
      items = sharesList.map((s, idx) => {
        const amt =
          idx === count - 1
            ? Math.max(0, round2(inputAmount - allocated))
            : base;
        allocated = round2(allocated + amt);
        return {
          member: s.member,
          sharesBalance: s.sharesBalance,
          dividendAmount: amt
        };
      });
    } else {
      let lastPositiveIdx = -1;
      sharesList.forEach((s, idx) => {
        if (s.sharesBalance > 0) lastPositiveIdx = idx;
      });
      let allocated = 0;
      items = sharesList.map((s, idx) => {
        if (s.sharesBalance <= 0) {
          return {
            member: s.member,
            sharesBalance: s.sharesBalance,
            dividendAmount: 0
          };
        }
        const amt =
          idx === lastPositiveIdx
            ? Math.max(0, round2(inputAmount - allocated))
            : round2((inputAmount * s.sharesBalance) / totalShares);
        allocated = round2(allocated + amt);
        return {
          member: s.member,
          sharesBalance: s.sharesBalance,
          dividendAmount: amt
        };
      });
    }
  }

  const totalDividendAmount = round2(
    items.reduce((s, item) => s + item.dividendAmount, 0)
  );

  return {
    scope: 'all_active',
    distributionMode: params.distributionMode,
    targetMembersCount: activeMembers.length,
    inputAmount,
    totalDividendAmount,
    items
  };
}

export function recordAnnualDividend(
  state: BachatGatState,
  params: {
    scope: 'all_active' | 'single';
    memberId?: string;
    distributionMode: DividendDistributionMode;
    amount: number;
    date: string;
    yearLabel?: string;
    paymentMode?: 'cash' | 'bank';
    notes?: string;
  }
): { nextState: BachatGatState; preview: DividendAllocationPreview } {
  const preview = previewAnnualDividend(state, {
    scope: params.scope,
    memberId: params.memberId,
    distributionMode: params.distributionMode,
    amount: params.amount
  });

  if (preview.totalDividendAmount <= 0) {
    return { nextState: state, preview };
  }

  const nowIso = new Date().toISOString();
  const yearText = (params.yearLabel || params.date.slice(0, 4)).trim();
  const noteSuffix = params.notes?.trim() ? ` · ${params.notes.trim()}` : '';
  const newTxns: BachatGatTransaction[] = [];

  for (const item of preview.items) {
    if (item.dividendAmount <= 0) continue;
    newTxns.push({
      id: generateBgId('DIV'),
      date: params.date,
      monthKey: params.date.slice(0, 7),
      memberId: item.member.id,
      type: 'dividend_payout',
      amount: item.dividendAmount,
      paymentMode: params.paymentMode || 'cash',
      notes: `वार्षिक डिविडंट / लाभांश वाटप (${yearText})${noteSuffix}`,
      createdAt: nowIso
    });
  }

  return {
    nextState: {
      ...state,
      transactions: [...newTxns.reverse(), ...state.transactions]
    },
    preview
  };
}

export function recordBankInterest(
  state: BachatGatState,
  params: {
    amount: number;
    date: string;
    paymentMode?: 'cash' | 'bank';
    notes?: string;
  }
): BachatGatState {
  const amt = Math.max(0, round2(params.amount));
  if (amt <= 0) return state;

  const newTxn: BachatGatTransaction = {
    id: generateBgId('BNK'),
    date: params.date,
    monthKey: params.date.slice(0, 7),
    memberId: GROUP_ACCOUNT_HOLDER_ID,
    type: 'bank_interest',
    amount: amt,
    interestPart: amt,
    paymentMode: params.paymentMode || 'bank',
    notes: params.notes?.trim() || 'बँक खाते व्याज जमा',
    createdAt: new Date().toISOString()
  };

  return {
    ...state,
    transactions: [newTxn, ...state.transactions]
  };
}

export function recordOtherExpense(
  state: BachatGatState,
  params: {
    amount: number;
    date: string;
    category?: string;
    paymentMode?: 'cash' | 'bank';
    notes?: string;
  }
): BachatGatState {
  const amt = Math.max(0, round2(params.amount));
  if (amt <= 0) return state;

  const cat = params.category?.trim();
  const extra = params.notes?.trim();
  const combinedNotes = cat && extra ? `${cat} — ${extra}` : cat || extra || 'इतर गट खर्च';

  const newTxn: BachatGatTransaction = {
    id: generateBgId('EXP'),
    date: params.date,
    monthKey: params.date.slice(0, 7),
    memberId: GROUP_ACCOUNT_HOLDER_ID,
    type: 'other_expense',
    amount: amt,
    paymentMode: params.paymentMode || 'cash',
    notes: combinedNotes,
    createdAt: new Date().toISOString()
  };

  return {
    ...state,
    transactions: [newTxn, ...state.transactions]
  };
}

export type PassbookCategoryFilter = 'all' | 'shares' | 'loans' | 'fds' | 'dividend';

export interface DigitalPassbookEntry {
  txn: BachatGatTransaction;
  category: 'shares' | 'loans' | 'fds' | 'dividend';
  shareCredit: number;
  loanDebit: number;     // Loan disbursed (+)
  loanCredit: number;    // Principal repaid (-)
  loanInterest: number;  // 1% monthly interest collected
  fdDeposit: number;     // FD deposited (+)
  fdWithdrawal: number;  // FD principal closed (-)
  fdInterest: number;    // 10% FD interest settled
  dividendReceived: number; // Annual dividend paid to member
  runningShareBalance: number;
  runningLoanBalance: number;
  runningFdBalance: number;
}

export interface DigitalPassbookData {
  member: BachatGatMember;
  summary: MemberFinancialSummary;
  entriesChronological: DigitalPassbookEntry[];
  loans: BachatGatLoan[];
  fds: Array<
    BachatGatFd & {
      calc: ReturnType<typeof calcFdInterestDetails>;
    }
  >;
  counts: {
    all: number;
    shares: number;
    loans: number;
    fds: number;
    dividend: number;
  };
}

export function buildMemberDigitalPassbook(
  member: BachatGatMember,
  state: BachatGatState,
  selectedMonthKey: string,
  asOfDate: Date = new Date()
): DigitalPassbookData {
  const summary = computeMemberFinancialSummary(member, state, selectedMonthKey, asOfDate);

  // Sort oldest-to-newest for true running balance computation
  const memberTxnsAsc = state.transactions
    .filter(t => t.memberId === member.id)
    .slice()
    .sort((a, b) => {
      const dCmp = a.date.localeCompare(b.date);
      if (dCmp !== 0) return dCmp;
      return (a.createdAt || '').localeCompare(b.createdAt || '');
    });

  let runningShareBalance = 0;
  let runningLoanBalance = 0;
  let runningFdBalance = 0;

  let shareCount = 0;
  let loanCount = 0;
  let fdCount = 0;
  let dividendCount = 0;

  const entriesChronological: DigitalPassbookEntry[] = memberTxnsAsc.map(t => {
    let category: 'shares' | 'loans' | 'fds' | 'dividend' = 'shares';
    let shareCredit = 0;
    let loanDebit = 0;
    let loanCredit = 0;
    let loanInterest = 0;
    let fdDeposit = 0;
    let fdWithdrawal = 0;
    let fdInterest = 0;
    let dividendReceived = 0;

    if (t.type === 'share_deposit') {
      category = 'shares';
      shareCredit = round2(t.amount);
      runningShareBalance = round2(runningShareBalance + shareCredit);
      shareCount += 1;
    } else if (t.type === 'loan_disbursed') {
      category = 'loans';
      loanDebit = round2(t.principalPart ?? t.amount);
      runningLoanBalance = round2(runningLoanBalance + loanDebit);
      loanCount += 1;
    } else if (t.type === 'loan_repayment') {
      category = 'loans';
      loanCredit = round2(t.principalPart || 0);
      loanInterest = round2(t.interestPart || 0);
      runningLoanBalance = Math.max(0, round2(runningLoanBalance - loanCredit));
      loanCount += 1;
    } else if (t.type === 'fd_deposit') {
      category = 'fds';
      fdDeposit = round2(t.principalPart ?? t.amount);
      runningFdBalance = round2(runningFdBalance + fdDeposit);
      fdCount += 1;
    } else if (t.type === 'fd_withdrawal') {
      category = 'fds';
      fdWithdrawal = round2(t.principalPart ?? t.amount);
      fdInterest = round2(t.interestPart || 0);
      runningFdBalance = Math.max(0, round2(runningFdBalance - fdWithdrawal));
      fdCount += 1;
    } else if (t.type === 'dividend_payout') {
      category = 'dividend';
      dividendReceived = round2(t.amount);
      dividendCount += 1;
    }

    return {
      txn: t,
      category,
      shareCredit,
      loanDebit,
      loanCredit,
      loanInterest,
      fdDeposit,
      fdWithdrawal,
      fdInterest,
      dividendReceived,
      runningShareBalance,
      runningLoanBalance,
      runningFdBalance
    };
  });

  const loans = state.loans
    .filter(l => l.memberId === member.id)
    .slice()
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  const fds = state.fds
    .filter(f => f.memberId === member.id)
    .slice()
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .map(f => ({
      ...f,
      calc: calcFdInterestDetails(f.principal, f.annualRatePct, f.startDate, f.tenureMonths, asOfDate)
    }));

  return {
    member,
    summary,
    entriesChronological,
    loans,
    fds,
    counts: {
      all: entriesChronological.length,
      shares: shareCount,
      loans: loanCount,
      fds: fdCount,
      dividend: dividendCount
    }
  };
}

export interface MemberPriorLoanHistory {
  hadLoanInPreviousMonths: boolean;
  priorLoansCount: number;
  lastPriorLoanMonthKey?: string;
  lastPriorLoanAmount?: number;
}

/**
 * Checks whether a member received any loan in months strictly earlier than referenceMonthKey (YYYY-MM).
 * Members who have NOT received a loan in previous months are prioritized and highlighted dark in Loan Requests.
 */
export function getMemberPriorLoanHistory(
  memberId: string,
  referenceMonthKey: string,
  loans: BachatGatLoan[],
  transactions: BachatGatTransaction[]
): MemberPriorLoanHistory {
  const refMonth =
    /^\d{4}-\d{2}$/.test(referenceMonthKey) ? referenceMonthKey : getCurrentMonthKey();

  const priorRecords: Array<{ monthKey: string; amount: number }> = [];
  const seenLoanIds = new Set<string>();

  for (const loan of loans) {
    if (loan.memberId !== memberId) continue;
    const mk = (loan.startDate || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(mk) && mk < refMonth) {
      priorRecords.push({ monthKey: mk, amount: Number(loan.principal) || 0 });
      seenLoanIds.add(loan.id);
    }
  }

  for (const txn of transactions) {
    if (txn.memberId !== memberId || txn.type !== 'loan_disbursed') continue;
    if (txn.loanId && seenLoanIds.has(txn.loanId)) continue;
    const mk = txn.monthKey || (txn.date || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(mk) && mk < refMonth) {
      priorRecords.push({ monthKey: mk, amount: Number(txn.amount) || 0 });
    }
  }

  if (priorRecords.length === 0) {
    return {
      hadLoanInPreviousMonths: false,
      priorLoansCount: 0
    };
  }

  priorRecords.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  return {
    hadLoanInPreviousMonths: true,
    priorLoansCount: priorRecords.length,
    lastPriorLoanMonthKey: priorRecords[0].monthKey,
    lastPriorLoanAmount: priorRecords[0].amount
  };
}







