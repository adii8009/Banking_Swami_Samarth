import { KioskTransaction } from '../types/banking';
import { classifyTransactionType, isFailureStatus, isSuccessStatus } from './kioskTransactionAuditor';

export type AlertSeverity = 'high' | 'medium';
export type AlertKind =
  | 'high_value'
  | 'low_value'
  | 'split_structuring'
  | 'rapid_retries'
  | 'compliance_gap';

export type AlertFilterMode = 'all' | 'flagged' | 'high_value' | 'low_value' | 'suspicious';

export interface ComplianceThresholds {
  enabled: boolean;
  highValueLimit: number; // Default: 50000 (₹50,000 PAN/Compliance limit)
  lowValueLimit: number;  // Default: 100 (₹100 micro/testing alert)
}

export const DEFAULT_COMPLIANCE_THRESHOLDS: ComplianceThresholds = {
  enabled: true,
  highValueLimit: 50000,
  lowValueLimit: 100
};

export interface TransactionAlertFlag {
  kind: AlertKind;
  severity: AlertSeverity;
  labelMr: string;
  labelEn: string;
  reasonMr: string;
  reasonEn: string;
}

export interface TransactionAlertEvaluation {
  txnId: string;
  flags: TransactionAlertFlag[];
  highestSeverity: AlertSeverity | null;
  isHighValue: boolean;
  isLowValue: boolean;
  isSuspicious: boolean;
}

export interface CompliancePatternHighlight {
  key: string;
  severity: AlertSeverity;
  kind: AlertKind;
  titleMr: string;
  titleEn: string;
  detailMr: string;
  detailEn: string;
  count: number;
  totalAmount: number;
  txnIds: string[];
}

export interface ComplianceAlertSummary {
  totalFlaggedCount: number;
  highValueCount: number;
  lowValueCount: number;
  suspiciousCount: number;
  byTxnId: Map<string, TransactionAlertEvaluation>;
  highlights: CompliancePatternHighlight[];
}

function getTxnKey(t: KioskTransaction): string {
  return t.id || `SR-${t.srNo}`;
}

function normalizeIdentityKey(txn: KioskTransaction): string | null {
  const datePart = txn.dateKey || (txn.dateTime ? txn.dateTime.slice(0, 10) : 'nodate');
  const rawName = (txn.customerName || '').trim().toUpperCase();
  if (rawName && rawName !== 'NULL' && rawName !== 'N/A' && rawName !== 'ग्राहक' && rawName.length > 2) {
    return `${datePart}::NAME::${rawName}`;
  }
  const fromAcc = (txn.fromAccount || '').trim().toUpperCase();
  if (fromAcc && fromAcc !== 'XXXXXX' && fromAcc !== 'BC' && /\d{3,}/.test(fromAcc)) {
    return `${datePart}::ACC::${fromAcc}`;
  }
  return null;
}

export function evaluateKioskComplianceAlerts(
  txns: KioskTransaction[],
  thresholds: ComplianceThresholds
): ComplianceAlertSummary {
  const byTxnId = new Map<string, TransactionAlertEvaluation>();
  const highlights: CompliancePatternHighlight[] = [];

  if (!thresholds.enabled || !txns || txns.length === 0) {
    return {
      totalFlaggedCount: 0,
      highValueCount: 0,
      lowValueCount: 0,
      suspiciousCount: 0,
      byTxnId,
      highlights
    };
  }

  const highLimit = Math.max(1000, Number(thresholds.highValueLimit) || 50000);
  const lowLimit = Math.max(1, Number(thresholds.lowValueLimit) || 100);

  const ensureEval = (txn: KioskTransaction): TransactionAlertEvaluation => {
    const key = getTxnKey(txn);
    let ev = byTxnId.get(key);
    if (!ev) {
      ev = {
        txnId: key,
        flags: [],
        highestSeverity: null,
        isHighValue: false,
        isLowValue: false,
        isSuspicious: false
      };
      byTxnId.set(key, ev);
    }
    return ev;
  };

  const addFlag = (txn: KioskTransaction, flag: TransactionAlertFlag) => {
    const ev = ensureEval(txn);
    if (!ev.flags.some(f => f.kind === flag.kind && f.labelMr === flag.labelMr)) {
      ev.flags.push(flag);
    }
    if (flag.kind === 'high_value') ev.isHighValue = true;
    else if (flag.kind === 'low_value') ev.isLowValue = true;
    else ev.isSuspicious = true;

    if (flag.severity === 'high' || ev.highestSeverity === null) {
      ev.highestSeverity = flag.severity === 'high' ? 'high' : ev.highestSeverity || 'medium';
    }
  };

  // 1. Per-transaction Thresholds (High Value & Low Value) + Compliance Gaps
  const highValueTxns: KioskTransaction[] = [];
  const lowValueTxns: KioskTransaction[] = [];
  const missingRrnTxns: KioskTransaction[] = [];

  for (const txn of txns) {
    const amt = Number(txn.amount) || 0;
    const { category } = classifyTransactionType(txn.typeOfTransaction);
    const succ = isSuccessStatus(txn.status);

    // High-Value Alert (>= highLimit)
    if (amt >= highLimit) {
      highValueTxns.push(txn);
      addFlag(txn, {
        kind: 'high_value',
        severity: 'high',
        labelMr: `उच्च रक्कम (≥ ₹${highLimit.toLocaleString('en-IN')})`,
        labelEn: `High Value (≥ ₹${highLimit.toLocaleString('en-IN')})`,
        reasonMr: `₹${amt.toLocaleString('en-IN')} व्यवहार मर्यादेपेक्षा जास्त — PAN / KYC व दैनंदिन मर्यादा पडताळणी आवश्यक.`,
        reasonEn: `Amount ₹${amt.toLocaleString('en-IN')} exceeds compliance threshold of ₹${highLimit.toLocaleString('en-IN')}.`
      });
    }

    // Low-Value Alert (0 < amt <= lowLimit for cash/transfer transactions)
    if (category !== 'non_cash' && amt > 0 && amt <= lowLimit) {
      lowValueTxns.push(txn);
      addFlag(txn, {
        kind: 'low_value',
        severity: 'medium',
        labelMr: `अल्प रक्कम (≤ ₹${lowLimit.toLocaleString('en-IN')})`,
        labelEn: `Low Value (≤ ₹${lowLimit.toLocaleString('en-IN')})`,
        reasonMr: `फक्त ₹${amt.toLocaleString('en-IN')} चा सूक्ष्म रोख व्यवहार — पेनी-ड्रॉप / खाते चाचणी तपासणी.`,
        reasonEn: `Micro-amount cash transaction (₹${amt.toLocaleString('en-IN')}) <= ₹${lowLimit.toLocaleString('en-IN')}.`
      });
    }

    // Compliance Gap: Success without valid Journal/RRN number
    const jrn = (txn.journalNumber || '').trim().toLowerCase();
    if (succ && (!jrn || jrn === 'null' || jrn === '-' || jrn === 'na')) {
      missingRrnTxns.push(txn);
      addFlag(txn, {
        kind: 'compliance_gap',
        severity: 'high',
        labelMr: 'RRN / जर्नल गहाळ',
        labelEn: 'Missing RRN',
        reasonMr: 'Success व्यवहाराचा अधिकृत Journal / RRN क्रमांक उपलब्ध नाही — बँक ताळमेळ तपासा.',
        reasonEn: 'Success transaction is missing an official Journal/RRN reference number.'
      });
    }
  }

  if (highValueTxns.length > 0) {
    highlights.push({
      key: 'high_value_group',
      severity: 'high',
      kind: 'high_value',
      titleMr: `${highValueTxns.length} उच्च-रक्कम व्यवहार (≥ ₹${highLimit.toLocaleString('en-IN')})`,
      titleEn: `${highValueTxns.length} High-Value Txns (≥ ₹${highLimit.toLocaleString('en-IN')})`,
      detailMr: 'मोठ्या रकमेच्या व्यवहारांसाठी ग्राहक ओळख (PAN/KYC) व रोख नोंद तपासा.',
      detailEn: 'Verify PAN/KYC compliance and cash register entries for high-value transactions.',
      count: highValueTxns.length,
      totalAmount: highValueTxns.reduce((s, t) => s + (Number(t.amount) || 0), 0),
      txnIds: highValueTxns.map(getTxnKey)
    });
  }

  if (lowValueTxns.length > 0) {
    highlights.push({
      key: 'low_value_group',
      severity: 'medium',
      kind: 'low_value',
      titleMr: `${lowValueTxns.length} अल्प-रक्कम रोख व्यवहार (≤ ₹${lowLimit.toLocaleString('en-IN')})`,
      titleEn: `${lowValueTxns.length} Low-Value Cash Txns (≤ ₹${lowLimit.toLocaleString('en-IN')})`,
      detailMr: 'लहान रकमेचे रोख/ट्रान्सफर व्यवहार (चाचणी किंवा शुल्क पडताळणी).',
      detailEn: 'Micro-value monetary transactions detected below low-value threshold.',
      count: lowValueTxns.length,
      totalAmount: lowValueTxns.reduce((s, t) => s + (Number(t.amount) || 0), 0),
      txnIds: lowValueTxns.map(getTxnKey)
    });
  }

  if (missingRrnTxns.length > 0) {
    highlights.push({
      key: 'missing_rrn_group',
      severity: 'high',
      kind: 'compliance_gap',
      titleMr: `${missingRrnTxns.length} Success व्यवहारात RRN गहाळ`,
      titleEn: `${missingRrnTxns.length} Success Txns Missing RRN`,
      detailMr: 'अधिकृत जर्नल क्र. नसलेले Success व्यवहार त्वरित तपासा.',
      detailEn: 'Verify successful transactions lacking a valid Journal/RRN number.',
      count: missingRrnTxns.length,
      totalAmount: missingRrnTxns.reduce((s, t) => s + (Number(t.amount) || 0), 0),
      txnIds: missingRrnTxns.map(getTxnKey)
    });
  }

  // 2. Suspicious Pattern: Split / Structuring (Multiple txns by same customer/account on same day)
  const identityBuckets = new Map<string, KioskTransaction[]>();
  for (const txn of txns) {
    const idKey = normalizeIdentityKey(txn);
    if (!idKey) continue;
    if (!identityBuckets.has(idKey)) identityBuckets.set(idKey, []);
    identityBuckets.get(idKey)!.push(txn);
  }

  for (const [idKey, group] of identityBuckets.entries()) {
    if (group.length < 2) continue;
    const totalGroupAmt = group.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const hasSplitHigh = totalGroupAmt >= highLimit;
    const hasHighFreq = group.length >= 3;
    if (!hasSplitHigh && !hasHighFreq) continue;

    const displayLabel = idKey.split('::').slice(2).join(' ') || group[0].customerName;
    const severity: AlertSeverity = hasSplitHigh ? 'high' : 'medium';

    for (const txn of group) {
      addFlag(txn, {
        kind: 'split_structuring',
        severity,
        labelMr: hasSplitHigh ? 'विभागलेले उच्च व्यवहार' : 'वारंवार खाते व्यवहार',
        labelEn: hasSplitHigh ? 'Split / Structuring' : 'Repeated Account Activity',
        reasonMr: `${displayLabel}: एकाच दिवशी ${group.length} व्यवहार (एकूण ₹${totalGroupAmt.toLocaleString('en-IN')}) — मर्यादा विभाजन (Split) तपासणी.`,
        reasonEn: `${displayLabel} performed ${group.length} transactions totaling ₹${totalGroupAmt.toLocaleString('en-IN')} on the same day.`
      });
    }

    highlights.push({
      key: `split_${idKey}`,
      severity,
      kind: 'split_structuring',
      titleMr: `${displayLabel} (${group.length} व्यवहार • ₹${totalGroupAmt.toLocaleString('en-IN')})`,
      titleEn: `${displayLabel} (${group.length} txns • ₹${totalGroupAmt.toLocaleString('en-IN')})`,
      detailMr: hasSplitHigh
        ? `एकाच दिवशी एकूण रक्कम ₹${highLimit.toLocaleString('en-IN')} पेक्षा जास्त विभागून व्यवहार.`
        : 'एकाच दिवशी एकाच ग्राहक/खात्यावर ३ किंवा अधिक व्यवहार.',
      detailEn: hasSplitHigh
        ? `Combined same-day volume exceeds ₹${highLimit.toLocaleString('en-IN')} across split attempts.`
        : '3 or more same-day transactions by the same customer/account.',
      count: group.length,
      totalAmount: totalGroupAmt,
      txnIds: group.map(getTxnKey)
    });
  }

  // 3. Suspicious Pattern: Repeated Failures / Rapid Retry Loop (3+ failures for same date+type+amount)
  const retryBuckets = new Map<string, KioskTransaction[]>();
  for (const txn of txns) {
    if (!isFailureStatus(txn.status) || (Number(txn.amount) || 0) <= 0) continue;
    const dk = txn.dateKey || (txn.dateTime ? txn.dateTime.slice(0, 10) : '');
    const key = `${dk}::${txn.typeOfTransaction}::${txn.amount}`;
    if (!retryBuckets.has(key)) retryBuckets.set(key, []);
    retryBuckets.get(key)!.push(txn);
  }

  for (const [rKey, group] of retryBuckets.entries()) {
    if (group.length < 3) continue;
    const sample = group[0];
    for (const txn of group) {
      addFlag(txn, {
        kind: 'rapid_retries',
        severity: 'medium',
        labelMr: `वारंवार अयशस्वी प्रयत्न (${group.length}x)`,
        labelEn: `Repeated Failures (${group.length}x)`,
        reasonMr: `₹${sample.amount.toLocaleString('en-IN')} (${sample.typeOfTransaction}) चा ${group.length} वेळा अयशस्वी प्रयत्न — ग्राहक तक्रार/बायोमेट्रिक त्रुटी तपासा.`,
        reasonEn: `${group.length} failed attempts for ₹${sample.amount.toLocaleString('en-IN')} ${sample.typeOfTransaction}.`
      });
    }

    highlights.push({
      key: `retry_${rKey}`,
      severity: 'medium',
      kind: 'rapid_retries',
      titleMr: `${group.length}x अयशस्वी प्रयत्न: ${sample.typeOfTransaction} (₹${sample.amount.toLocaleString('en-IN')})`,
      titleEn: `${group.length}x Failed Retries: ${sample.typeOfTransaction} (₹${sample.amount.toLocaleString('en-IN')})`,
      detailMr: 'समान रकमेचे सलग किंवा वारंवार अयशस्वी प्रयत्न आढळले आहेत.',
      detailEn: 'Repeated failed attempts for identical transaction type and amount.',
      count: group.length,
      totalAmount: group.reduce((s, t) => s + (Number(t.amount) || 0), 0),
      txnIds: group.map(getTxnKey)
    });
  }

  // Compute summary counts scoped strictly to evaluated transactions
  let totalFlaggedCount = 0;
  let highValueCount = 0;
  let lowValueCount = 0;
  let suspiciousCount = 0;

  for (const ev of byTxnId.values()) {
    if (ev.flags.length > 0) totalFlaggedCount++;
    if (ev.isHighValue) highValueCount++;
    if (ev.isLowValue) lowValueCount++;
    if (ev.isSuspicious) suspiciousCount++;
  }

  return {
    totalFlaggedCount,
    highValueCount,
    lowValueCount,
    suspiciousCount,
    byTxnId,
    highlights
  };
}
