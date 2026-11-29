import { KioskTransaction, KioskTransactionStatus } from '../types/banking';
import { KO_ID_DEFAULT, REPORT_DATE_DEFAULT } from '../data/mockKioskTransactions';
import {
  auditKioskTransactions,
  classifyTransactionType,
  getTransactionCashImpact
} from './kioskTransactionAuditor';
import type { ParsedKioskReportResult } from './kioskPdfParser';

export interface AiCategorizeResult {
  transactions: KioskTransaction[];
  categorizedCount: number;
  normalizedCount: number;
  usedAi: boolean;
  errorMessage?: string;
}

const KNOWN_CANONICAL_TYPE_SET = new Set([
  'aeps withdrawal',
  'aeps offus withdrawal',
  'aeps deposit',
  'aeps fund transfer',
  'money transfer',
  'cash deposit',
  'card withdrawal',
  'atm onus withdrawal',
  'atm offus withdrawal',
  'initial deposit',
  'loan deposit',
  'customer enroll for sss',
  'mini statement',
  'balance enquiry'
]);

function normalizeStatusValue(raw: string): KioskTransactionStatus {
  const s = (raw || '').toLowerCase();
  if (s.includes('succ') || s.includes('comp') || s.includes('approv') || s.includes('settl')) {
    return 'Success';
  }
  if (s.includes('pend') || s.includes('wait') || s.includes('proc')) {
    return 'Pending';
  }
  return 'Failure';
}

function normalizeDateFields(rawDateTime: string, fallbackDate: string): { dateTime: string; dateKey: string } {
  const cleaned = (rawDateTime || '').replace(/\s+/g, ' ').trim();
  const dMatch = cleaned.match(/(\d{2})[-/](\d{2})[-/](\d{4})/);
  if (dMatch) {
    const dateKey = `${dMatch[1]}-${dMatch[2]}-${dMatch[3]}`;
    return { dateTime: cleaned, dateKey };
  }
  return {
    dateTime: cleaned ? `${fallbackDate} ${cleaned}` : fallbackDate,
    dateKey: fallbackDate
  };
}

function normalizeConfidence(val: unknown): 'high' | 'medium' | 'low' {
  const s = String(val || '').toLowerCase();
  if (s === 'high' || s === 'low' || s === 'medium') return s;
  return 'medium';
}

/**
 * Calls server-side Gemini AI (/api/kiosk/categorize) to inspect and categorize
 * `typeOfTransaction` for extracted kiosk transactions (handles slightly varied labels & codes).
 * For large reports (> 60 rows), only unique non-canonical / unrecognized types are sent to AI
 * and then applied across all matching transactions so 3,000+ row PDFs complete in ~1 second.
 */
export async function aiCategorizeTransactions(
  transactions: KioskTransaction[],
  options?: { rawPdfSnippet?: string; fileName?: string }
): Promise<AiCategorizeResult> {
  if (!transactions || transactions.length === 0) {
    return { transactions: [], categorizedCount: 0, normalizedCount: 0, usedAi: false };
  }

  // Filter candidates when report is large: only send unknown or non-canonical types (1 sample per unique type)
  let targetTxns: KioskTransaction[] = transactions;
  let propagateByRawType = false;

  if (transactions.length > 60) {
    propagateByRawType = true;
    const repByRawType = new Map<string, KioskTransaction>();
    for (const t of transactions) {
      const rawType = (t.rawTypeOfTransaction || t.typeOfTransaction || '').trim();
      const key = rawType.toLowerCase();
      const cls = classifyTransactionType(rawType);
      const isCanonicalKnown = KNOWN_CANONICAL_TYPE_SET.has(key) && cls.category !== 'other';
      if (!isCanonicalKnown && !repByRawType.has(key)) {
        repByRawType.set(key, t);
      }
    }
    targetTxns = Array.from(repByRawType.values());

    if (targetTxns.length === 0) {
      return {
        transactions,
        categorizedCount: transactions.length,
        normalizedCount: 0,
        usedAi: false
      };
    }
  }

  const BATCH_SIZE = 60;
  const catMap = new Map<
    string,
    { detectedType: string; confidence: 'high' | 'medium' | 'low'; reasonMr: string }
  >();
  const rawTypeResultMap = new Map<
    string,
    { detectedType: string; confidence: 'high' | 'medium' | 'low'; reasonMr: string }
  >();

  try {
    for (let i = 0; i < targetTxns.length; i += BATCH_SIZE) {
      const batch = targetTxns.slice(i, i + BATCH_SIZE);
      const payload = {
        fileName: options?.fileName || 'kiosk_report.pdf',
        rawPdfSnippet: i === 0 ? options?.rawPdfSnippet : undefined,
        transactions: batch.map((t) => ({
          id: t.id,
          srNo: t.srNo,
          rawType: t.rawTypeOfTransaction || t.typeOfTransaction,
          customerName: t.customerName,
          fromAccount: t.fromAccount,
          toAccount: t.toAccount,
          amount: t.amount,
          customerCharge: t.customerCharge,
          status: t.status,
          reversalStatus: t.reversalStatus,
          settlementAccount: t.settlementAccount,
          koHolding: t.koHolding,
          remarks: t.remarks
        }))
      };

      const resp = await fetch('/api/kiosk/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          transactions,
          categorizedCount: 0,
          normalizedCount: 0,
          usedAi: false,
          errorMessage: data?.error || `AI सेवा त्रुटी (${resp.status})`
        };
      }

      if (Array.isArray(data?.categories)) {
        for (const item of data.categories) {
          if (item?.id && item?.detectedType) {
            const parsedItem = {
              detectedType: String(item.detectedType).trim(),
              confidence: normalizeConfidence(item.confidence),
              reasonMr: String(item.reasonMr || '').trim()
            };
            const itemId = String(item.id);
            catMap.set(itemId, parsedItem);
            if (propagateByRawType) {
              const matchedTxn = batch.find((b) => b.id === itemId);
              if (matchedTxn) {
                const rawKey = (matchedTxn.rawTypeOfTransaction || matchedTxn.typeOfTransaction || '')
                  .trim()
                  .toLowerCase();
                rawTypeResultMap.set(rawKey, parsedItem);
              }
            }
          }
        }
      }
    }

    let normalizedCount = 0;
    let appliedCount = 0;
    const updated = transactions.map((txn) => {
      const originalType = txn.rawTypeOfTransaction || txn.typeOfTransaction;
      const aiRes =
        catMap.get(txn.id) ||
        (propagateByRawType ? rawTypeResultMap.get(originalType.trim().toLowerCase()) : undefined);
      if (!aiRes) return txn;

      appliedCount++;
      const nextType = aiRes.detectedType || txn.typeOfTransaction;
      if (nextType.toLowerCase() !== originalType.toLowerCase()) {
        normalizedCount++;
      }

      const nextTxn: KioskTransaction = {
        ...txn,
        rawTypeOfTransaction: originalType,
        typeOfTransaction: nextType,
        aiCategorized: true,
        aiCategoryConfidence: aiRes.confidence,
        aiCategoryReasonMr: aiRes.reasonMr || 'AI द्वारे प्रकार निश्चित केला'
      };

      const impact = getTransactionCashImpact(nextTxn);
      nextTxn.cashImpact = impact.type;
      nextTxn.cashImpactNoteMr = impact.labelMr;
      nextTxn.remarks = `${nextTxn.typeOfTransaction} — ${impact.statusTextMr}`;
      return nextTxn;
    });

    return {
      transactions: updated,
      categorizedCount: appliedCount || catMap.size,
      normalizedCount,
      usedAi: catMap.size > 0
    };
  } catch (err: unknown) {
    return {
      transactions,
      categorizedCount: 0,
      normalizedCount: 0,
      usedAi: false,
      errorMessage: err instanceof Error ? err.message : 'AI नेटवर्क त्रुटी'
    };
  }
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Fallback multimodal AI extractor & categorizer (/api/kiosk/extract-pdf)
 * used when the PDF layout varies from the standard SBI KO table grid.
 */
export async function aiExtractAndCategorizePdf(
  pdfBytes: Uint8Array,
  options: {
    fileName: string;
    rawText?: string;
    fallbackDate?: string;
    fallbackKoId?: string;
  }
): Promise<ParsedKioskReportResult & { usedAi: boolean }> {
  const fallbackDate = options.fallbackDate || REPORT_DATE_DEFAULT;
  const fallbackKoId = options.fallbackKoId || KO_ID_DEFAULT;

  // Keep inline PDF payload under ~12MB base64 (~9MB binary) to respect request limits
  const canSendPdfBinary = pdfBytes.byteLength > 0 && pdfBytes.byteLength <= 9 * 1024 * 1024;
  const pdfBase64 = canSendPdfBinary ? uint8ArrayToBase64(pdfBytes) : undefined;

  const resp = await fetch('/api/kiosk/extract-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pdfBase64,
      rawText: options.rawText,
      fileName: options.fileName,
      fallbackDate,
      fallbackKoId
    })
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      koId: fallbackKoId,
      reportDate: fallbackDate,
      datesFound: [],
      transactions: [],
      audit: auditKioskTransactions([]),
      success: false,
      usedAi: false,
      messageMr: data?.error || 'AI द्वारे PDF वाचताना अडचण आली.'
    };
  }

  const koId = String(data.koId || fallbackKoId);
  const reportDate = String(data.reportDate || fallbackDate);
  const rawRows = Array.isArray(data.transactions) ? data.transactions : [];

  const transactions: KioskTransaction[] = rawRows.map((r: Record<string, unknown>, idx: number) => {
    const srNo = Number.isFinite(Number(r.srNo)) ? Number(r.srNo) : idx + 1;
    const { dateTime, dateKey } = normalizeDateFields(String(r.dateTime || ''), reportDate);
    const detectedType = String(r.typeOfTransaction || 'Other').trim();
    const rawType = String(r.rawTypeOfTransaction || detectedType).trim();

    const txn: KioskTransaction = {
      id: `TXN-${dateKey}-${String(srNo).padStart(3, '0')}`,
      srNo,
      dateTime,
      dateKey,
      referenceNumber: String(r.referenceNumber || `REF-${srNo}`).trim(),
      typeOfTransaction: detectedType,
      rawTypeOfTransaction: rawType,
      customerName: String(r.customerName || 'null').trim(),
      fromAccount: String(r.fromAccount || 'XXXXXX').trim(),
      toAccount: String(r.toAccount || 'XXXXXX').trim(),
      amount: Number(r.amount) || 0,
      customerCharge: Number(r.customerCharge) || 0,
      journalNumber: String(r.journalNumber || 'null').trim(),
      status: normalizeStatusValue(String(r.status || 'Failure')),
      reversalStatus: String(r.reversalStatus || 'null').trim(),
      settlementAccount: String(r.settlementAccount || 'BC').trim(),
      koHolding: Number(r.koHolding) || 0,
      cspId: String(r.cspId || koId).trim() || koId,
      isVerified: true,
      aiCategorized: true,
      aiCategoryConfidence: normalizeConfidence(r.aiCategoryConfidence),
      aiCategoryReasonMr: String(r.aiCategoryReasonMr || 'AI द्वारे PDF मधून ओळखलेला प्रकार')
    };

    const impact = getTransactionCashImpact(txn);
    txn.cashImpact = impact.type;
    txn.cashImpactNoteMr = impact.labelMr;
    txn.remarks = `${txn.typeOfTransaction} — ${impact.statusTextMr}`;
    return txn;
  });

  if (transactions.length === 0) {
    return {
      koId,
      reportDate,
      datesFound: [],
      transactions: [],
      audit: auditKioskTransactions([]),
      success: false,
      usedAi: true,
      messageMr: 'AI विश्लेषणामध्येही या PDF मधून वैध व्यवहार नोंदी सापडल्या नाहीत.'
    };
  }

  const datesFound = Array.from(new Set(transactions.map((t) => t.dateKey || reportDate)));
  const audit = auditKioskTransactions(transactions);

  return {
    koId,
    reportDate: datesFound[0] || reportDate,
    datesFound,
    transactions,
    audit,
    success: true,
    usedAi: true,
    messageMr: `AI (Gemini) ने बदललेल्या PDF स्वरूपातून ${transactions.length} व्यवहार आणि ${audit.typeBreakdown.length} प्रकार यशस्वीरीत्या ओळखले!`
  };
}
