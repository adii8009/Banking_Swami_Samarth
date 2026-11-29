import { KioskTransaction } from '../types/banking';

export type TransactionFlowCategory = 'cash_out' | 'cash_in' | 'non_cash' | 'other';

export interface TypeBreakdownItem {
  type: string;
  category: TransactionFlowCategory;
  categoryLabelMr: string;
  totalCount: number;
  totalAmount: number;
  successCount: number;
  successAmount: number;
  failureCount: number;
  failureAmount: number;
  pendingCount: number;
  pendingAmount: number;
  netCashImpact: number;
  netBankImpact: number;
}

export interface StatusBreakdownItem {
  status: string;
  count: number;
  amount: number;
}

export interface TransactionAuditSummary {
  totalCount: number;
  totalAmount: number;

  // Status Breakdown (व्यवहार बरोबर झाला की नाही)
  successCount: number;
  successAmount: number;
  failureCount: number;
  failureAmount: number;
  pendingCount: number;
  pendingAmount: number;
  successRate: number; // e.g. 76.5%

  // Cash In Hand Breakdown (गल्ल्यातील रोख पैसे वाढले की कमी झाले)
  cashDisbursedCount: number; // Cash Out / Withdrawal success
  cashDisbursedAmount: number; // - Cash Out (पैसे कमी झाले)

  cashReceivedCount: number; // Cash In / Deposit / Transfer success
  cashReceivedAmount: number; // + Cash In (पैसे वाढले)

  nonCashCount: number; // Balance Enquiry / Mini Statement etc.
  nonCashAmount: number;

  netCashChange: number; // cashReceivedAmount - cashDisbursedAmount
  netCashDirection: 'increase' | 'decrease' | 'neutral';
  netCashTextMr: string;

  // Bank Settlement Account Breakdown (बँक खात्यातील बदल)
  bankAccountCredit: number; // Withdrawal credits BC settlement A/c
  bankAccountDebit: number; // Transfer / Deposit debits BC settlement A/c
  netBankChange: number; // bankAccountCredit - bankAccountDebit
  netBankDirection: 'increase' | 'decrease' | 'neutral';
  netBankTextMr: string;

  // Failed / Non-impact transactions (काहीही देवाणघेवाण झाली नाही)
  zeroImpactCount: number;
  zeroImpactAmount: number;
  zeroImpactTextMr: string;

  // Holding Delta
  initialHolding: number;
  finalHolding: number;
  holdingDelta: number;

  // Dynamic breakdowns across whatever Types & Statuses exist in the PDF
  typeBreakdown: TypeBreakdownItem[];
  statusBreakdown: StatusBreakdownItem[];
}

/**
 * Classifies any SBI Kiosk / BC report transaction type into cash flow direction.
 * Checks non-cash inquiries first so types like "AEPS Balance Enquiry" or
 * "AEPS Mini Statement" are never mistaken for cash withdrawals.
 */
export function classifyTransactionType(typeOfTransaction: string): {
  category: TransactionFlowCategory;
  categoryLabelMr: string;
} {
  const t = (typeOfTransaction || '').toLowerCase().trim();

  // 1. Non-cash inquiries / service requests / A2A fund transfers (no cash or KO Holding movement)
  if (
    t.includes('balance') ||
    t.includes('bal inq') ||
    t.includes('enquiry') ||
    t.includes('inquiry') ||
    t.includes('mini statement') ||
    t.includes('statement') ||
    t.includes('pin') ||
    t.includes('kyc') ||
    t.includes('ekyc') ||
    t.includes('seeding') ||
    t.includes('passbook') ||
    t.includes('cheque') ||
    t.includes('stop payment') ||
    t.includes('mobile update') ||
    t.includes('aadhaar link') ||
    t.includes('account service') ||
    t.includes('enroll') ||
    t.includes('aeps fund transfer')
  ) {
    return { category: 'non_cash', categoryLabelMr: 'रोख बदल नाही (सेवा / चौकशी)' };
  }

  // 2. Explicit Cash In / Deposit / Aadhaar Pay (check before generic 'aeps' so AEPS Deposit is cash_in)
  if (
    t.includes('deposit') ||
    t.includes('cash in') ||
    t.includes('cashin') ||
    t.includes('cdep') ||
    t.includes('aadhaar pay') ||
    t.includes('aadhar pay')
  ) {
    return { category: 'cash_in', categoryLabelMr: 'रोख जमा (कॅश वाढ +)' };
  }

  // 3. Cash Out / Customer Withdrawal (Cash Drawer decreases -, Bank BC A/c credits +)
  if (
    t.includes('withdrawal') ||
    t.includes('withdraw') ||
    t.includes('wdl') ||
    t.includes('cwdr') ||
    t.includes('cash out') ||
    t.includes('cashout') ||
    t.includes('payout') ||
    t.includes('aeps') ||
    t.includes('atm') ||
    t.includes('rupay') ||
    t.includes('matm') ||
    t.includes('micro atm') ||
    t.includes('pension') ||
    t.includes('dbt')
  ) {
    return { category: 'cash_out', categoryLabelMr: 'रोख वाटप (कॅश कमी -)' };
  }

  // 4. Cash In / Transfer / Remittance / Bill Payment (Cash Drawer increases +, Bank BC A/c debits -)
  if (
    t.includes('transfer') ||
    t.includes('remittance') ||
    t.includes('imps') ||
    t.includes('neft') ||
    t.includes('rtgs') ||
    t.includes('dmt') ||
    t.includes('upi') ||
    t.includes('bbps') ||
    t.includes('bill') ||
    t.includes('recharge') ||
    t.includes('emi') ||
    t.includes('loan') ||
    t.includes('insurance') ||
    t.includes('pmjjby') ||
    t.includes('pmsby') ||
    t.includes('apy') ||
    t.includes('rd') ||
    t.includes('fd') ||
    t.includes('td') ||
    t.includes('stdr') ||
    t.includes('collection') ||
    t.includes('pay')
  ) {
    return { category: 'cash_in', categoryLabelMr: 'रोख जमा (कॅश वाढ +)' };
  }

  return { category: 'other', categoryLabelMr: 'इतर व्यवहार प्रकार' };
}

/**
 * Checks whether a transaction status represents Success
 */
export function isSuccessStatus(status: string): boolean {
  const s = (status || '').toLowerCase().trim();
  return s === 'success' || s === 'completed' || s === 'approved' || s === 'settled';
}

export function isFailureStatus(status: string): boolean {
  const s = (status || '').toLowerCase().trim();
  return s === 'failure' || s === 'failed' || s === 'fail' || s === 'rejected' || s === 'declined' || s === 'reversed' || s === 'cancelled';
}

export function isReversedTransaction(txn: KioskTransaction): boolean {
  const rev = (txn.reversalStatus || '').toLowerCase().trim();
  return rev !== '' && rev !== 'null' && rev !== '-' && rev !== 'n/a' && rev !== 'no' && rev !== 'none' && (rev.includes('revers') || rev.includes('yes') || rev === 'y' || rev === 'true');
}

/**
 * Computes individual transaction cash & bank impact
 */
export function getTransactionCashImpact(txn: KioskTransaction): {
  type: 'increase' | 'decrease' | 'none';
  amount: number;
  labelMr: string;
  badgeClass: string;
  bankImpactMr: string;
  isCorrect: boolean;
  statusTextMr: string;
  flowCategory: TransactionFlowCategory;
} {
  const isSuccess = isSuccessStatus(txn.status) && !isReversedTransaction(txn);
  const { category } = classifyTransactionType(txn.typeOfTransaction);

  if (!isSuccess) {
    const reversed = isReversedTransaction(txn);
    const isPending = !isFailureStatus(txn.status) && !isSuccessStatus(txn.status);
    return {
      type: 'none',
      amount: 0,
      labelMr: reversed ? 'रिव्हर्स (₹०)' : isPending ? 'प्रलंबित (₹०)' : 'बदल नाही (₹०)',
      badgeClass: isPending
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-slate-100 text-slate-700 border-slate-200',
      bankImpactMr: reversed
        ? 'व्यवहार रिव्हर्स - बँक खात्यात निव्वळ बदल नाही (₹०)'
        : isPending
          ? 'व्यवहार प्रलंबित (Pending)'
          : 'बँकेत बदल नाही (₹०) - व्यवहार अयशस्वी',
      isCorrect: false,
      statusTextMr: reversed ? 'रिव्हर्स (पैसे परत)' : isPending ? 'प्रलंबित (Pending)' : 'अयशस्वी (काहीही वजा नाही)',
      flowCategory: category
    };
  }

  if (category === 'cash_out' && txn.amount > 0) {
    return {
      type: 'decrease',
      amount: -txn.amount,
      labelMr: `रोख कमी (-₹${txn.amount.toLocaleString('en-IN')})`,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 font-bold',
      bankImpactMr: `बँक खात्यात जमा (+₹${txn.amount.toLocaleString('en-IN')})`,
      isCorrect: true,
      statusTextMr: 'व्यवहार यशस्वी (ग्राहकास पैसे दिले)',
      flowCategory: category
    };
  }

  if (category === 'cash_in' && txn.amount > 0) {
    return {
      type: 'increase',
      amount: txn.amount,
      labelMr: `रोख वाढ (+₹${txn.amount.toLocaleString('en-IN')})`,
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 font-bold',
      bankImpactMr: `बँक खात्यातून नावे (-₹${txn.amount.toLocaleString('en-IN')})`,
      isCorrect: true,
      statusTextMr: 'व्यवहार यशस्वी (ग्राहकाकडून पैसे स्वीकारले)',
      flowCategory: category
    };
  }

  return {
    type: 'none',
    amount: 0,
    labelMr: 'बदल नाही (₹०)',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    bankImpactMr: category === 'non_cash' ? 'गैर-रोख सेवा (शिल्लक/स्टेटमेंट)' : 'रोख बदलाची नोंद नाही',
    isCorrect: isSuccess,
    statusTextMr: isSuccess ? 'व्यवहार यशस्वी (गैर-रोख)' : 'अयशस्वी',
    flowCategory: category
  };
}

/**
 * Computes full audit, cash reconciliation, and dynamic per-type / per-status breakdown
 */
export function auditKioskTransactions(txns: KioskTransaction[]): TransactionAuditSummary {
  const totalCount = txns.length;
  const totalAmount = txns.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  let successCount = 0;
  let successAmount = 0;
  let failureCount = 0;
  let failureAmount = 0;
  let pendingCount = 0;
  let pendingAmount = 0;

  let cashDisbursedCount = 0;
  let cashDisbursedAmount = 0;
  let cashReceivedCount = 0;
  let cashReceivedAmount = 0;
  let nonCashCount = 0;
  let nonCashAmount = 0;

  const typeMap = new Map<string, TypeBreakdownItem>();
  const statusMap = new Map<string, StatusBreakdownItem>();

  for (const txn of txns) {
    const amt = Number(txn.amount) || 0;
    const typeName = (txn.typeOfTransaction || 'Other').trim();
    const statusName = (txn.status || 'Unknown').trim();
    const { category, categoryLabelMr } = classifyTransactionType(typeName);
    const reversed = isReversedTransaction(txn);
    const succ = isSuccessStatus(statusName) && !reversed;
    const fail = isFailureStatus(statusName) || reversed;

    if (succ) {
      successCount++;
      successAmount += amt;
    } else if (fail) {
      failureCount++;
      failureAmount += amt;
    } else {
      pendingCount++;
      pendingAmount += amt;
    }

    // Initialize type breakdown bucket
    if (!typeMap.has(typeName)) {
      typeMap.set(typeName, {
        type: typeName,
        category,
        categoryLabelMr,
        totalCount: 0,
        totalAmount: 0,
        successCount: 0,
        successAmount: 0,
        failureCount: 0,
        failureAmount: 0,
        pendingCount: 0,
        pendingAmount: 0,
        netCashImpact: 0,
        netBankImpact: 0
      });
    }
    const tb = typeMap.get(typeName)!;
    tb.totalCount++;
    tb.totalAmount += amt;

    if (succ) {
      tb.successCount++;
      tb.successAmount += amt;
      if (category === 'cash_out') {
        cashDisbursedCount++;
        cashDisbursedAmount += amt;
        tb.netCashImpact -= amt;
        tb.netBankImpact += amt;
      } else if (category === 'cash_in') {
        cashReceivedCount++;
        cashReceivedAmount += amt;
        tb.netCashImpact += amt;
        tb.netBankImpact -= amt;
      } else {
        nonCashCount++;
        nonCashAmount += amt;
      }
    } else if (fail) {
      tb.failureCount++;
      tb.failureAmount += amt;
    } else {
      tb.pendingCount++;
      tb.pendingAmount += amt;
    }

    // Status bucket
    if (!statusMap.has(statusName)) {
      statusMap.set(statusName, { status: statusName, count: 0, amount: 0 });
    }
    const sb = statusMap.get(statusName)!;
    sb.count++;
    sb.amount += amt;
  }

  const successRate = totalCount > 0 ? Math.round((successCount / totalCount) * 1000) / 10 : 0;

  // Net Cash In Hand Change
  const netCashChange = cashReceivedAmount - cashDisbursedAmount;
  let netCashDirection: 'increase' | 'decrease' | 'neutral' = 'neutral';
  let netCashTextMr = 'गल्ल्यातील कॅशमध्ये कोणताही फरक नाही (₹०)';

  if (netCashChange < 0) {
    netCashDirection = 'decrease';
    netCashTextMr = `गल्ल्यातील रोख कॅश ₹${Math.abs(netCashChange).toLocaleString('en-IN')} ने कमी झाली (रोख वाटप जास्त झाले)`;
  } else if (netCashChange > 0) {
    netCashDirection = 'increase';
    netCashTextMr = `गल्ल्यातील रोख कॅश ₹${netCashChange.toLocaleString('en-IN')} ने वाढली (रोख जमा जास्त झाली)`;
  }

  // Bank BC Account Change (Opposite of Cash drawer)
  const bankAccountCredit = cashDisbursedAmount; // Customer took cash, bank credited BC
  const bankAccountDebit = cashReceivedAmount; // Customer gave cash, bank debited BC
  const netBankChange = bankAccountCredit - bankAccountDebit;
  let netBankDirection: 'increase' | 'decrease' | 'neutral' = 'neutral';
  let netBankTextMr = 'बँक खात्यात कोणताही फरक नाही (₹०)';

  if (netBankChange > 0) {
    netBankDirection = 'increase';
    netBankTextMr = `बँक सेटलमेंट खात्यात ₹${netBankChange.toLocaleString('en-IN')} जमा वाढले (+ Credit)`;
  } else if (netBankChange < 0) {
    netBankDirection = 'decrease';
    netBankTextMr = `बँक सेटलमेंट खात्यातून ₹${Math.abs(netBankChange).toLocaleString('en-IN')} नावे झाले (- Debit)`;
  }

  const zeroImpactCount = failureCount + pendingCount + nonCashCount;
  const zeroImpactAmount = failureAmount + pendingAmount + nonCashAmount;
  const zeroImpactTextMr =
    failureCount > 0 || pendingCount > 0
      ? `${failureCount} अयशस्वी${pendingCount > 0 ? ` व ${pendingCount} प्रलंबित` : ''} व्यवहार - ग्राहकाचे किंवा ऑपरेटरचे कोणतेही पैसे कट झालेले नाहीत (₹० बदल).`
      : 'निवडलेल्या नोंदींमध्ये कोणताही अयशस्वी व्यवहार नाही.';

  // Holdings (ignore NA / missing cells)
  const validHoldingTxns = txns.filter(t => !t.koHoldingMissing);
  const initialHolding = validHoldingTxns.length > 0 ? validHoldingTxns[0].koHolding : 0;
  const finalHolding = validHoldingTxns.length > 0 ? validHoldingTxns[validHoldingTxns.length - 1].koHolding : 0;
  const holdingDelta = finalHolding - initialHolding;

  const typeBreakdown = Array.from(typeMap.values()).sort((a, b) => b.totalCount - a.totalCount);
  const statusBreakdown = Array.from(statusMap.values()).sort((a, b) => b.count - a.count);

  return {
    totalCount,
    totalAmount,
    successCount,
    successAmount,
    failureCount,
    failureAmount,
    pendingCount,
    pendingAmount,
    successRate,
    cashDisbursedCount,
    cashDisbursedAmount,
    cashReceivedCount,
    cashReceivedAmount,
    nonCashCount,
    nonCashAmount,
    netCashChange,
    netCashDirection,
    netCashTextMr,
    bankAccountCredit,
    bankAccountDebit,
    netBankChange,
    netBankDirection,
    netBankTextMr,
    zeroImpactCount,
    zeroImpactAmount,
    zeroImpactTextMr,
    initialHolding,
    finalHolding,
    holdingDelta,
    typeBreakdown,
    statusBreakdown
  };
}

/**
 * Parses SBI KO dateTime string ("DD-MM-YYYY hh:mm:ss AM/PM" or 24h) into epoch ms for chronological sorting.
 */
export function parseKioskDateTimeMs(dateTimeStr: string): number {
  if (!dateTimeStr) return 0;
  const m = dateTimeStr.match(
    /(\d{2})[-/](\d{2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?/i
  );
  if (!m) return 0;
  const day = parseInt(m[1], 10);
  const month = parseInt(m[2], 10) - 1;
  const year = parseInt(m[3], 10);
  let hour = m[4] ? parseInt(m[4], 10) : 0;
  const minute = m[5] ? parseInt(m[5], 10) : 0;
  const second = m[6] ? parseInt(m[6], 10) : 0;
  const ampm = m[7]?.toUpperCase();
  if (ampm === 'PM' && hour < 12) hour += 12;
  if (ampm === 'AM' && hour === 12) hour = 0;
  const dt = new Date(year, month, day, hour, minute, second);
  return Number.isNaN(dt.getTime()) ? 0 : dt.getTime();
}

/**
 * Returns the expected net change to KO Holding for a single transaction:
 * - Success & cash_in (Money Transfer / Cash Deposit / Aadhaar Pay): +amount (जमा)
 * - Success & cash_out (AEPS Withdrawal / Card Withdrawal): -amount (कपात)
 * - Failure / Pending / Reversed / Non-cash enquiry: 0
 */
export function getTransactionHoldingDelta(txn: KioskTransaction): number {
  const isSuccess = isSuccessStatus(txn.status) && !isReversedTransaction(txn);
  if (!isSuccess) return 0;
  const amt = Number(txn.amount) || 0;
  if (amt <= 0) return 0;
  const { category } = classifyTransactionType(txn.typeOfTransaction);
  if (category === 'cash_in') return amt;
  if (category === 'cash_out') return -amt;
  return 0;
}

export type RunningReconciliationStatus = 'matched' | 'excess' | 'short' | 'unverified';

export interface TxnRunningReconciliationRow {
  txnKey: string;
  srNo: number;
  dateKey: string;
  openingBefore: number;
  delta: number;
  deltaType: 'credit' | 'debit' | 'none';
  expectedAfter: number;
  reportedAfter: number;
  cumulativeBalance: number;
  discrepancy: number; // reportedAfter - expectedAfter (>0 जास्त, <0 कमी)
  status: RunningReconciliationStatus;
  isConcurrentSwap?: boolean;
  noteMr: string;
}

export interface RunningBalanceAuditResult {
  openingBalance: number;
  openingSource: 'pdf_header' | 'derived_first_row' | 'manual';
  totalCredited: number;
  totalDebited: number;
  netExpectedDelta: number;
  expectedClosingBalance: number;
  reportedClosingBalance: number;
  netDiscrepancy: number;
  matchedCount: number;
  mismatchCount: number;
  excessCount: number;
  shortCount: number;
  swapCount: number;
  hasReportedHoldings: boolean;
  orderedTransactions: KioskTransaction[];
  rows: TxnRunningReconciliationRow[];
  byTxnKey: Map<string, TxnRunningReconciliationRow>;
}

/**
 * Performs sequential Opening -> Credit/Debit -> Closing balance reconciliation
 * across chronologically ordered KO transactions. Highlights any row where
 * (Previous Balance + Current Txn Delta) differs from PDF's reported KO Holding,
 * while safely carrying forward across Failure / NA holding rows and
 * detecting 2-row concurrent settlement swaps (server timestamp vs holding update order).
 */
export function reconcileKioskRunningBalances(
  txns: KioskTransaction[],
  options?: {
    customOpeningBalance?: number | null;
    pdfHeaderOpeningBalance?: number | null;
  }
): RunningBalanceAuditResult {
  const ordered = [...txns].sort((a, b) => {
    const dtDiff = parseKioskDateTimeMs(a.dateTime) - parseKioskDateTimeMs(b.dateTime);
    if (dtDiff !== 0) return dtDiff;
    return (a.srNo || 0) - (b.srNo || 0);
  });

  const isRowHoldingValid = (t: KioskTransaction): boolean =>
    !t.koHoldingMissing &&
    typeof t.koHolding === 'number' &&
    !Number.isNaN(t.koHolding) &&
    (t.koHolding !== 0 || ordered.some(x => x.koHoldingMissing));

  const hasReportedHoldings = ordered.some(isRowHoldingValid);

  const getDateKeyForRow = (t: KioskTransaction): string =>
    t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)
      ? t.dateKey
      : t.dateTime?.slice(0, 10) || '';

  const deriveOpeningForSlice = (startIdx: number, sameDateOnly: boolean): number | null => {
    const targetDk = getDateKeyForRow(ordered[startIdx]);
    let cumDelta = 0;
    for (let j = startIdx; j < ordered.length; j++) {
      if (sameDateOnly && getDateKeyForRow(ordered[j]) !== targetDk) break;
      cumDelta += getTransactionHoldingDelta(ordered[j]);
      if (isRowHoldingValid(ordered[j])) {
        return Math.round(((Number(ordered[j].koHolding) || 0) - cumDelta) * 100) / 100;
      }
    }
    return null;
  };

  let openingBalance = 0;
  let openingSource: 'pdf_header' | 'derived_first_row' | 'manual' = 'derived_first_row';

  if (options?.customOpeningBalance != null && Number.isFinite(options.customOpeningBalance)) {
    openingBalance = options.customOpeningBalance;
    openingSource = 'manual';
  } else if (
    options?.pdfHeaderOpeningBalance != null &&
    Number.isFinite(options.pdfHeaderOpeningBalance)
  ) {
    openingBalance = options.pdfHeaderOpeningBalance;
    openingSource = 'pdf_header';
  } else if (ordered.length > 0 && hasReportedHoldings) {
    openingBalance = deriveOpeningForSlice(0, false) ?? 0;
    openingSource = 'derived_first_row';
  }

  const rows: TxnRunningReconciliationRow[] = [];
  const byTxnKey = new Map<string, TxnRunningReconciliationRow>();

  let totalCredited = 0;
  let totalDebited = 0;
  let matchedCount = 0;
  let mismatchCount = 0;
  let excessCount = 0;
  let shortCount = 0;
  let swapCount = 0;
  let runningCumulative = openingBalance;
  let lastValidReportedAfter = openingBalance;
  let lastValidHoldingSeen = hasReportedHoldings ? openingBalance : 0;
  let prevDateKey = '';

  for (let i = 0; i < ordered.length; i++) {
    const txn = ordered[i];
    const txnKey = txn.id || `SR-${txn.srNo}`;
    const dk = getDateKeyForRow(txn);
    const delta = getTransactionHoldingDelta(txn);
    const deltaType: 'credit' | 'debit' | 'none' =
      delta > 0 ? 'credit' : delta < 0 ? 'debit' : 'none';

    if (delta > 0) totalCredited += delta;
    else if (delta < 0) totalDebited += Math.abs(delta);

    let openingBefore: number;
    if (i === 0) {
      openingBefore = openingBalance;
    } else if (dk && prevDateKey && dk !== prevDateKey && hasReportedHoldings) {
      // Multi-date view boundary: derive that date's own pre-txn holding from its first valid row
      openingBefore = deriveOpeningForSlice(i, true) ?? lastValidReportedAfter;
    } else {
      const prevRow = rows[i - 1];
      openingBefore = hasReportedHoldings ? lastValidReportedAfter : prevRow.expectedAfter;
    }

    const expectedAfter = Math.round((openingBefore + delta) * 100) / 100;
    runningCumulative = Math.round((runningCumulative + delta) * 100) / 100;

    // Check for 2-row concurrent settlement swap (txn i and txn i+1 updated KO Holding in reverse order)
    const nextTxn = i + 1 < ordered.length ? ordered[i + 1] : null;
    if (
      hasReportedHoldings &&
      nextTxn &&
      getDateKeyForRow(nextTxn) === dk &&
      isRowHoldingValid(txn) &&
      isRowHoldingValid(nextTxn)
    ) {
      const nextDelta = getTransactionHoldingDelta(nextTxn);
      const currReported = Number(txn.koHolding) || 0;
      const nextReported = Number(nextTxn.koHolding) || 0;
      const normalMatch = Math.abs(currReported - expectedAfter) < 0.01;
      const nextSettledFirst = Math.abs(openingBefore + nextDelta - nextReported) < 0.01;
      const currSettledSecond = Math.abs(nextReported + delta - currReported) < 0.01;

      if (!normalMatch && nextSettledFirst && currSettledSecond && delta !== 0 && nextDelta !== 0) {
        const nextTxnKey = nextTxn.id || `SR-${nextTxn.srNo}`;
        const nextDeltaType: 'credit' | 'debit' | 'none' =
          nextDelta > 0 ? 'credit' : nextDelta < 0 ? 'debit' : 'none';

        if (nextDelta > 0) totalCredited += nextDelta;
        else if (nextDelta < 0) totalDebited += Math.abs(nextDelta);

        const row1: TxnRunningReconciliationRow = {
          txnKey,
          srNo: txn.srNo,
          dateKey: dk,
          openingBefore,
          delta,
          deltaType,
          expectedAfter: currReported,
          reportedAfter: currReported,
          cumulativeBalance: runningCumulative,
          discrepancy: 0,
          status: 'matched',
          isConcurrentSwap: true,
          noteMr: `वेळेचा क्रम बदल (Sr #${nextTxn.srNo} आधी अपडेट झाले, एकत्रित शिल्लक तंतोतंत जुळली ✓)`
        };

        runningCumulative = Math.round((runningCumulative + nextDelta) * 100) / 100;
        const row2: TxnRunningReconciliationRow = {
          txnKey: nextTxnKey,
          srNo: nextTxn.srNo,
          dateKey: dk,
          openingBefore,
          delta: nextDelta,
          deltaType: nextDeltaType,
          expectedAfter: nextReported,
          reportedAfter: nextReported,
          cumulativeBalance: runningCumulative,
          discrepancy: 0,
          status: 'matched',
          isConcurrentSwap: true,
          noteMr: `वेळेचा क्रम बदल (Sr #${txn.srNo} पेक्षा आधी शिल्लक अपडेट — एकूण ० तफावत ✓)`
        };

        rows.push(row1, row2);
        byTxnKey.set(txnKey, row1);
        byTxnKey.set(nextTxnKey, row2);
        matchedCount += 2;
        swapCount += 1;
        // True settled holding after both concurrent transactions is currReported
        lastValidReportedAfter = currReported;
        lastValidHoldingSeen = currReported;
        prevDateKey = dk;
        i += 1;
        continue;
      }
    }

    const rowHasHolding = hasReportedHoldings && isRowHoldingValid(txn);
    let reportedAfter: number;
    let discrepancy = 0;
    let status: RunningReconciliationStatus = 'matched';
    let noteMr = 'अगोदरची रक्कम व चालू व्यवहार तंतोतंत जुळले ✓';

    if (!hasReportedHoldings) {
      reportedAfter = expectedAfter;
      status = 'unverified';
      noteMr = 'PDF मधील KO Holding उपलब्ध नाही';
    } else if (!rowHasHolding) {
      // PDF reports "NA" for Failure / non-cash service rows — carry baseline forward cleanly
      reportedAfter = expectedAfter;
      status = 'unverified';
      noteMr = 'KO Holding: NA (अयशस्वी / गैर-रोख व्यवहार — शिल्लक अपरिवर्तित)';
      lastValidReportedAfter = expectedAfter;
    } else {
      reportedAfter = Number(txn.koHolding) || 0;
      const rawDiff = Math.round((reportedAfter - expectedAfter) * 100) / 100;
      discrepancy = Math.abs(rawDiff) < 0.01 ? 0 : rawDiff;

      if (discrepancy > 0) {
        status = 'excess';
        excessCount++;
        mismatchCount++;
        noteMr = `रक्कम जास्त: अपेक्षित ₹${expectedAfter.toLocaleString('en-IN')}, PDF शिल्लक ₹${reportedAfter.toLocaleString('en-IN')} (+₹${discrepancy.toLocaleString('en-IN')})`;
      } else if (discrepancy < 0) {
        status = 'short';
        shortCount++;
        mismatchCount++;
        noteMr = `रक्कम कमी: अपेक्षित ₹${expectedAfter.toLocaleString('en-IN')}, PDF शिल्लक ₹${reportedAfter.toLocaleString('en-IN')} (-₹${Math.abs(discrepancy).toLocaleString('en-IN')})`;
      } else {
        matchedCount++;
      }

      lastValidReportedAfter = reportedAfter;
      lastValidHoldingSeen = reportedAfter;
    }

    const row: TxnRunningReconciliationRow = {
      txnKey,
      srNo: txn.srNo,
      dateKey: dk,
      openingBefore,
      delta,
      deltaType,
      expectedAfter,
      reportedAfter,
      cumulativeBalance: runningCumulative,
      discrepancy,
      status,
      noteMr
    };

    rows.push(row);
    byTxnKey.set(txnKey, row);
    prevDateKey = dk;
  }

  const netExpectedDelta = totalCredited - totalDebited;
  const expectedClosingBalance = Math.round((openingBalance + netExpectedDelta) * 100) / 100;
  const reportedClosingBalance =
    ordered.length > 0 && hasReportedHoldings
      ? lastValidHoldingSeen
      : expectedClosingBalance;
  const rawNetDiff = hasReportedHoldings
    ? Math.round((reportedClosingBalance - expectedClosingBalance) * 100) / 100
    : 0;
  const netDiscrepancy = Math.abs(rawNetDiff) < 0.01 ? 0 : rawNetDiff;

  return {
    openingBalance,
    openingSource,
    totalCredited,
    totalDebited,
    netExpectedDelta,
    expectedClosingBalance,
    reportedClosingBalance,
    netDiscrepancy,
    matchedCount,
    mismatchCount,
    excessCount,
    shortCount,
    swapCount,
    hasReportedHoldings,
    orderedTransactions: ordered,
    rows,
    byTxnKey
  };
}

export interface KioskInvestigationFlag {
  flaggedAt: string; // ISO
  note?: string;
}

export interface TxnDeviationInfo {
  txnKey: string;
  amount: number;
  mean: number;
  stdDev: number;
  zScore: number;
  ratioToMean: number;
  direction: 'high' | 'low' | 'normal';
  isDeviating: boolean;
  reasonMr: string;
  reasonEn: string;
}

export interface BatchDeviationAnalysis {
  mean: number;
  stdDev: number;
  highThreshold: number;
  lowThreshold: number;
  sampleCount: number;
  deviatingCount: number;
  byTxnKey: Map<string, TxnDeviationInfo>;
}

export function getKioskTxnFlagKey(txn: KioskTransaction): string {
  const dk =
    txn.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(txn.dateKey)
      ? txn.dateKey
      : txn.dateTime && /^\d{2}-\d{2}-\d{4}/.test(txn.dateTime)
        ? txn.dateTime.slice(0, 10)
        : '';
  if (txn.referenceNumber && txn.referenceNumber !== 'null' && txn.referenceNumber.trim()) {
    return `${dk}|${txn.referenceNumber.trim()}`;
  }
  return `${dk}|${txn.id || `SR-${txn.srNo}`}`;
}

/**
 * Analyzes positive-amount Kiosk transactions to detect transactions whose amounts
 * deviate significantly from the batch average (> 2.0 standard deviations or >= 3x mean
 * when stdDev > 0, or extreme low outliers when distribution is tight).
 */
export function analyzeKioskAmountDeviations(
  txns: KioskTransaction[],
  zThreshold: number = 2.0
): BatchDeviationAnalysis {
  const byTxnKey = new Map<string, TxnDeviationInfo>();
  const validAmounts = txns
    .map(t => Number(t.amount) || 0)
    .filter(a => a > 0);

  const sampleCount = validAmounts.length;
  if (sampleCount < 3) {
    return {
      mean: sampleCount > 0 ? Math.round(validAmounts.reduce((s, a) => s + a, 0) / sampleCount) : 0,
      stdDev: 0,
      highThreshold: 0,
      lowThreshold: 0,
      sampleCount,
      deviatingCount: 0,
      byTxnKey
    };
  }

  const mean = validAmounts.reduce((sum, a) => sum + a, 0) / sampleCount;
  const variance = validAmounts.reduce((sum, a) => sum + Math.pow(a - mean, 2), 0) / sampleCount;
  const stdDev = Math.sqrt(variance);
  const highThreshold = Math.round(mean + zThreshold * stdDev);
  const lowThreshold = Math.max(0, Math.round(mean - zThreshold * stdDev));

  let deviatingCount = 0;

  for (const txn of txns) {
    const key = txn.id || `SR-${txn.srNo}`;
    const amt = Number(txn.amount) || 0;

    if (amt <= 0 || stdDev <= 0 || mean <= 0) {
      byTxnKey.set(key, {
        txnKey: key,
        amount: amt,
        mean: Math.round(mean),
        stdDev: Math.round(stdDev),
        zScore: 0,
        ratioToMean: mean > 0 ? amt / mean : 1,
        direction: 'normal',
        isDeviating: false,
        reasonMr: '',
        reasonEn: ''
      });
      continue;
    }

    const zScore = (amt - mean) / stdDev;
    const ratioToMean = amt / mean;
    const isHighOutlier = zScore >= zThreshold || (amt >= mean * 3 && amt >= mean + 1.5 * stdDev);
    const isLowOutlier = zScore <= -zThreshold && lowThreshold > 0 && amt <= lowThreshold;
    const isDeviating = isHighOutlier || isLowOutlier;

    if (isDeviating) deviatingCount++;

    const direction: 'high' | 'low' | 'normal' = isHighOutlier
      ? 'high'
      : isLowOutlier
        ? 'low'
        : 'normal';

    const roundedMean = Math.round(mean);
    const ratioStr = ratioToMean >= 1 ? `${ratioToMean.toFixed(1)}x` : `${Math.round(ratioToMean * 100)}%`;

    byTxnKey.set(key, {
      txnKey: key,
      amount: amt,
      mean: roundedMean,
      stdDev: Math.round(stdDev),
      zScore: Math.round(zScore * 100) / 100,
      ratioToMean: Math.round(ratioToMean * 10) / 10,
      direction,
      isDeviating,
      reasonMr: isHighOutlier
        ? `सरासरी ₹${roundedMean.toLocaleString('en-IN')} पेक्षा जास्त (${ratioStr} • +${zScore.toFixed(1)}σ)`
        : isLowOutlier
          ? `सरासरी ₹${roundedMean.toLocaleString('en-IN')} पेक्षा खूप कमी (${zScore.toFixed(1)}σ)`
          : '',
      reasonEn: isHighOutlier
        ? `${ratioStr} of avg ₹${roundedMean.toLocaleString('en-IN')} (+${zScore.toFixed(1)}σ)`
        : isLowOutlier
          ? `Well below avg ₹${roundedMean.toLocaleString('en-IN')} (${zScore.toFixed(1)}σ)`
          : ''
    });
  }

  return {
    mean: Math.round(mean),
    stdDev: Math.round(stdDev),
    highThreshold,
    lowThreshold,
    sampleCount,
    deviatingCount,
    byTxnKey
  };
}

// ===================== Monthly Comparison Across All Saved Menus =====================

const MARATHI_MONTHS = [
  'जानेवारी',
  'फेब्रुवारी',
  'मार्च',
  'एप्रिल',
  'मे',
  'जून',
  'जुलै',
  'ऑगस्ट',
  'सप्टेंबर',
  'ऑक्टोबर',
  'नोव्हेंबर',
  'डिसेंबर'
];

const ENGLISH_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

export function extractKioskMonthKey(txn: KioskTransaction, fallbackDate = '10-11-2026'): string {
  const dk =
    txn.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(txn.dateKey)
      ? txn.dateKey
      : txn.dateTime && /^\d{2}-\d{2}-\d{4}/.test(txn.dateTime)
        ? txn.dateTime.slice(0, 10)
        : fallbackDate;
  const m = dk.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}`;
  return '2026-11';
}

export function getPreviousCalendarMonthKey(monthKey: string): string {
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  let year = Number(m[1]);
  let month = Number(m[2]) - 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatMonthKeyLabel(monthKey: string, lang: 'mr' | 'en' = 'mr'): string {
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const year = m[1];
  const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
  return lang === 'mr'
    ? `${MARATHI_MONTHS[monthIdx]} ${year}`
    : `${ENGLISH_MONTHS[monthIdx]} ${year}`;
}

export interface MonthlyMenuComparisonRow {
  menuType: string;
  category: TransactionFlowCategory;
  prevAmount: number;
  currAmount: number;
  amountDiff: number;
  amountPctChange: number | null;
  prevCount: number;
  currCount: number;
  countDiff: number;
  countPctChange: number | null;
}

export interface MonthlyOptionItem {
  monthKey: string;
  labelMr: string;
  labelEn: string;
  txnCount: number;
  hasSavedData: boolean;
}

export interface MonthlyKioskComparisonResult {
  availableMonths: MonthlyOptionItem[];
  prevMonthKey: string;
  currMonthKey: string;
  prevMonthLabelMr: string;
  currMonthLabelMr: string;
  prevMonthLabelEn: string;
  currMonthLabelEn: string;
  prevMonthHasData: boolean;
  currMonthHasData: boolean;
  rows: MonthlyMenuComparisonRow[];
  totals: {
    prevAmount: number;
    currAmount: number;
    amountDiff: number;
    prevCount: number;
    currCount: number;
    countDiff: number;
  };
  topIncreaseAmountMenu: MonthlyMenuComparisonRow | null;
  topDecreaseAmountMenu: MonthlyMenuComparisonRow | null;
  topIncreaseCountMenu: MonthlyMenuComparisonRow | null;
  topDecreaseCountMenu: MonthlyMenuComparisonRow | null;
}

export function buildMonthlyKioskComparison(
  transactions: KioskTransaction[],
  options?: {
    prevMonthKey?: string;
    currMonthKey?: string;
    statusFilter?: 'success' | 'all';
    sortBy?: 'volume' | 'diff' | 'name';
    settlementDecisions?: Record<string, 'yes' | 'no'>;
    lang?: 'mr' | 'en';
  }
): MonthlyKioskComparisonResult {
  const statusFilter = options?.statusFilter || 'success';
  const sortBy = options?.sortBy || 'volume';
  const settlementDecisions = options?.settlementDecisions || {};
  const bankSettlementLabel =
    options?.lang === 'en' ? 'Bank Settlement' : 'बँक सेटलमेन्ट';

  const isExplicitSettlementType = (rawType: string): boolean => {
    const low = (rawType || '').toLowerCase();
    return low.includes('settlement') || low.includes('सेटल');
  };

  const monthCounts = new Map<string, number>();
  const canonicalMenuNames = new Map<string, string>();
  const allMenusInOrder: string[] = [];

  for (const t of transactions) {
    const mk = extractKioskMonthKey(t);
    monthCounts.set(mk, (monthCounts.get(mk) || 0) + 1);

    const rawMenu = (t.typeOfTransaction || 'Other').trim() || 'Other';
    const normalizedMenu = isExplicitSettlementType(rawMenu)
      ? bankSettlementLabel
      : rawMenu;
    const lowerMenu = normalizedMenu.toLowerCase();
    if (!canonicalMenuNames.has(lowerMenu)) {
      canonicalMenuNames.set(lowerMenu, normalizedMenu);
      allMenusInOrder.push(normalizedMenu);
    }
  }

  // Always include 'बँक सेटलमेन्ट' menu when saved transactions exist
  if (transactions.length > 0 && !canonicalMenuNames.has(bankSettlementLabel.toLowerCase())) {
    canonicalMenuNames.set(bankSettlementLabel.toLowerCase(), bankSettlementLabel);
    allMenusInOrder.push(bankSettlementLabel);
  }

  // Determine default current & previous months from saved data (and calendar fallback)
  const savedMonthsDesc = Array.from(monthCounts.keys()).sort((a, b) => b.localeCompare(a));
  const now = new Date();
  const realNowMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const defaultCurrMonth =
    savedMonthsDesc.includes(realNowMonthKey)
      ? realNowMonthKey
      : savedMonthsDesc[0] || realNowMonthKey;

  const currIdx = savedMonthsDesc.indexOf(defaultCurrMonth);
  const previousSavedMonth =
    currIdx >= 0 && currIdx + 1 < savedMonthsDesc.length
      ? savedMonthsDesc[currIdx + 1]
      : undefined;
  const defaultPrevMonth = previousSavedMonth || getPreviousCalendarMonthKey(defaultCurrMonth);

  const currMonthKey = options?.currMonthKey || defaultCurrMonth;
  const prevMonthKey = options?.prevMonthKey || defaultPrevMonth;

  // Ensure both selected/default months appear in dropdown options even if one has 0 saved txns yet
  const optionKeys = new Set<string>([
    ...savedMonthsDesc,
    defaultCurrMonth,
    defaultPrevMonth,
    currMonthKey,
    prevMonthKey
  ]);

  const availableMonths: MonthlyOptionItem[] = Array.from(optionKeys)
    .sort((a, b) => b.localeCompare(a))
    .map(mk => {
      const txnCount = monthCounts.get(mk) || 0;
      return {
        monthKey: mk,
        labelMr: formatMonthKeyLabel(mk, 'mr'),
        labelEn: formatMonthKeyLabel(mk, 'en'),
        txnCount,
        hasSavedData: txnCount > 0
      };
    });

  // Initialize buckets for ALL distinct menus so every menu is always visible
  const buckets = new Map<
    string,
    { prevAmount: number; currAmount: number; prevCount: number; currCount: number }
  >();
  for (const menu of allMenusInOrder) {
    buckets.set(menu.toLowerCase(), {
      prevAmount: 0,
      currAmount: 0,
      prevCount: 0,
      currCount: 0
    });
  }

  for (const t of transactions) {
    if (statusFilter === 'success' && (!isSuccessStatus(t.status) || isReversedTransaction(t))) {
      continue;
    }
    const mk = extractKioskMonthKey(t);
    if (mk !== prevMonthKey && mk !== currMonthKey) continue;

    const rawMenu = (t.typeOfTransaction || 'Other').trim() || 'Other';
    const normalizedMenu = isExplicitSettlementType(rawMenu)
      ? bankSettlementLabel
      : rawMenu;
    const b = buckets.get(normalizedMenu.toLowerCase());
    if (!b) continue;

    const amt = Number(t.amount) || 0;
    if (mk === prevMonthKey) {
      b.prevAmount += amt;
      b.prevCount += 1;
    }
    if (mk === currMonthKey) {
      b.currAmount += amt;
      b.currCount += 1;
    }
  }

  // Detect Bank Settlement Top-Ups day-by-day from KO Holding jumps for prev & curr months
  const detectSettlementTopUpsForMonth = (targetMonthKey: string): { amount: number; count: number } => {
    const byDate = new Map<string, KioskTransaction[]>();
    for (const t of transactions) {
      if (extractKioskMonthKey(t) !== targetMonthKey) continue;
      const dk =
        t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)
          ? t.dateKey
          : t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)
            ? t.dateTime.slice(0, 10)
            : '10-11-2026';
      const arr = byDate.get(dk) || [];
      arr.push(t);
      byDate.set(dk, arr);
    }

    let totalAmt = 0;
    let totalCnt = 0;
    for (const dayTxns of byDate.values()) {
      const rec = reconcileKioskRunningBalances(dayTxns);
      for (const r of rec.rows) {
        if (r.status === 'excess' && r.discrepancy >= 5000 && r.discrepancy % 100 === 0) {
          const txn = rec.orderedTransactions.find(t => (t.id || `SR-${t.srNo}`) === r.txnKey);
          const sKey = `${r.dateKey}|${txn?.referenceNumber || r.srNo}|${r.discrepancy}`;
          if (settlementDecisions[sKey] === 'no') continue;
          totalAmt += r.discrepancy;
          totalCnt += 1;
        }
      }
    }
    return { amount: totalAmt, count: totalCnt };
  };

  const settlementBucket = buckets.get(bankSettlementLabel.toLowerCase());
  if (settlementBucket) {
    const prevTopUps = detectSettlementTopUpsForMonth(prevMonthKey);
    const currTopUps = detectSettlementTopUpsForMonth(currMonthKey);
    settlementBucket.prevAmount += prevTopUps.amount;
    settlementBucket.prevCount += prevTopUps.count;
    settlementBucket.currAmount += currTopUps.amount;
    settlementBucket.currCount += currTopUps.count;
  }

  const rows: MonthlyMenuComparisonRow[] = allMenusInOrder.map(menuType => {
    const b = buckets.get(menuType.toLowerCase()) || {
      prevAmount: 0,
      currAmount: 0,
      prevCount: 0,
      currCount: 0
    };
    const amountDiff = b.currAmount - b.prevAmount;
    const countDiff = b.currCount - b.prevCount;
    const amountPctChange =
      b.prevAmount > 0 ? Math.round((amountDiff / b.prevAmount) * 1000) / 10 : null;
    const countPctChange =
      b.prevCount > 0 ? Math.round((countDiff / b.prevCount) * 1000) / 10 : null;
    const { category } = classifyTransactionType(menuType);

    return {
      menuType,
      category,
      prevAmount: b.prevAmount,
      currAmount: b.currAmount,
      amountDiff,
      amountPctChange,
      prevCount: b.prevCount,
      currCount: b.currCount,
      countDiff,
      countPctChange
    };
  });

  if (sortBy === 'name') {
    rows.sort((a, b) => a.menuType.localeCompare(b.menuType));
  } else if (sortBy === 'diff') {
    rows.sort((a, b) => {
      const diffA = Math.abs(a.amountDiff) || Math.abs(a.countDiff);
      const diffB = Math.abs(b.amountDiff) || Math.abs(b.countDiff);
      return diffB - diffA || a.menuType.localeCompare(b.menuType);
    });
  } else {
    rows.sort((a, b) => {
      const maxAmtA = Math.max(a.currAmount, a.prevAmount);
      const maxAmtB = Math.max(b.currAmount, b.prevAmount);
      if (maxAmtB !== maxAmtA) return maxAmtB - maxAmtA;
      const maxCntA = Math.max(a.currCount, a.prevCount);
      const maxCntB = Math.max(b.currCount, b.prevCount);
      if (maxCntB !== maxCntA) return maxCntB - maxCntA;
      return a.menuType.localeCompare(b.menuType);
    });
  }

  const totals = rows.reduce(
    (acc, r) => ({
      prevAmount: acc.prevAmount + r.prevAmount,
      currAmount: acc.currAmount + r.currAmount,
      amountDiff: acc.amountDiff + r.amountDiff,
      prevCount: acc.prevCount + r.prevCount,
      currCount: acc.currCount + r.currCount,
      countDiff: acc.countDiff + r.countDiff
    }),
    { prevAmount: 0, currAmount: 0, amountDiff: 0, prevCount: 0, currCount: 0, countDiff: 0 }
  );

  const positiveAmt = rows.filter(r => r.amountDiff > 0).sort((a, b) => b.amountDiff - a.amountDiff);
  const negativeAmt = rows.filter(r => r.amountDiff < 0).sort((a, b) => a.amountDiff - b.amountDiff);
  const positiveCnt = rows.filter(r => r.countDiff > 0).sort((a, b) => b.countDiff - a.countDiff);
  const negativeCnt = rows.filter(r => r.countDiff < 0).sort((a, b) => a.countDiff - b.countDiff);

  return {
    availableMonths,
    prevMonthKey,
    currMonthKey,
    prevMonthLabelMr: formatMonthKeyLabel(prevMonthKey, 'mr'),
    currMonthLabelMr: formatMonthKeyLabel(currMonthKey, 'mr'),
    prevMonthLabelEn: formatMonthKeyLabel(prevMonthKey, 'en'),
    currMonthLabelEn: formatMonthKeyLabel(currMonthKey, 'en'),
    prevMonthHasData: (monthCounts.get(prevMonthKey) || 0) > 0,
    currMonthHasData: (monthCounts.get(currMonthKey) || 0) > 0,
    rows,
    totals,
    topIncreaseAmountMenu: positiveAmt[0] || null,
    topDecreaseAmountMenu: negativeAmt[0] || null,
    topIncreaseCountMenu: positiveCnt[0] || null,
    topDecreaseCountMenu: negativeCnt[0] || null
  };
}

// ===================== 3-Item Monthly Kiosk Target Tracker =====================

export type KioskTargetMenuId = 'initial_deposit' | 'sss_enroll' | 'apy';

export interface KioskTargetRow {
  id: KioskTargetMenuId;
  labelMr: string;
  labelEn: string;
  shortLabelMr: string;
  shortLabelEn: string;
  targetCount: number;
  pdfCount: number;
  manualCount: number;
  actualCount: number;
  achievedCapped: number;
  remainingCount: number; // किती कमी आहेत
  excessCount: number;
  totalAmount: number;
  progressPct: number;
  isMet: boolean;
}

export const DEFAULT_KIOSK_TARGETS: Record<KioskTargetMenuId, number> = {
  initial_deposit: 15,
  sss_enroll: 36,
  apy: 6
};

export function matchKioskTargetMenu(txn: KioskTransaction): KioskTargetMenuId | null {
  const typeLower = (txn.typeOfTransaction || '').toLowerCase().trim();
  const remarksLower = (txn.remarks || '').toLowerCase();

  // Check APY first so "APY Enrollment" matches APY instead of SSS Enrollment
  if (
    /\bapy\b/.test(typeLower) ||
    typeLower.includes('atal pension') ||
    typeLower.includes('अटल पेन्शन') ||
    /\bapy\b/.test(remarksLower)
  ) {
    return 'apy';
  }

  // Customer enroll for SSS / Social Security Schemes
  if (
    typeLower.includes('sss') ||
    typeLower.includes('enroll') ||
    typeLower.includes('enrol') ||
    typeLower.includes('social security') ||
    typeLower.includes('pmjjby') ||
    typeLower.includes('pmsby')
  ) {
    return 'sss_enroll';
  }

  // Initial Deposit
  if (
    typeLower.includes('initial deposit') ||
    typeLower.includes('initial dep') ||
    typeLower.includes('initial_deposit')
  ) {
    return 'initial_deposit';
  }

  return null;
}

export function buildKioskTargetProgress(
  transactions: KioskTransaction[],
  options?: {
    statusFilter?: 'success' | 'all';
    customTargets?: Partial<Record<KioskTargetMenuId, number>>;
    manualCounts?: Partial<Record<KioskTargetMenuId, number>>;
  }
): {
  rows: KioskTargetRow[];
  totalTarget: number;
  totalActual: number;
  totalRemaining: number;
  overallPct: number;
} {
  const statusFilter = options?.statusFilter || 'success';
  const targets: Record<KioskTargetMenuId, number> = {
    initial_deposit: options?.customTargets?.initial_deposit ?? DEFAULT_KIOSK_TARGETS.initial_deposit,
    sss_enroll: options?.customTargets?.sss_enroll ?? DEFAULT_KIOSK_TARGETS.sss_enroll,
    apy: options?.customTargets?.apy ?? DEFAULT_KIOSK_TARGETS.apy
  };
  const manual: Record<KioskTargetMenuId, number> = {
    initial_deposit: Math.max(0, Number(options?.manualCounts?.initial_deposit) || 0),
    sss_enroll: Math.max(0, Number(options?.manualCounts?.sss_enroll) || 0),
    apy: Math.max(0, Number(options?.manualCounts?.apy) || 0)
  };

  const counts: Record<KioskTargetMenuId, { count: number; amount: number }> = {
    initial_deposit: { count: 0, amount: 0 },
    sss_enroll: { count: 0, amount: 0 },
    apy: { count: 0, amount: 0 }
  };

  for (const t of transactions) {
    if (statusFilter === 'success' && (!isSuccessStatus(t.status) || isReversedTransaction(t))) {
      continue;
    }
    const id = matchKioskTargetMenu(t);
    if (!id) continue;
    counts[id].count += 1;
    counts[id].amount += Number(t.amount) || 0;
  }

  const defs: Array<{
    id: KioskTargetMenuId;
    labelMr: string;
    labelEn: string;
    shortLabelMr: string;
    shortLabelEn: string;
  }> = [
    {
      id: 'initial_deposit',
      labelMr: '१) इनिशियल डिपॉजिट',
      labelEn: '1) Initial Deposit',
      shortLabelMr: 'इनिशियल डिपॉजिट (१५)',
      shortLabelEn: 'Initial Deposit (15)'
    },
    {
      id: 'sss_enroll',
      labelMr: '२) SSS एनरोलमेंट',
      labelEn: '2) SSS Enrollment',
      shortLabelMr: 'SSS एनरोलमेंट (३६)',
      shortLabelEn: 'SSS Enrollment (36)'
    },
    {
      id: 'apy',
      labelMr: '३) APY (अटल पेन्शन)',
      labelEn: '3) APY',
      shortLabelMr: 'APY (६)',
      shortLabelEn: 'APY (6)'
    }
  ];

  const rows: KioskTargetRow[] = defs.map(def => {
    const targetCount = Math.max(0, targets[def.id]);
    const pdfCount = counts[def.id].count;
    const manualCount = manual[def.id];
    const actualCount = pdfCount + manualCount;
    const achievedCapped = Math.min(targetCount, actualCount);
    const remainingCount = Math.max(0, targetCount - actualCount);
    const excessCount = Math.max(0, actualCount - targetCount);
    const progressPct =
      targetCount > 0
        ? Math.min(100, Math.round((actualCount / targetCount) * 1000) / 10)
        : 100;

    return {
      id: def.id,
      labelMr: def.labelMr,
      labelEn: def.labelEn,
      shortLabelMr: def.shortLabelMr,
      shortLabelEn: def.shortLabelEn,
      targetCount,
      pdfCount,
      manualCount,
      actualCount,
      achievedCapped,
      remainingCount,
      excessCount,
      totalAmount: counts[def.id].amount,
      progressPct,
      isMet: actualCount >= targetCount
    };
  });

  const totalTarget = rows.reduce((s, r) => s + r.targetCount, 0);
  const totalActual = rows.reduce((s, r) => s + r.actualCount, 0);
  const totalRemaining = rows.reduce((s, r) => s + r.remainingCount, 0);
  const overallPct =
    totalTarget > 0
      ? Math.min(100, Math.round(((totalTarget - totalRemaining) / totalTarget) * 1000) / 10)
      : 100;

  return {
    rows,
    totalTarget,
    totalActual,
    totalRemaining,
    overallPct
  };
}





