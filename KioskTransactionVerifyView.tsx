import React, { useState, useMemo, useRef, useEffect } from 'react';
import { KioskTransaction } from '../types/banking';
import { KO_ID_DEFAULT, REPORT_DATE_DEFAULT } from '../data/mockKioskTransactions';
import { parseUploadedKioskFile } from '../utils/kioskPdfParser';
import { aiCategorizeTransactions, aiExtractAndCategorizePdf } from '../utils/kioskAiCategorizer';
import {
  auditKioskTransactions,
  classifyTransactionType,
  isFailureStatus,
  isSuccessStatus,
  parseKioskDateTimeMs,
  reconcileKioskRunningBalances,
  TxnRunningReconciliationRow
} from '../utils/kioskTransactionAuditor';
import { UploadedPivotBatch } from './KioskTransactionPivotView';
import { exportElementToA4Pdf, tryNativePrintDialog } from '../utils/printHelper';
import {
  ShieldCheck,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  XCircle,
  Search,
  Download,
  Printer,
  Save,
  FileText,
  Calendar,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Info,
  X,
  TrendingUp,
  TrendingDown,
  Clock,
  HelpCircle,
  Check
} from 'lucide-react';

interface KioskTransactionVerifyViewProps {
  transactions: KioskTransaction[];
  lastImportedBatch?: UploadedPivotBatch | null;
  onBatchUploaded?: (batch: UploadedPivotBatch) => void;
  onImportTransactions?: (txns: KioskTransaction[], dateKey?: string) => void;
  lang?: 'mr' | 'en';
}

type VerifyFilterMode = 'all' | 'matched' | 'anomalies' | 'two_sec' | 'failed' | 'non_cash';
type SettlementDecision = 'yes' | 'no';

const STORAGE_KEY_SETTLEMENT_DECISIONS = 'swami_samarth_ko_settlement_decisions_v1';
const STORAGE_KEY_DISCREPANCY_DECISIONS = 'swami_samarth_ko_discrepancy_decisions_v1';
const STORAGE_KEY_TWO_SEC_CHECKED = 'swami_samarth_ko_twosec_checked_v1';

const getTxnDateKey = (t: KioskTransaction): string => {
  if (t.dateKey && /^\d{2}-\d{2}-\d{4}$/.test(t.dateKey)) return t.dateKey;
  if (t.dateTime && /^\d{2}-\d{2}-\d{4}/.test(t.dateTime)) return t.dateTime.slice(0, 10);
  return REPORT_DATE_DEFAULT;
};

const parseDdMmYyyy = (d: string): number => {
  const m = d.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return 0;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
};

const isSettlementTopUp = (row: TxnRunningReconciliationRow): boolean => {
  return (
    row.status === 'excess' &&
    row.discrepancy >= 5000 &&
    row.discrepancy % 100 === 0
  );
};

const isNonSettlementDiscrepancy = (row: TxnRunningReconciliationRow): boolean => {
  return (row.status === 'excess' || row.status === 'short') && !isSettlementTopUp(row);
};

const getSettlementKey = (row: TxnRunningReconciliationRow, txn?: KioskTransaction): string => {
  return `${row.dateKey}|${txn?.referenceNumber || row.srNo}|${row.discrepancy}`;
};

const getDiscrepancyKey = (row: TxnRunningReconciliationRow, txn?: KioskTransaction): string => {
  return `${row.dateKey}|${txn?.referenceNumber || row.srNo}|${row.status}|${row.discrepancy}`;
};

export const KioskTransactionVerifyView: React.FC<KioskTransactionVerifyViewProps> = ({
  transactions,
  lastImportedBatch,
  onBatchUploaded,
  onImportTransactions,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const verifyPrintRef = useRef<HTMLDivElement>(null);
  const [isPrintingVerify, setIsPrintingVerify] = useState(false);

  const [localUploadedBatch, setLocalUploadedBatch] = useState<UploadedPivotBatch | null>(null);
  const [dataSourceMode, setDataSourceMode] = useState<'uploaded' | 'saved'>(() =>
    lastImportedBatch ? 'uploaded' : 'saved'
  );

  useEffect(() => {
    if (lastImportedBatch) {
      setDataSourceMode('uploaded');
    }
  }, [lastImportedBatch]);

  const activeUploadedBatch = localUploadedBatch || lastImportedBatch || null;
  const effectiveMode: 'uploaded' | 'saved' =
    dataSourceMode === 'uploaded' && activeUploadedBatch ? 'uploaded' : 'saved';

  const sourceTransactions = useMemo<KioskTransaction[]>(() => {
    if (effectiveMode === 'uploaded' && activeUploadedBatch) {
      return activeUploadedBatch.transactions;
    }
    return transactions;
  }, [effectiveMode, activeUploadedBatch, transactions]);

  const [isParsing, setIsParsing] = useState(false);
  const [parsingStepMr, setParsingStepMr] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNoticeMr, setParseNoticeMr] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [selectedDate, setSelectedDate] = useState<string>('all');
  const [filterMode, setFilterMode] = useState<VerifyFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 100;

  // Operator Yes/No decisions for detected Settlement Top-ups
  const [settlementDecisions, setSettlementDecisions] = useState<Record<string, SettlementDecision>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SETTLEMENT_DECISIONS);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return {};
  });

  // Operator Yes/No decisions for कमी / जास्त (short / excess) discrepancies
  const [discrepancyDecisions, setDiscrepancyDecisions] = useState<Record<string, SettlementDecision>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DISCREPANCY_DECISIONS);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return {};
  });

  // Operator checked marks for <=2 second transaction pairs
  const [twoSecChecked, setTwoSecChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TWO_SEC_CHECKED);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return {};
  });

  const handleSetSettlementDecision = (key: string, decision: SettlementDecision) => {
    setSettlementDecisions(prev => {
      const next = { ...prev, [key]: decision };
      try {
        localStorage.setItem(STORAGE_KEY_SETTLEMENT_DECISIONS, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSetDiscrepancyDecision = (key: string, decision: SettlementDecision) => {
    setDiscrepancyDecisions(prev => {
      const next = { ...prev, [key]: decision };
      try {
        localStorage.setItem(STORAGE_KEY_DISCREPANCY_DECISIONS, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleToggleTwoSecChecked = (pairKey: string) => {
    setTwoSecChecked(prev => {
      const next = { ...prev, [pairKey]: !prev[pairKey] };
      try {
        localStorage.setItem(STORAGE_KEY_TWO_SEC_CHECKED, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Date breakdown list
  const dateSummaries = useMemo(() => {
    const map = new Map<string, KioskTransaction[]>();
    sourceTransactions.forEach(t => {
      const dk = getTxnDateKey(t);
      if (!map.has(dk)) map.set(dk, []);
      map.get(dk)!.push(t);
    });
    return Array.from(map.entries())
      .map(([dateKey, list]) => {
        const rec = reconcileKioskRunningBalances(list);
        const settlementRowsForDate = rec.rows.filter(r => isSettlementTopUp(r));
        const discrepancyRowsForDate = rec.rows.filter(r => isNonSettlementDiscrepancy(r));

        const settlementSum = settlementRowsForDate.reduce((s, r) => s + r.discrepancy, 0);
        const rejectedSum = settlementRowsForDate.reduce((s, r) => {
          const txn = rec.orderedTransactions.find(t => (t.id || `SR-${t.srNo}`) === r.txnKey);
          const dec = settlementDecisions[getSettlementKey(r, txn)];
          return dec === 'no' ? s + r.discrepancy : s;
        }, 0);
        const pendingSettlementCount = settlementRowsForDate.filter(r => {
          const txn = rec.orderedTransactions.find(t => (t.id || `SR-${t.srNo}`) === r.txnKey);
          return !settlementDecisions[getSettlementKey(r, txn)];
        }).length;
        const rejectedSettlementCount = settlementRowsForDate.filter(r => {
          const txn = rec.orderedTransactions.find(t => (t.id || `SR-${t.srNo}`) === r.txnKey);
          return settlementDecisions[getSettlementKey(r, txn)] === 'no';
        }).length;

        const pendingDiscrepancyCount = discrepancyRowsForDate.filter(r => {
          const txn = rec.orderedTransactions.find(t => (t.id || `SR-${t.srNo}`) === r.txnKey);
          return !discrepancyDecisions[getDiscrepancyKey(r, txn)];
        }).length;
        const rejectedDiscrepancyCount = discrepancyRowsForDate.filter(r => {
          const txn = rec.orderedTransactions.find(t => (t.id || `SR-${t.srNo}`) === r.txnKey);
          return discrepancyDecisions[getDiscrepancyKey(r, txn)] === 'no';
        }).length;

        const netClosingAdj =
          Math.round((rec.expectedClosingBalance + (settlementSum - rejectedSum)) * 100) / 100;
        const closingMismatch =
          rec.hasReportedHoldings && Math.abs(netClosingAdj - rec.reportedClosingBalance) >= 0.01 ? 1 : 0;

        const unexplainedCount =
          rejectedSettlementCount +
          rejectedDiscrepancyCount +
          (rejectedDiscrepancyCount === 0 && pendingDiscrepancyCount === 0 ? closingMismatch : 0);

        return {
          dateKey,
          count: list.length,
          rec,
          settlementSum,
          rejectedSum,
          pendingSettlementCount,
          pendingDiscrepancyCount,
          pendingTotalCount: pendingSettlementCount + pendingDiscrepancyCount,
          unexplainedCount
        };
      })
      .sort((a, b) => parseDdMmYyyy(a.dateKey) - parseDdMmYyyy(b.dateKey));
  }, [sourceTransactions, settlementDecisions, discrepancyDecisions]);

  // Keep selectedDate valid
  const effectiveDate = useMemo(() => {
    if (selectedDate === 'all') return 'all';
    if (dateSummaries.some(d => d.dateKey === selectedDate)) return selectedDate;
    return 'all';
  }, [selectedDate, dateSummaries]);

  const dateScopedTxns = useMemo(() => {
    if (effectiveDate === 'all') return sourceTransactions;
    return sourceTransactions.filter(t => getTxnDateKey(t) === effectiveDate);
  }, [sourceTransactions, effectiveDate]);

  // Core Audit & Sequential Running Balance Verification
  const auditSummary = useMemo(() => auditKioskTransactions(dateScopedTxns), [dateScopedTxns]);
  const runningAudit = useMemo(() => reconcileKioskRunningBalances(dateScopedTxns), [dateScopedTxns]);

  // Detect consecutive transactions within <= 2 seconds (including 2-sec swaps)
  const twoSecondAudit = useMemo(() => {
    const ordered = runningAudit.orderedTransactions;
    const pairs: Array<{
      pairKey: string;
      txn1: KioskTransaction;
      txn2: KioskTransaction;
      gapSeconds: number;
      isSwap: boolean;
    }> = [];
    const txnKeySet = new Set<string>();

    for (let i = 0; i < ordered.length - 1; i++) {
      const t1 = ordered[i];
      const t2 = ordered[i + 1];
      if (getTxnDateKey(t1) !== getTxnDateKey(t2)) continue;
      const ms1 = parseKioskDateTimeMs(t1.dateTime);
      const ms2 = parseKioskDateTimeMs(t2.dateTime);
      if (!ms1 || !ms2) continue;
      const diffSec = Math.abs(ms2 - ms1) / 1000;
      const r1 = runningAudit.byTxnKey.get(t1.id || `SR-${t1.srNo}`);
      const r2 = runningAudit.byTxnKey.get(t2.id || `SR-${t2.srNo}`);
      const isSwap = Boolean(r1?.isConcurrentSwap && r2?.isConcurrentSwap);

      if (diffSec <= 2 || isSwap) {
        const k1 = t1.id || `SR-${t1.srNo}`;
        const k2 = t2.id || `SR-${t2.srNo}`;
        pairs.push({
          pairKey: `${getTxnDateKey(t1)}|${t1.srNo}-${t2.srNo}`,
          txn1: t1,
          txn2: t2,
          gapSeconds: Math.round(diffSec * 10) / 10,
          isSwap
        });
        txnKeySet.add(k1);
        txnKeySet.add(k2);
      }
    }
    return { pairs, txnKeySet };
  }, [runningAudit]);

  const verificationStats = useMemo(() => {
    const settlementRows = runningAudit.rows.filter(r => isSettlementTopUp(r));
    const settlementItems = settlementRows.map(r => {
      const txn = runningAudit.orderedTransactions.find(t => (t.id || `SR-${t.srNo}`) === r.txnKey);
      const key = getSettlementKey(r, txn);
      const decision = settlementDecisions[key];
      return { row: r, txn, key, decision };
    });

    const unexplainedRows = runningAudit.rows.filter(r => isNonSettlementDiscrepancy(r));
    const discrepancyItems = unexplainedRows.map(r => {
      const txn = runningAudit.orderedTransactions.find(t => (t.id || `SR-${t.srNo}`) === r.txnKey);
      const key = getDiscrepancyKey(r, txn);
      const decision = discrepancyDecisions[key];
      return { row: r, txn, key, decision };
    });

    const confirmedSettlementTotal = settlementItems
      .filter(item => item.decision === 'yes')
      .reduce((s, item) => s + item.row.discrepancy, 0);
    const pendingSettlementItems = settlementItems.filter(item => !item.decision);
    const rejectedSettlementItems = settlementItems.filter(item => item.decision === 'no');
    const settlementTotal = settlementRows.reduce((s, r) => s + r.discrepancy, 0);

    const pendingDiscrepancyItems = discrepancyItems.filter(item => !item.decision);
    const rejectedDiscrepancyItems = discrepancyItems.filter(item => item.decision === 'no');
    const pendingConfirmCount = pendingSettlementItems.length + pendingDiscrepancyItems.length;

    const unexplainedNet = unexplainedRows.reduce((s, r) => s + r.discrepancy, 0);
    const swapRows = runningAudit.rows.filter(r => r.isConcurrentSwap);

    // Proof formula check across single date or multi-date sequence
    const adjustedExpectedClosing =
      Math.round((runningAudit.expectedClosingBalance + settlementTotal) * 100) / 100;

    const scopedDates =
      effectiveDate === 'all'
        ? dateSummaries
        : dateSummaries.filter(d => d.dateKey === effectiveDate);

    const hasRejected =
      rejectedSettlementItems.length > 0 ||
      rejectedDiscrepancyItems.length > 0 ||
      scopedDates.some(d => d.unexplainedCount > 0);

    const hasPendingConfirm =
      pendingConfirmCount > 0 ||
      scopedDates.some(d => d.pendingTotalCount > 0);

    const isMathClean =
      runningAudit.hasReportedHoldings &&
      scopedDates.length > 0 &&
      scopedDates.every(d => {
        const adj = Math.round((d.rec.expectedClosingBalance + (d.settlementSum - d.rejectedSum)) * 100) / 100;
        return (
          d.unexplainedCount === 0 &&
          (!d.rec.hasReportedHoldings || Math.abs(adj - d.rec.reportedClosingBalance) < 0.01)
        );
      });

    const totalMismatchIssues =
      rejectedSettlementItems.length +
      rejectedDiscrepancyItems.length +
      (!isMathClean && pendingConfirmCount === 0 && rejectedSettlementItems.length + rejectedDiscrepancyItems.length === 0
        ? unexplainedRows.length || 1
        : 0);

    const verdictStatus: 'verified' | 'needs_confirm' | 'mismatch' = hasRejected
      ? 'mismatch'
      : hasPendingConfirm
        ? 'needs_confirm'
        : isMathClean
          ? 'verified'
          : 'mismatch';

    return {
      settlementRows,
      settlementItems,
      discrepancyItems,
      confirmedSettlementTotal,
      pendingSettlementItems,
      rejectedSettlementItems,
      pendingDiscrepancyItems,
      rejectedDiscrepancyItems,
      pendingConfirmCount,
      settlementTotal,
      unexplainedRows,
      totalMismatchIssues,
      unexplainedNet,
      swapRows,
      adjustedExpectedClosing,
      verdictStatus,
      isBalanced: verdictStatus === 'verified'
    };
  }, [runningAudit, effectiveDate, dateSummaries, settlementDecisions, discrepancyDecisions]);

  // Filtered rows for display
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return runningAudit.orderedTransactions.filter(txn => {
      const key = txn.id || `SR-${txn.srNo}`;
      const row = runningAudit.byTxnKey.get(key);
      if (!row) return false;

      const isFail = isFailureStatus(txn.status);
      const { category } = classifyTransactionType(txn.typeOfTransaction);
      const isNonCash = !isFail && category === 'non_cash';

      if (filterMode === 'matched' && row.status !== 'matched') return false;
      if (
        filterMode === 'anomalies' &&
        row.status !== 'excess' &&
        row.status !== 'short' &&
        !row.isConcurrentSwap
      ) {
        return false;
      }
      if (filterMode === 'two_sec' && !twoSecondAudit.txnKeySet.has(key)) {
        return false;
      }
      if (filterMode === 'failed' && !isFail) return false;
      if (filterMode === 'non_cash' && !isNonCash) return false;

      if (q) {
        return (
          String(txn.srNo).includes(q) ||
          (txn.referenceNumber || '').toLowerCase().includes(q) ||
          (txn.typeOfTransaction || '').toLowerCase().includes(q) ||
          (txn.customerName || '').toLowerCase().includes(q) ||
          (txn.cspId || '').toLowerCase().includes(q) ||
          String(txn.amount).includes(q)
        );
      }
      return true;
    });
  }, [runningAudit, filterMode, searchQuery, twoSecondAudit]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const processUploadedFile = async (file: File) => {
    setIsParsing(true);
    setParseError(null);
    setParseNoticeMr(null);
    setParsingStepMr(
      isMr ? '१. PDF मधील सर्व व्यवहार व KO Holding वाचत आहे...' : '1. Parsing PDF rows & KO Holding...'
    );

    try {
      const result = await parseUploadedKioskFile(file);
      let finalTxns = result.transactions;

      if (result.success && finalTxns.length > 0) {
        setParsingStepMr(
          isMr ? '२. प्रत्येक व्यवहाराची शिल्लक पडताळणी करत आहे...' : '2. Running sequential balance audit...'
        );
        const aiRes = await aiCategorizeTransactions(finalTxns, {
          rawPdfSnippet: result.rawTextSample,
          fileName: file.name
        });
        finalTxns = aiRes.transactions;
      } else {
        const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
        if (isPdf) {
          setParsingStepMr(
            isMr ? '२. वेगळ्या PDF रचनेसाठी AI द्वारे नोंदी शोधत आहे...' : '2. Extracting varied PDF via AI...'
          );
          const bytes = new Uint8Array(await file.arrayBuffer());
          const fallback = await aiExtractAndCategorizePdf(bytes, {
            fileName: file.name,
            rawText: result.rawTextSample
          });
          if (fallback.transactions.length > 0) finalTxns = fallback.transactions;
        }
      }

      if (finalTxns.length === 0) {
        setParseError(
          result.messageMr ||
            (isMr
              ? 'या PDF मध्ये व्यवहार आढळले नाहीत.'
              : 'No transactions found in the uploaded file.')
        );
        return;
      }

      const datesSet = new Set<string>(finalTxns.map(t => getTxnDateKey(t)).filter(Boolean));
      const sortedDates = Array.from(datesSet).sort((a, b) => parseDdMmYyyy(a) - parseDdMmYyyy(b));

      const batch: UploadedPivotBatch = {
        fileName: file.name,
        fileSizeStr:
          file.size >= 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
            : `${(file.size / 1024).toFixed(1)} KB`,
        koId: result.koId || finalTxns[0]?.cspId || KO_ID_DEFAULT,
        fromDate: result.fromDate || sortedDates[0],
        toDate: result.toDate || sortedDates[sortedDates.length - 1],
        pageCount: result.pageCount,
        datesFound: sortedDates,
        transactions: finalTxns,
        uploadedAt: new Date().toISOString(),
        savedToRegister: false
      };

      setLocalUploadedBatch(batch);
      setDataSourceMode('uploaded');
      setSelectedDate('all');
      setFilterMode('all');
      setPage(1);
      onBatchUploaded?.(batch);

      setParseNoticeMr(
        isMr
          ? `✅ "${file.name}" मधील ${finalTxns.length.toLocaleString('en-IN')} व्यवहारांची शिल्लक पडताळणी पूर्ण झाली!`
          : `✅ Verified ${finalTxns.length.toLocaleString('en-IN')} transactions from "${file.name}".`
      );
    } catch (err: any) {
      setParseError(
        isMr
          ? `PDF वाचताना त्रुटी: ${err?.message || 'अज्ञात त्रुटी'}`
          : `Error reading file: ${err?.message || 'Unknown error'}`
      );
    } finally {
      setIsParsing(false);
      setParsingStepMr('');
    }
  };

  const handleSaveBatch = () => {
    if (!activeUploadedBatch || !onImportTransactions) return;
    onImportTransactions(activeUploadedBatch.transactions, activeUploadedBatch.datesFound[0]);
    const saved = { ...activeUploadedBatch, savedToRegister: true };
    setLocalUploadedBatch(saved);
    onBatchUploaded?.(saved);
  };

  const handleExportCsv = () => {
    const headers = [
      'Sr No',
      'Date & Time',
      'Reference Number',
      'Type of Transaction',
      'Status',
      'Amount',
      'Prev KO Holding',
      'Credit/Debit Delta',
      'Expected KO Holding',
      'Actual PDF KO Holding',
      'Difference',
      'CSP_ID',
      'Verification Note'
    ];
    const lines = [headers.join(',')];
    for (const txn of filteredRows) {
      const row = runningAudit.byTxnKey.get(txn.id || `SR-${txn.srNo}`);
      if (!row) continue;
      lines.push(
        [
          txn.srNo,
          `"${txn.dateTime}"`,
          `"${txn.referenceNumber}"`,
          `"${txn.typeOfTransaction}"`,
          txn.status,
          txn.amount,
          row.openingBefore,
          row.delta,
          row.expectedAfter,
          txn.koHoldingMissing ? 'NA' : row.reportedAfter,
          row.discrepancy,
          txn.cspId,
          `"${row.noteMr.replace(/"/g, '""')}"`
        ].join(',')
      );
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KO_Txn_Verification_${effectiveDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintVerify = async () => {
    const opened = tryNativePrintDialog();
    if (opened || !verifyPrintRef.current) return;
    setIsPrintingVerify(true);
    try {
      await exportElementToA4Pdf(
        verifyPrintRef.current,
        `KO_Txn_Verification_${effectiveDate}.pdf`,
        { multiPage: true }
      );
      setParseNoticeMr(
        isMr
          ? '✓ प्रिव्ह्यू विंडोमध्ये थेट प्रिंट ब्लॉक असल्याने पडताळणी अहवालाची A4 PDF डाऊनलोड केली आहे — उघडून प्रिंट करा.'
          : '✓ A4 PDF of verification report downloaded for printing.'
      );
    } catch (err) {
      console.error('Verify print/PDF error:', err);
    } finally {
      setIsPrintingVerify(false);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.csv,.txt,.tsv,application/pdf,text/csv"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processUploadedFile(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Header & PDF Upload Card */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) processUploadedFile(f);
        }}
        className={`no-print rounded-2xl border-2 p-4 sm:p-5 bg-white shadow-sm transition-all ${
          isDragging ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="p-2.5 rounded-xl bg-emerald-700 text-white shadow-xs shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
                {isMr
                  ? 'KO व्यवहार पडताळणी — व्यवहार बरोबर आहेत की नाही?'
                  : 'KO Transaction Verification — Balance & Accuracy Audit'}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {isMr
                  ? 'प्रत्येक व्यवहारानंतरची KO Holding शिल्लक, सेटलमेंट टॉप-अप, वेळेचा क्रम बदल आणि अयशस्वी व्यवहार अचूक तपासले जातात.'
                  : 'Verifies sequential KO Holding balances, settlement top-ups, timestamp swaps, and failed rows.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#002a54] hover:bg-blue-900 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer"
            >
              {isParsing ? (
                <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
              ) : (
                <Upload className="w-4 h-4 text-amber-300" />
              )}
              <span>
                {isParsing
                  ? isMr ? 'तपासत आहे...' : 'Checking...'
                  : isMr ? 'PDF अपलोड करून तपासा' : 'Upload PDF to Verify'}
              </span>
            </button>

            {activeUploadedBatch && !activeUploadedBatch.savedToRegister && onImportTransactions && (
              <button
                type="button"
                onClick={handleSaveBatch}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isMr ? 'सेव्ह करा' : 'Save'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-700" />
              <span>{isMr ? 'CSV डाउनलोड' : 'Export CSV'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintVerify}
              disabled={isPrintingVerify}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-700" />
              <span>
                {isPrintingVerify
                  ? isMr
                    ? 'PDF तयार होत आहे...'
                    : 'Printing...'
                  : isMr
                  ? 'प्रिंट'
                  : 'Print'}
              </span>
            </button>
          </div>
        </div>

        {isParsing && (
          <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-2 text-xs font-bold text-blue-900">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-700" />
            <span>{parsingStepMr}</span>
          </div>
        )}

        {parseError && (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-300 flex items-center justify-between text-xs font-bold text-rose-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600" />
              <span>{parseError}</span>
            </div>
            <button type="button" onClick={() => setParseError(null)} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {parseNoticeMr && !isParsing && (
          <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center justify-between text-xs font-bold text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{parseNoticeMr}</span>
            </div>
            <button type="button" onClick={() => setParseNoticeMr(null)} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Source switcher + Date tabs */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500">
                {isMr ? 'माहिती स्रोत:' : 'Source:'}
              </span>
              {activeUploadedBatch && (
                <button
                  type="button"
                  onClick={() => {
                    setDataSourceMode('uploaded');
                    setSelectedDate('all');
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    effectiveMode === 'uploaded'
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="max-w-[230px] truncate">{activeUploadedBatch.fileName}</span>
                  <span className="px-1.5 rounded bg-black/20 font-mono text-[10px]">
                    {activeUploadedBatch.transactions.length}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setDataSourceMode('saved');
                  setSelectedDate('all');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  effectiveMode === 'saved'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>{isMr ? 'सेव्ह केलेला डेटा' : 'Saved Register'}</span>
                <span className="px-1.5 rounded bg-black/15 font-mono text-[10px]">
                  {transactions.length}
                </span>
              </button>
            </div>

            {effectiveMode === 'uploaded' && activeUploadedBatch && (
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-600">
                <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-bold text-slate-800">
                  KO: {activeUploadedBatch.koId}
                </span>
                {activeUploadedBatch.pageCount ? (
                  <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {activeUploadedBatch.pageCount} {isMr ? 'पाने' : 'pages'}
                  </span>
                ) : null}
              </div>
            )}
          </div>

          {/* Date Filter Chips */}
          {dateSummaries.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-700" />
                <span>{isMr ? 'दिनांक निवडा:' : 'Date:'}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate('all');
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  effectiveDate === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {isMr ? `सर्व तारखा (${sourceTransactions.length})` : `All Dates (${sourceTransactions.length})`}
              </button>

              {dateSummaries.map(d => {
                const isSelected = effectiveDate === d.dateKey;
                const cleanOk = d.unexplainedCount === 0 && d.pendingTotalCount === 0;
                const needsConfirm = d.unexplainedCount === 0 && d.pendingTotalCount > 0;
                return (
                  <button
                    key={d.dateKey}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.dateKey);
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#002a54] text-white border-[#002a54]'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-mono">{d.dateKey}</span>
                    <span className="text-[10px] opacity-80">({d.count})</span>
                    {cleanOk ? (
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                          isSelected ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        ✓ बरोबर
                      </span>
                    ) : needsConfirm ? (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                        ? होय/नाही निवडा
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                        ⚠ {d.unexplainedCount} तफावत
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div ref={verifyPrintRef} className="space-y-5">
      {/* Main Verdict Summary Card ("व्यवहार बरोबर आहेत का?") */}
      <div
        className={`rounded-2xl border-2 p-4 sm:p-5 shadow-sm ${
          verificationStats.verdictStatus === 'verified'
            ? 'bg-emerald-50/70 border-emerald-300'
            : verificationStats.verdictStatus === 'needs_confirm'
              ? 'bg-amber-50/70 border-amber-300'
              : 'bg-rose-50/70 border-rose-300'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              {verificationStats.verdictStatus === 'verified' ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
              ) : verificationStats.verdictStatus === 'needs_confirm' ? (
                <HelpCircle className="w-6 h-6 text-amber-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-rose-700 shrink-0" />
              )}
              <h2
                className={`text-base sm:text-lg font-black ${
                  verificationStats.verdictStatus === 'verified'
                    ? 'text-emerald-950'
                    : verificationStats.verdictStatus === 'needs_confirm'
                      ? 'text-amber-950'
                      : 'text-rose-950'
                }`}
              >
                {verificationStats.verdictStatus === 'verified'
                  ? isMr
                    ? 'होय — सर्व KO व्यवहार तंतोतंत बरोबर आहेत! (₹० बेहिशोबी तफावत)'
                    : 'Verified: All KO transactions reconcile cleanly (Zero unexplained difference)'
                  : verificationStats.verdictStatus === 'needs_confirm'
                    ? isMr
                      ? `खात्री करा — ${verificationStats.pendingConfirmCount} नोंदी (टॉप-अप / कमी-जास्त) तपासल्या का? "होय" किंवा "नाही" निवडा`
                      : `Confirm ${verificationStats.pendingConfirmCount} Top-up / Discrepancy item(s) (Yes / No)`
                    : isMr
                      ? `सावधान — ${verificationStats.totalMismatchIssues} व्यवहारांमध्ये तफावत / न जुळलेली नोंद आढळली!`
                      : `Warning — ${verificationStats.totalMismatchIssues} discrepancies found`}
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-slate-700">
              {isMr
                ? `एकूण ${auditSummary.totalCount.toLocaleString('en-IN')} व्यवहारांपैकी ${auditSummary.successCount.toLocaleString('en-IN')} यशस्वी, ${auditSummary.failureCount.toLocaleString('en-IN')} अयशस्वी (₹० कपात), आणि ${runningAudit.matchedCount.toLocaleString('en-IN')} नोंदींची KO Holding शिल्लक जुळली.`
                : `${auditSummary.successCount} Success, ${auditSummary.failureCount} Failure (zero impact), ${runningAudit.matchedCount} matched holdings out of ${auditSummary.totalCount} rows.`}
            </p>
          </div>

          {/* 4 Quick Numeric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            <div className="bg-white rounded-xl border border-slate-200 px-3 py-2">
              <div className="text-[10px] font-bold text-slate-500">
                {isMr ? 'यशस्वी / अयशस्वी' : 'Success / Failure'}
              </div>
              <div className="text-sm font-mono font-black text-slate-900 mt-0.5">
                <span className="text-emerald-700">{auditSummary.successCount}</span> /{' '}
                <span className="text-rose-700">{auditSummary.failureCount}</span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-emerald-200 px-3 py-2">
              <div className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                <span>{isMr ? 'जमा (+)' : 'Credited (+)'}</span>
              </div>
              <div className="text-sm font-mono font-black text-emerald-900 mt-0.5">
                +₹{runningAudit.totalCredited.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-rose-200 px-3 py-2">
              <div className="text-[10px] font-bold text-rose-700 flex items-center gap-1">
                <TrendingDown className="w-3 h-3" />
                <span>{isMr ? 'कपात (-)' : 'Debited (-)'}</span>
              </div>
              <div className="text-sm font-mono font-black text-rose-900 mt-0.5">
                -₹{runningAudit.totalDebited.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-amber-200 px-3 py-2">
              <div className="text-[10px] font-bold text-amber-800">
                {isMr ? 'सेटलमेंट टॉप-अप' : 'Settlement Top-up'}
              </div>
              <div className="text-sm font-mono font-black text-amber-900 mt-0.5">
                +₹{verificationStats.settlementTotal.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Date-by-Date Mathematical Proof Strip */}
        <div className="mt-4 pt-3 border-t border-black/10 space-y-2">
          {(effectiveDate === 'all' ? dateSummaries : dateSummaries.filter(d => d.dateKey === effectiveDate)).map(d => {
            const acceptedSettlementSum =
              Math.round((d.settlementSum - d.rejectedSum) * 100) / 100;
            const adjClosing =
              Math.round((d.rec.expectedClosingBalance + acceptedSettlementSum) * 100) / 100;
            const exactMatch =
              d.unexplainedCount === 0 &&
              d.pendingTotalCount === 0 &&
              (!d.rec.hasReportedHoldings || Math.abs(adjClosing - d.rec.reportedClosingBalance) < 0.01);
            const awaitingConfirm =
              d.unexplainedCount === 0 && d.pendingTotalCount > 0;

            return (
              <div
                key={d.dateKey}
                className="bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold">
                    {d.dateKey}
                  </span>
                  <span className="text-slate-700">
                    ओपनिंग: <strong>₹{d.rec.openingBalance.toLocaleString('en-IN')}</strong>
                  </span>
                  <span className="text-emerald-700">
                    + ₹{d.rec.totalCredited.toLocaleString('en-IN')}
                  </span>
                  <span className="text-rose-700">
                    - ₹{d.rec.totalDebited.toLocaleString('en-IN')}
                  </span>
                  {acceptedSettlementSum > 0 && (
                    <span className="text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded font-bold">
                      + सेटलमेंट टॉप-अप ₹{acceptedSettlementSum.toLocaleString('en-IN')}
                    </span>
                  )}
                  {d.rejectedSum > 0 && (
                    <span className="text-rose-800 bg-rose-100 px-1.5 py-0.2 rounded font-bold line-through">
                      टॉप-अप नाही ₹{d.rejectedSum.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className="text-slate-900">
                    = <strong>₹{adjClosing.toLocaleString('en-IN')}</strong>
                  </span>
                  <span className="text-slate-500">
                    (PDF क्लोजिंग: <strong>₹{d.rec.reportedClosingBalance.toLocaleString('en-IN')}</strong>)
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {d.rec.swapCount > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-bold border border-sky-200">
                      🔄 {d.rec.swapCount} वेळेचा क्रम बदल
                    </span>
                  )}
                  {exactMatch ? (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-extrabold border border-emerald-300">
                      ✓ १००% बरोबर
                    </span>
                  ) : awaitingConfirm ? (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold border border-amber-300">
                      ? होय / नाही खात्री बाकी
                    </span>
                  ) : (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 font-extrabold border border-rose-300">
                      ⚠ {d.unexplainedCount} तफावत तपासा
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive Settlement Yes/No Prompt + Discrepancy Yes/No Prompt + 2-Second Transaction Suggestion */}
        {(verificationStats.settlementItems.length > 0 ||
          verificationStats.discrepancyItems.length > 0 ||
          twoSecondAudit.pairs.length > 0) && (
          <div className="mt-3 bg-white/95 border border-amber-200 rounded-xl p-3.5 text-xs text-slate-800 space-y-3">
            <div className="font-extrabold text-amber-950 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-amber-600" />
              <span>
                {isMr
                  ? 'महत्त्वाच्या नोंदींचा खुलासा व खात्री (कृपया तपासा):'
                  : 'Special Audit Notes & Confirmation:'}
              </span>
            </div>

            {/* 1. Ask Yes/No for every Settlement Top-up */}
            {verificationStats.settlementItems.length > 0 && (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {verificationStats.settlementItems.map(({ row: sr, txn: t, key, decision }) => (
                  <div
                    key={sr.txnKey}
                    className={`rounded-xl border p-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 transition ${
                      decision === 'yes'
                        ? 'bg-emerald-50/80 border-emerald-300'
                        : decision === 'no'
                          ? 'bg-rose-50/90 border-rose-300'
                          : 'bg-amber-50/80 border-amber-300'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 font-mono font-bold">
                          Sr #{sr.srNo} ({t?.dateTime})
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {isMr
                            ? `सेटलमेंट / लिमिट टॉप-अप (+₹${sr.discrepancy.toLocaleString('en-IN')}) झाले आहे का?`
                            : `Was Settlement Top-up (+₹${sr.discrepancy.toLocaleString('en-IN')}) performed?`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        {isMr
                          ? `अपेक्षित शिल्लक ₹${sr.expectedAfter.toLocaleString('en-IN')} → PDF शिल्लक ₹${sr.reportedAfter.toLocaleString('en-IN')} (+₹${sr.discrepancy.toLocaleString('en-IN')} वाढ)`
                          : `Expected ₹${sr.expectedAfter.toLocaleString('en-IN')} → PDF ₹${sr.reportedAfter.toLocaleString('en-IN')}`}
                        {decision === 'no' && (
                          <span className="ml-2 font-bold text-rose-700">
                            — ⚠ टॉप-अप केले नसल्यास ही ₹{sr.discrepancy.toLocaleString('en-IN')} रक्कम तफावत मानली जाईल!
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Yes / No Interactive Option Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSetSettlementDecision(key, 'yes')}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                          decision === 'yes'
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                            : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isMr ? 'होय' : 'Yes'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSetSettlementDecision(key, 'no')}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                          decision === 'no'
                            ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                            : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-100'
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{isMr ? 'नाही' : 'No'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 1B. Ask Yes/No for कमी / जास्त (short / excess) rows */}
            {verificationStats.discrepancyItems.length > 0 && (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {verificationStats.discrepancyItems.map(({ row: dr, txn: t, key, decision }) => {
                  const isExcess = dr.discrepancy > 0;
                  const diffLabel = isExcess
                    ? `+₹${dr.discrepancy.toLocaleString('en-IN')} जास्त`
                    : `-₹${Math.abs(dr.discrepancy).toLocaleString('en-IN')} कमी`;
                  return (
                    <div
                      key={dr.txnKey}
                      className={`rounded-xl border p-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 transition ${
                        decision === 'yes'
                          ? 'bg-emerald-50/80 border-emerald-300'
                          : decision === 'no'
                            ? 'bg-rose-50/90 border-rose-300'
                            : 'bg-amber-50/80 border-amber-300'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="px-1.5 py-0.5 rounded bg-rose-200 text-rose-950 font-mono font-bold">
                            Sr #{dr.srNo} ({t?.dateTime})
                          </span>
                          <span className="font-extrabold text-slate-900">
                            {isMr
                              ? `तपासणी निकाल (${diffLabel}) — हा व्यवहार तपासला का?`
                              : `Verification (${diffLabel}) — Checked?`}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          {isMr
                            ? `${t?.typeOfTransaction || ''} (₹${t?.amount.toLocaleString('en-IN') || 0}) • अपेक्षित ₹${dr.expectedAfter.toLocaleString('en-IN')} → PDF ₹${dr.reportedAfter.toLocaleString('en-IN')}`
                            : `Expected ₹${dr.expectedAfter.toLocaleString('en-IN')} → PDF ₹${dr.reportedAfter.toLocaleString('en-IN')}`}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSetDiscrepancyDecision(key, 'yes')}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                            decision === 'yes'
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                              : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isMr ? 'होय' : 'Yes'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSetDiscrepancyDecision(key, 'no')}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                            decision === 'no'
                              ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                              : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-100'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{isMr ? 'नाही' : 'No'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 2. Clear Suggestion to inspect <=2 second transactions */}
            {twoSecondAudit.pairs.length > 0 && (
              <div className="rounded-xl border border-sky-300 bg-sky-50/90 p-3 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sky-950 font-extrabold">
                    <Clock className="w-4 h-4 text-sky-700 shrink-0" />
                    <span>
                      {isMr
                        ? `सूचना: २ सेकंदांच्या फरकाने झालेले व्यवहार (${twoSecondAudit.pairs.length} जोड्या) तपासा!`
                        : `Suggestion: Inspect ${twoSecondAudit.pairs.length} transaction pair(s) within 2 seconds!`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterMode('two_sec');
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold transition cursor-pointer self-start sm:self-auto"
                  >
                    <Search className="w-3 h-3" />
                    <span>{isMr ? '२ सेकंदांचे व्यवहार फिल्टर करून तपासा' : 'Filter 2-sec Txns'}</span>
                  </button>
                </div>

                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {twoSecondAudit.pairs.map(p => {
                    const checked = Boolean(twoSecChecked[p.pairKey]);
                    return (
                      <div
                        key={p.pairKey}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/90 border border-sky-200 rounded-lg px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5 text-slate-800">
                          <ArrowLeftRight className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                          <span>
                            <strong>Sr #{p.txn1.srNo}</strong> ({p.txn1.dateTime} • {p.txn1.typeOfTransaction} ₹{p.txn1.amount.toLocaleString('en-IN')})
                            {' '}आणि{' '}
                            <strong>Sr #{p.txn2.srNo}</strong> ({p.txn2.dateTime} • {p.txn2.typeOfTransaction} ₹{p.txn2.amount.toLocaleString('en-IN')})
                          </span>
                          <span className="px-1.5 py-0.2 rounded bg-sky-100 text-sky-900 font-mono font-bold">
                            अंतर: {p.gapSeconds} सेकंद{p.isSwap ? ' (उलट क्रम अपडेट)' : ''}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleTwoSecChecked(p.pairKey)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold border transition cursor-pointer shrink-0 ${
                            checked
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-sky-100 text-sky-900 border-sky-300 hover:bg-sky-200'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>{checked ? (isMr ? 'तपासले ✓' : 'Checked ✓') : (isMr ? 'तपासल्याची नोंद करा' : 'Mark Checked')}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Step-by-Step Row Inspection Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table Filter Toolbar */}
        <div className="no-print px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', labelMr: `सर्व (${runningAudit.orderedTransactions.length})`, labelEn: 'All' },
                { id: 'matched', labelMr: `✓ बरोबर (${runningAudit.matchedCount})`, labelEn: 'Matched' },
                {
                  id: 'anomalies',
                  labelMr: `💰 टॉप-अप / बदल / तफावत (${verificationStats.settlementRows.length + verificationStats.unexplainedRows.length + verificationStats.swapRows.length})`,
                  labelEn: 'Highlights'
                },
                {
                  id: 'two_sec',
                  labelMr: `⏱ २ सेकंद व्यवहार (${twoSecondAudit.txnKeySet.size})`,
                  labelEn: `2-Sec (${twoSecondAudit.txnKeySet.size})`
                },
                { id: 'failed', labelMr: `✕ अयशस्वी (${auditSummary.failureCount})`, labelEn: 'Failure' },
                { id: 'non_cash', labelMr: `ℹ गैर-रोख (${auditSummary.nonCashCount})`, labelEn: 'Non-Cash' }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilterMode(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  filterMode === tab.id
                    ? 'bg-[#002a54] text-white border-[#002a54]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {isMr ? tab.labelMr : tab.labelEn}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={isMr ? 'Sr क्र., Ref क्र., प्रकार, रक्कम शोधा...' : 'Search Sr, Ref, Type, Amount...'}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Table Body */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold">
                <th className="px-3 py-2.5 border-r border-slate-200">Sr</th>
                <th className="px-3 py-2.5 border-r border-slate-200">{isMr ? 'दिनांक व वेळ' : 'Date & Time'}</th>
                <th className="px-3 py-2.5 border-r border-slate-200">{isMr ? 'व्यवहार प्रकार / Ref' : 'Type & Ref'}</th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-center">Status</th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-right">{isMr ? 'रक्कम' : 'Amount'}</th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-right">{isMr ? 'आधीची शिल्लक' : 'Prev Holding'}</th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-right">{isMr ? 'जमा / कपात' : 'Delta'}</th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-right">{isMr ? 'अपेक्षित शिल्लक' : 'Expected'}</th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-right">{isMr ? 'PDF शिल्लक' : 'PDF Holding'}</th>
                <th className="px-3 py-2.5">{isMr ? 'तपासणी निकाल' : 'Verdict'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    {isMr ? 'या फिल्टरसाठी कोणतेही व्यवहार आढळले नाहीत.' : 'No matching transactions.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((txn, idx) => {
                  const row = runningAudit.byTxnKey.get(txn.id || `SR-${txn.srNo}`)!;
                  const isSucc = isSuccessStatus(txn.status);
                  const isFail = isFailureStatus(txn.status);
                  const topUp = isSettlementTopUp(row);
                  const discrepancyRow = isNonSettlementDiscrepancy(row);
                  const settlementKey = topUp ? getSettlementKey(row, txn) : '';
                  const settlementDec = topUp ? settlementDecisions[settlementKey] : undefined;
                  const discrepancyKey = discrepancyRow ? getDiscrepancyKey(row, txn) : '';
                  const discrepancyDec = discrepancyRow ? discrepancyDecisions[discrepancyKey] : undefined;
                  const isTwoSec = twoSecondAudit.txnKeySet.has(txn.id || `SR-${txn.srNo}`);
                  const isRealMismatch =
                    settlementDec === 'no' ||
                    discrepancyDec === 'no';

                  let rowBg = 'hover:bg-slate-50';
                  if (isRealMismatch) rowBg = 'bg-rose-50/90 hover:bg-rose-100/80';
                  else if ((topUp && settlementDec === 'yes') || (discrepancyRow && discrepancyDec === 'yes')) {
                    rowBg = 'bg-emerald-50/70 hover:bg-emerald-100/70';
                  } else if (topUp) {
                    rowBg = 'bg-amber-50/90 hover:bg-amber-100/80';
                  } else if (discrepancyRow) {
                    rowBg = 'bg-rose-50/70 hover:bg-rose-100/70';
                  } else if (row.isConcurrentSwap || isTwoSec) {
                    rowBg = 'bg-sky-50/70 hover:bg-sky-100/70';
                  }

                  return (
                    <tr key={txn.id || `${txn.referenceNumber}-${idx}`} className={rowBg}>
                      <td className="px-3 py-2 font-mono font-bold text-slate-700 border-r border-slate-100">
                        {txn.srNo}
                      </td>
                      <td className="px-3 py-2 font-mono whitespace-nowrap text-slate-700 border-r border-slate-100">
                        {txn.dateTime}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-100">
                        <div className="font-bold text-slate-900">{txn.typeOfTransaction}</div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {txn.referenceNumber} • {txn.cspId}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-center border-r border-slate-100">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isSucc
                              ? 'bg-emerald-100 text-emerald-800'
                              : isFail
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isSucc ? (
                            <CheckCircle2 className="w-2.5 h-2.5" />
                          ) : (
                            <XCircle className="w-2.5 h-2.5" />
                          )}
                          {txn.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 border-r border-slate-100">
                        ₹{txn.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 border-r border-slate-100">
                        ₹{row.openingBefore.toLocaleString('en-IN')}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-mono font-bold border-r border-slate-100 ${
                          row.delta > 0
                            ? 'text-emerald-700'
                            : row.delta < 0
                              ? 'text-rose-700'
                              : 'text-slate-400'
                        }`}
                      >
                        {row.delta > 0
                          ? `+₹${row.delta.toLocaleString('en-IN')}`
                          : row.delta < 0
                            ? `-₹${Math.abs(row.delta).toLocaleString('en-IN')}`
                            : '₹0'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-800 border-r border-slate-100">
                        ₹{row.expectedAfter.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 border-r border-slate-100">
                        {txn.koHoldingMissing ? (
                          <span className="text-slate-400">NA</span>
                        ) : (
                          `₹${row.reportedAfter.toLocaleString('en-IN')}`
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {topUp ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                                settlementDec === 'yes'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : settlementDec === 'no'
                                    ? 'bg-rose-200 text-rose-950'
                                    : 'bg-amber-200 text-amber-950'
                              }`}
                            >
                              {settlementDec === 'yes'
                                ? `✓ टॉप-अप होय (+₹${row.discrepancy.toLocaleString('en-IN')})`
                                : settlementDec === 'no'
                                  ? `⚠ टॉप-अप नाही — तफावत (+₹${row.discrepancy.toLocaleString('en-IN')})`
                                  : `💰 टॉप-अप झाले का? (+₹${row.discrepancy.toLocaleString('en-IN')})`}
                            </span>
                            <div className="no-print inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSetSettlementDecision(settlementKey, 'yes')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                  settlementDec === 'yes'
                                    ? 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                                }`}
                              >
                                होय
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetSettlementDecision(settlementKey, 'no')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                  settlementDec === 'no'
                                    ? 'bg-rose-600 text-white border-rose-700'
                                    : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-50'
                                }`}
                              >
                                नाही
                              </button>
                            </div>
                          </div>
                        ) : discrepancyRow ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                                discrepancyDec === 'yes'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : discrepancyDec === 'no'
                                    ? 'bg-rose-200 text-rose-950'
                                    : 'bg-amber-200 text-amber-950'
                              }`}
                            >
                              {(() => {
                                const diffTxt =
                                  row.discrepancy > 0
                                    ? `+₹${row.discrepancy.toLocaleString('en-IN')} जास्त`
                                    : `-₹${Math.abs(row.discrepancy).toLocaleString('en-IN')} कमी`;
                                if (discrepancyDec === 'yes') return `✓ तपासले (${diffTxt})`;
                                if (discrepancyDec === 'no') return `⚠ नाही / तफावत (${diffTxt})`;
                                return `⚠ ${diffTxt} — तपासले का?`;
                              })()}
                            </span>
                            <div className="no-print inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSetDiscrepancyDecision(discrepancyKey, 'yes')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                  discrepancyDec === 'yes'
                                    ? 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                                }`}
                              >
                                होय
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetDiscrepancyDecision(discrepancyKey, 'no')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                  discrepancyDec === 'no'
                                    ? 'bg-rose-600 text-white border-rose-700'
                                    : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-50'
                                }`}
                              >
                                नाही
                              </button>
                            </div>
                          </div>
                        ) : row.isConcurrentSwap || isTwoSec ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-bold text-[10px]">
                            ⏱ २ सेकंदात व्यवहार — तपासा{row.isConcurrentSwap ? ' (क्रम बदल ✓)' : ''}
                          </span>
                        ) : row.status === 'matched' ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            ✓ बरोबर जुळले
                          </span>
                        ) : isFail ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold text-[10px]">
                            — अयशस्वी (₹० कपात)
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-semibold text-[10px]">
                            ℹ गैर-रोख सेवा (NA)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="no-print px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">
              {isMr
                ? `पृष्ठ ${safePage} / ${totalPages} (एकूण ${filteredRows.length.toLocaleString('en-IN')} व्यवहार)`
                : `Page ${safePage} of ${totalPages} (${filteredRows.length.toLocaleString('en-IN')} rows)`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{isMr ? 'मागील' : 'Prev'}</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold cursor-pointer"
              >
                <span>{isMr ? 'पुढील' : 'Next'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};
