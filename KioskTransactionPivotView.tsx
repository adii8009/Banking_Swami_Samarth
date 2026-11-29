import React, { useState, useMemo, useRef, useEffect } from 'react';
import { KioskTransaction } from '../types/banking';
import { KO_ID_DEFAULT, REPORT_DATE_DEFAULT } from '../data/mockKioskTransactions';
import { parseUploadedKioskFile } from '../utils/kioskPdfParser';
import { aiCategorizeTransactions, aiExtractAndCategorizePdf } from '../utils/kioskAiCategorizer';
import {
  getKioskTxnFlagKey,
  KioskInvestigationFlag,
  extractKioskMonthKey,
  formatMonthKeyLabel,
  getPreviousCalendarMonthKey
} from '../utils/kioskTransactionAuditor';
import { MonthlyKioskComparisonWidget } from './MonthlyKioskComparisonWidget';
import { KioskTargetMenuView } from './KioskTargetMenuView';
import { exportElementToA4Pdf, tryNativePrintDialog } from '../utils/printHelper';
import {
  Upload,
  FileSpreadsheet,
  Download,
  Printer,
  Filter,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  RefreshCw,
  FileText,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Hash,
  IndianRupee,
  ArrowUpDown,
  Sparkles,
  Eye,
  Flag
} from 'lucide-react';

export interface UploadedPivotBatch {
  fileName: string;
  fileSizeStr?: string;
  koId: string;
  fromDate?: string;
  toDate?: string;
  pageCount?: number;
  datesFound: string[];
  transactions: KioskTransaction[];
  uploadedAt: string;
  savedToRegister?: boolean;
}

interface KioskTransactionPivotViewProps {
  transactions: KioskTransaction[];
  lastImportedBatch?: UploadedPivotBatch | null;
  onBatchUploaded?: (batch: UploadedPivotBatch) => void;
  onImportTransactions?: (txns: KioskTransaction[], dateKey?: string) => void;
  investigationFlags?: Record<string, KioskInvestigationFlag>;
  onToggleInvestigationFlag?: (txn: KioskTransaction, customNote?: string) => void;
  lang?: 'mr' | 'en';
}

interface PivotRow {
  typeOfTransaction: string;
  sumOfAmount: number;
  count: number;
  successCount: number;
  failureCount: number;
  pendingCount: number;
}

type SortField = 'type' | 'sum' | 'count';
type SortDirection = 'asc' | 'desc';
type PivotPeriodMode = 'all' | 'last_30_days' | 'current_month' | 'previous_month';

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

const formatDdMmYyyyFromMs = (ms: number): string => {
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
};

export const KioskTransactionPivotView: React.FC<KioskTransactionPivotViewProps> = ({
  transactions,
  lastImportedBatch,
  onBatchUploaded,
  onImportTransactions,
  investigationFlags = {},
  onToggleInvestigationFlag,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typePopoverRef = useRef<HTMLDivElement>(null);
  const pivotPrintRef = useRef<HTMLDivElement>(null);
  const [isPrintingPivot, setIsPrintingPivot] = useState(false);

  // Locally uploaded PDF batch inside this Pivot menu
  const [localUploadedBatch, setLocalUploadedBatch] = useState<UploadedPivotBatch | null>(null);
  // Active source: 'uploaded' (local or lastImportedBatch) vs 'saved' (all saved register txns)
  const [dataSourceMode, setDataSourceMode] = useState<'uploaded' | 'saved'>(() =>
    lastImportedBatch ? 'uploaded' : 'saved'
  );

  // Sync if a new batch was imported into saved transactions or other audit tab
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

  // Upload processing state
  const [isParsing, setIsParsing] = useState(false);
  const [parsingStepMr, setParsingStepMr] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNoticeMr, setParseNoticeMr] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Pivot filters (matching uploaded Excel Pivot screenshot + period tabs)
  const [periodMode, setPeriodMode] = useState<PivotPeriodMode>('all');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Success' | 'Failure' | 'Pending'>('All');
  const [dateFilter, setDateFilter] = useState<string>('All');
  const [cspFilter, setCspFilter] = useState<string>('All');
  const [excludedTypes, setExcludedTypes] = useState<Set<string>>(new Set());
  const [isTypePopoverOpen, setIsTypePopoverOpen] = useState(false);
  const [typeSearchQuery, setTypeSearchQuery] = useState('');

  // Number display format toggle: 'excel' (plain e.g. 185100 matching image) vs 'inr' (e.g. ₹1,85,100)
  const [numberFormat, setNumberFormat] = useState<'excel' | 'inr'>('excel');

  // Table sort (default alphabetical ascending by Type of Transaction just like screenshot)
  const [sortField, setSortField] = useState<SortField>('type');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  // Drill-down selected transaction type & pagination
  const [selectedDrillType, setSelectedDrillType] = useState<string | null>(null);
  const [drillSearch, setDrillSearch] = useState('');
  const [drillPage, setDrillPage] = useState(1);
  const DRILL_PAGE_SIZE = 100;

  // Close Type of Transaction filter popover on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (typePopoverRef.current && !typePopoverRef.current.contains(e.target as Node)) {
        setIsTypePopoverOpen(false);
      }
    };
    if (isTypePopoverOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isTypePopoverOpen]);

  // Reset filters safely when dataset changes
  const resetFilters = () => {
    setPeriodMode('all');
    setStatusFilter('All');
    setDateFilter('All');
    setCspFilter('All');
    setExcludedTypes(new Set());
    setSelectedDrillType(null);
    setDrillPage(1);
    setDrillSearch('');
  };

  // Process uploaded PDF/CSV file immediately for Pivot inspection
  const processUploadedFile = async (file: File) => {
    setIsParsing(true);
    setParseError(null);
    setParseNoticeMr(null);
    setParsingStepMr(isMr ? '१. PDF मधील सर्व व्यवहार व तक्ता वाचत आहे...' : '1. Reading PDF table and transactions...');

    try {
      const result = await parseUploadedKioskFile(file);
      let finalTxns = result.transactions;

      if (result.success && finalTxns.length > 0) {
        setParsingStepMr(isMr ? '२. व्यवहारांचे प्रकार व Pivot तक्ता तयार करत आहे...' : '2. Categorizing and building Pivot summary...');
        const aiRes = await aiCategorizeTransactions(finalTxns, {
          rawPdfSnippet: result.rawTextSample,
          fileName: file.name
        });
        finalTxns = aiRes.transactions;
      } else {
        const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
        if (isPdf) {
          setParsingStepMr(isMr ? '२. वेगळ्या PDF रचनेसाठी AI द्वारे व्यवहार शोधत आहे...' : '2. Extracting varied PDF format via AI...');
          const bytes = new Uint8Array(await file.arrayBuffer());
          const fallback = await aiExtractAndCategorizePdf(bytes, {
            fileName: file.name,
            rawText: result.rawTextSample
          });
          if (fallback.transactions.length > 0) {
            finalTxns = fallback.transactions;
          }
        }
      }

      if (finalTxns.length === 0) {
        setParseError(
          result.messageMr ||
            (isMr
              ? 'या फाईलमध्ये कोणतेही व्यवहार आढळले नाहीत. कृपया वैध SBI Kiosk PDF किंवा CSV अपलोड करा.'
              : 'No transactions found in the uploaded file.')
        );
        return;
      }

      const datesSet = new Set<string>(
        finalTxns.map(t => getTxnDateKey(t)).filter(Boolean)
      );
      const sortedDates = Array.from(datesSet).sort((a, b) => parseDdMmYyyy(a) - parseDdMmYyyy(b));

      const batch: UploadedPivotBatch = {
        fileName: file.name,
        fileSizeStr: file.size >= 1024 * 1024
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
      resetFilters();
      onBatchUploaded?.(batch);
      setParseNoticeMr(
        isMr
          ? `✅ "${file.name}" मधील सर्व ${finalTxns.length.toLocaleString('en-IN')} व्यवहार तपासून Pivot तक्ता तयार केला आहे!`
          : `✅ Parsed ${finalTxns.length.toLocaleString('en-IN')} transactions from "${file.name}".`
      );
    } catch (err: any) {
      setParseError(
        isMr
          ? `फाईल तपासताना त्रुटी आली: ${err?.message || 'अज्ञात त्रुटी'}`
          : `Error parsing file: ${err?.message || 'Unknown error'}`
      );
    } finally {
      setIsParsing(false);
      setParsingStepMr('');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  // Save inspected PDF batch into shared KO register
  const handleSaveBatchToRegister = () => {
    if (!localUploadedBatch || !onImportTransactions) return;
    onImportTransactions(
      localUploadedBatch.transactions,
      localUploadedBatch.datesFound[0]
    );
    setLocalUploadedBatch(prev => (prev ? { ...prev, savedToRegister: true } : prev));
    setParseNoticeMr(
      isMr
        ? `💾 "${localUploadedBatch.fileName}" मधील सर्व ${localUploadedBatch.transactions.length.toLocaleString('en-IN')} व्यवहार सेव्ह केलेल्या डेटा मध्ये जतन केले!`
        : `Saved ${localUploadedBatch.transactions.length} transactions to saved register data!`
    );
  };

  // Period metadata (Last 30 Days, Current Month, Previous Month)
  const periodMeta = useMemo(() => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const now = new Date();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const realCurrMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const monthSet = new Set<string>();
    let latestTxnMs = 0;
    for (const t of sourceTransactions) {
      monthSet.add(extractKioskMonthKey(t));
      const ms = parseDdMmYyyy(getTxnDateKey(t));
      if (ms > latestTxnMs) latestTxnMs = ms;
    }

    const monthsDesc = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
    const currMonthKey = monthsDesc.includes(realCurrMonthKey)
      ? realCurrMonthKey
      : monthsDesc[0] || realCurrMonthKey;

    const currIdx = monthsDesc.indexOf(currMonthKey);
    const prevMonthKey =
      currIdx >= 0 && currIdx + 1 < monthsDesc.length
        ? monthsDesc[currIdx + 1]
        : getPreviousCalendarMonthKey(currMonthKey);

    // Anchor Last 30 Days to today when transactions are recent, or latest transaction date for archival PDFs
    const isCurrentWindow =
      latestTxnMs > 0 && latestTxnMs <= todayMs && todayMs - latestTxnMs <= 29 * DAY_MS;
    const end30Ms = isCurrentWindow ? todayMs : latestTxnMs || todayMs;
    const start30Ms = end30Ms - 29 * DAY_MS;

    let last30Count = 0;
    let currMonthCount = 0;
    let prevMonthCount = 0;
    for (const t of sourceTransactions) {
      const ms = parseDdMmYyyy(getTxnDateKey(t));
      if (ms >= start30Ms && ms <= end30Ms) last30Count++;
      const mk = extractKioskMonthKey(t);
      if (mk === currMonthKey) currMonthCount++;
      if (mk === prevMonthKey) prevMonthCount++;
    }

    // Also count how many saved register rows exist for previous month / last 30 days if currently in uploaded mode
    let savedPrevMonthCount = 0;
    let savedLast30Count = 0;
    for (const t of transactions) {
      const ms = parseDdMmYyyy(getTxnDateKey(t));
      if (ms >= start30Ms && ms <= end30Ms) savedLast30Count++;
      if (extractKioskMonthKey(t) === prevMonthKey) savedPrevMonthCount++;
    }

    return {
      currMonthKey,
      prevMonthKey,
      currMonthLabelMr: formatMonthKeyLabel(currMonthKey, 'mr'),
      prevMonthLabelMr: formatMonthKeyLabel(prevMonthKey, 'mr'),
      currMonthLabelEn: formatMonthKeyLabel(currMonthKey, 'en'),
      prevMonthLabelEn: formatMonthKeyLabel(prevMonthKey, 'en'),
      start30Ms,
      end30Ms,
      start30Str: formatDdMmYyyyFromMs(start30Ms),
      end30Str: formatDdMmYyyyFromMs(end30Ms),
      allCount: sourceTransactions.length,
      last30Count,
      currMonthCount,
      prevMonthCount,
      savedPrevMonthCount,
      savedLast30Count
    };
  }, [sourceTransactions, transactions]);

  const matchesPeriodFilter = (t: KioskTransaction): boolean => {
    if (periodMode === 'all') return true;
    const dk = getTxnDateKey(t);
    if (periodMode === 'last_30_days') {
      const ms = parseDdMmYyyy(dk);
      return ms >= periodMeta.start30Ms && ms <= periodMeta.end30Ms;
    }
    if (periodMode === 'current_month') {
      return extractKioskMonthKey(t) === periodMeta.currMonthKey;
    }
    if (periodMode === 'previous_month') {
      return extractKioskMonthKey(t) === periodMeta.prevMonthKey;
    }
    return true;
  };

  // Distinct available Dates, CSP IDs, and Types from sourceTransactions (scoped to active periodMode)
  const availableDates = useMemo(() => {
    const s = new Set<string>();
    sourceTransactions.forEach(t => {
      if (matchesPeriodFilter(t)) {
        s.add(getTxnDateKey(t));
      }
    });
    return Array.from(s).sort((a, b) => parseDdMmYyyy(a) - parseDdMmYyyy(b));
  }, [sourceTransactions, periodMode, periodMeta]);

  const availableCspIds = useMemo(() => {
    const s = new Set<string>();
    sourceTransactions.forEach(t => {
      if (t.cspId && t.cspId.trim()) s.add(t.cspId.trim());
    });
    return Array.from(s).sort();
  }, [sourceTransactions]);

  // Step 1 filter: apply Period + Status + Date + CSP_ID filters (before Type filter so Type popover shows all available types)
  const statusDateCspFilteredTxns = useMemo(() => {
    return sourceTransactions.filter(t => {
      if (!matchesPeriodFilter(t)) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (dateFilter !== 'All' && getTxnDateKey(t) !== dateFilter) return false;
      if (cspFilter !== 'All' && (t.cspId || '').trim() !== cspFilter) return false;
      return true;
    });
  }, [sourceTransactions, periodMode, periodMeta, statusFilter, dateFilter, cspFilter]);

  const allDistinctTypes = useMemo(() => {
    const s = new Set<string>();
    sourceTransactions.forEach(t => {
      const label = (t.typeOfTransaction || 'Other').trim() || 'Other';
      s.add(label);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [sourceTransactions]);

  // Step 2: Aggregate into Pivot Rows (matching exact Excel Pivot Table structure)
  const pivotRows = useMemo<PivotRow[]>(() => {
    const map = new Map<string, PivotRow>();
    for (const t of statusDateCspFilteredTxns) {
      const label = (t.typeOfTransaction || 'Other').trim() || 'Other';
      if (excludedTypes.has(label)) continue;

      let existing = map.get(label);
      if (!existing) {
        existing = {
          typeOfTransaction: label,
          sumOfAmount: 0,
          count: 0,
          successCount: 0,
          failureCount: 0,
          pendingCount: 0
        };
        map.set(label, existing);
      }
      existing.sumOfAmount += Number(t.amount) || 0;
      existing.count += 1;
      if (t.status === 'Success') existing.successCount += 1;
      else if (t.status === 'Failure') existing.failureCount += 1;
      else existing.pendingCount += 1;
    }

    const rows = Array.from(map.values());
    rows.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'type') {
        cmp = a.typeOfTransaction.localeCompare(b.typeOfTransaction);
      } else if (sortField === 'sum') {
        cmp = a.sumOfAmount - b.sumOfAmount;
      } else {
        cmp = a.count - b.count;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return rows;
  }, [statusDateCspFilteredTxns, excludedTypes, sortField, sortDir]);

  // Grand Totals
  const grandTotal = useMemo(() => {
    return pivotRows.reduce(
      (acc, r) => ({
        sumOfAmount: acc.sumOfAmount + r.sumOfAmount,
        count: acc.count + r.count,
        successCount: acc.successCount + r.successCount,
        failureCount: acc.failureCount + r.failureCount,
        pendingCount: acc.pendingCount + r.pendingCount
      }),
      { sumOfAmount: 0, count: 0, successCount: 0, failureCount: 0, pendingCount: 0 }
    );
  }, [pivotRows]);

  // Drill-down transactions for clicked Pivot Row
  const drillDownTransactions = useMemo(() => {
    if (!selectedDrillType) return [];
    const q = drillSearch.trim().toLowerCase();
    return statusDateCspFilteredTxns.filter(t => {
      const label = (t.typeOfTransaction || 'Other').trim() || 'Other';
      if (label !== selectedDrillType) return false;
      if (!q) return true;
      return (
        (t.customerName || '').toLowerCase().includes(q) ||
        (t.referenceNumber || '').toLowerCase().includes(q) ||
        (t.dateTime || '').toLowerCase().includes(q) ||
        (t.cspId || '').toLowerCase().includes(q) ||
        String(t.amount).includes(q)
      );
    });
  }, [statusDateCspFilteredTxns, selectedDrillType, drillSearch]);

  const totalDrillPages = Math.max(1, Math.ceil(drillDownTransactions.length / DRILL_PAGE_SIZE));
  const safeDrillPage = Math.min(drillPage, totalDrillPages);
  const paginatedDrillTxns = useMemo(() => {
    const start = (safeDrillPage - 1) * DRILL_PAGE_SIZE;
    return drillDownTransactions.slice(start, start + DRILL_PAGE_SIZE);
  }, [drillDownTransactions, safeDrillPage]);

  const formatAmountCell = (val: number): string => {
    if (numberFormat === 'inr') {
      return `₹${val.toLocaleString('en-IN')}`;
    }
    return String(Math.round(val * 100) / 100);
  };

  const formatCountCell = (val: number): string => {
    if (numberFormat === 'inr') {
      return val.toLocaleString('en-IN');
    }
    return String(val);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'type' ? 'asc' : 'desc');
    }
  };

  const toggleTypeSelection = (typeName: string) => {
    setExcludedTypes(prev => {
      const next = new Set(prev);
      if (next.has(typeName)) next.delete(typeName);
      else next.add(typeName);
      return next;
    });
  };

  const activePeriodLabel = useMemo(() => {
    if (periodMode === 'last_30_days') {
      return isMr
        ? `मागील ३० दिवस (${periodMeta.start30Str} → ${periodMeta.end30Str})`
        : `Last 30 Days (${periodMeta.start30Str} → ${periodMeta.end30Str})`;
    }
    if (periodMode === 'current_month') {
      return isMr
        ? `चालू महिना (${periodMeta.currMonthLabelMr})`
        : `Current Month (${periodMeta.currMonthLabelEn})`;
    }
    if (periodMode === 'previous_month') {
      return isMr
        ? `पाठीमागचा महिना (${periodMeta.prevMonthLabelMr})`
        : `Previous Month (${periodMeta.prevMonthLabelEn})`;
    }
    return isMr ? 'सर्व कालावधी' : 'All Period';
  }, [periodMode, periodMeta, isMr]);

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push(`"Period","${activePeriodLabel}"`);
    lines.push(`"Status","${statusFilter === 'All' ? '(All)' : statusFilter}"`);
    if (dateFilter !== 'All') lines.push(`"Date","${dateFilter}"`);
    if (cspFilter !== 'All') lines.push(`"CSP_ID","${cspFilter}"`);
    lines.push('');
    lines.push('"","Data",""');
    lines.push('"Type of Transaction","Sum of Amount","Count of Type of Transaction"');
    pivotRows.forEach(r => {
      lines.push(`"${r.typeOfTransaction.replace(/"/g, '""')}",${r.sumOfAmount},${r.count}`);
    });
    lines.push(`"Grand Total",${grandTotal.sumOfAmount},${grandTotal.count}`);

    const csvContent = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const tag = activeUploadedBatch?.fileName
      ? activeUploadedBatch.fileName.replace(/\.[^.]+$/, '')
      : 'KO_Transactions';
    a.download = `Pivot_Audit_${tag}_${periodMode}_${statusFilter}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredTypeOptions = useMemo(() => {
    const q = typeSearchQuery.trim().toLowerCase();
    if (!q) return allDistinctTypes;
    return allDistinctTypes.filter(t => t.toLowerCase().includes(q));
  }, [allDistinctTypes, typeSearchQuery]);

  const handlePrintPivot = async () => {
    const opened = tryNativePrintDialog();
    if (opened || !pivotPrintRef.current) return;
    setIsPrintingPivot(true);
    try {
      await exportElementToA4Pdf(
        pivotPrintRef.current,
        `Pivot_Audit_${periodMode}_${statusFilter}.pdf`,
        { multiPage: true }
      );
      setParseNoticeMr(
        isMr
          ? '✓ प्रिव्ह्यू विंडोमध्ये थेट प्रिंट ब्लॉक असल्याने Pivot अहवालाची A4 PDF डाऊनलोड केली आहे — उघडून प्रिंट करा.'
          : '✓ A4 PDF of Pivot report downloaded for printing.'
      );
    } catch (err) {
      console.error('Pivot print/PDF error:', err);
    } finally {
      setIsPrintingPivot(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.csv,.txt,.tsv,application/pdf,text/csv"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Top Header & Direct PDF Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`no-print rounded-2xl border-2 transition-all p-4 sm:p-5 bg-white shadow-sm ${
          isDragging ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="p-2 rounded-xl bg-[#002a54] text-amber-300 shadow-xs">
                <FileSpreadsheet className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  {isMr
                    ? 'व्यवहार तपासणी अहवाल (Excel Pivot सारांश)'
                    : 'Transaction Inspection Report (Pivot Summary)'}
                </h1>
                <p className="text-xs text-slate-600">
                  {isMr
                    ? 'प्रत्येक अपलोड केलेल्या SBI Kiosk PDF मधून स्वयंचलित Status, Type of Transaction, Sum of Amount व Count सारांश पहा.'
                    : 'Inspect Status, Type of Transaction, Sum of Amount & Count pivot summary for every uploaded PDF.'}
                </p>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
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
                  ? isMr
                    ? 'PDF तपासत आहे...'
                    : 'Parsing PDF...'
                  : isMr
                    ? 'PDF / CSV अपलोड करून तपासा'
                    : 'Upload PDF / CSV to Inspect'}
              </span>
            </button>

            {localUploadedBatch && !localUploadedBatch.savedToRegister && onImportTransactions && (
              <button
                type="button"
                onClick={handleSaveBatchToRegister}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isMr ? 'रजिस्टरमध्ये सेव्ह करा' : 'Save to Register'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={pivotRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-900 border border-emerald-300 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-700" />
              <span>{isMr ? 'Excel / CSV डाउनलोड' : 'Export CSV'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPivot}
              disabled={pivotRows.length === 0 || isPrintingPivot}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-700" />
              <span>
                {isPrintingPivot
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

        {/* Parsing progress / status */}
        {isParsing && (
          <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-blue-900">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-700 flex-shrink-0" />
            <span>{parsingStepMr}</span>
          </div>
        )}

        {parseError && (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-300 flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-rose-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{parseError}</span>
            </div>
            <button
              type="button"
              onClick={() => setParseError(null)}
              className="p-1 hover:bg-rose-100 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {parseNoticeMr && !isParsing && (
          <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{parseNoticeMr}</span>
            </div>
            <button
              type="button"
              onClick={() => setParseNoticeMr(null)}
              className="p-1 hover:bg-emerald-100 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Source Bar: Switch between Uploaded PDF vs Saved KO Register */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500">
              {isMr ? 'माहिती स्रोत:' : 'Data Source:'}
            </span>

            {activeUploadedBatch && (
              <button
                type="button"
                onClick={() => {
                  setDataSourceMode('uploaded');
                  resetFilters();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  effectiveMode === 'uploaded'
                    ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="max-w-[240px] truncate">{activeUploadedBatch.fileName}</span>
                <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                  effectiveMode === 'uploaded' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
                }`}>
                  {activeUploadedBatch.transactions.length.toLocaleString('en-IN')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDataSourceMode('saved');
                resetFilters();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                effectiveMode === 'saved'
                  ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isMr ? 'सेव्ह केलेला रजिस्टर डेटा' : 'Saved KO Register'}</span>
              <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                effectiveMode === 'saved' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
              }`}>
                {transactions.length.toLocaleString('en-IN')}
              </span>
            </button>
          </div>

          {/* Metadata pills of current inspected batch */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
            {effectiveMode === 'uploaded' && activeUploadedBatch && (
              <>
                <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-mono font-semibold text-slate-800">
                  KO: {activeUploadedBatch.koId}
                </span>
                {activeUploadedBatch.pageCount ? (
                  <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-mono font-semibold text-slate-800">
                    {activeUploadedBatch.pageCount} {isMr ? 'पाने' : 'pages'}
                  </span>
                ) : null}
                {activeUploadedBatch.fromDate && activeUploadedBatch.toDate && (
                  <span className="bg-amber-50 border border-amber-200 px-2 py-0.5 rounded font-mono font-semibold text-amber-900">
                    {activeUploadedBatch.fromDate === activeUploadedBatch.toDate
                      ? activeUploadedBatch.fromDate
                      : `${activeUploadedBatch.fromDate} → ${activeUploadedBatch.toDate}`}
                  </span>
                )}
              </>
            )}
            <span className="text-slate-400 hidden sm:inline">
              {isMr ? '• ड्रॅग करूनही PDF टाकू शकता' : '• Drag & drop PDF anywhere here'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Excel-Style Pivot Table Card */}
      <div ref={pivotPrintRef} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-visible">
        {/* Quick Period Menu Bar: All / Last 30 Days / Current Month / Previous Month */}
        <div className="no-print px-4 sm:px-6 pt-3.5 pb-3 bg-white border-b border-slate-200 rounded-t-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-600 mr-1 whitespace-nowrap">
              {isMr ? 'अहवाल कालावधी:' : 'Report Period:'}
            </span>
            {(
              [
                {
                  id: 'all',
                  labelMr: `सर्व (${periodMeta.allCount.toLocaleString('en-IN')})`,
                  labelEn: `All (${periodMeta.allCount.toLocaleString('en-IN')})`
                },
                {
                  id: 'last_30_days',
                  labelMr: `मागील ३० दिवस (${periodMeta.last30Count.toLocaleString('en-IN')})`,
                  labelEn: `Last 30 Days (${periodMeta.last30Count.toLocaleString('en-IN')})`
                },
                {
                  id: 'current_month',
                  labelMr: `चालू महिना · ${periodMeta.currMonthLabelMr} (${periodMeta.currMonthCount.toLocaleString('en-IN')})`,
                  labelEn: `Current · ${periodMeta.currMonthLabelEn} (${periodMeta.currMonthCount.toLocaleString('en-IN')})`
                },
                {
                  id: 'previous_month',
                  labelMr: `पाठीमागचा महिना · ${periodMeta.prevMonthLabelMr} (${periodMeta.prevMonthCount.toLocaleString('en-IN')})`,
                  labelEn: `Previous · ${periodMeta.prevMonthLabelEn} (${periodMeta.prevMonthCount.toLocaleString('en-IN')})`
                }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPeriodMode(tab.id);
                  setDateFilter('All');
                  setDrillPage(1);
                  // If inspecting a single-day uploaded batch that has 0 rows for that period while Saved Register has data, switch cleanly
                  if (
                    effectiveMode === 'uploaded' &&
                    ((tab.id === 'previous_month' && periodMeta.prevMonthCount === 0 && periodMeta.savedPrevMonthCount > 0) ||
                      (tab.id === 'last_30_days' && periodMeta.last30Count === 0 && periodMeta.savedLast30Count > 0))
                  ) {
                    setDataSourceMode('saved');
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                  periodMode === tab.id
                    ? 'bg-[#002a54] text-white border-[#002a54] shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {isMr ? tab.labelMr : tab.labelEn}
              </button>
            ))}
          </div>

          <div className="text-[11px] font-mono tabular-nums text-slate-500">
            {activePeriodLabel}
          </div>
        </div>

        {/* Top Pivot Toolbar (Optional extra filters + Number Display Toggle) */}
        <div className="no-print px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date Filter */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span className="font-bold text-slate-600">{isMr ? 'दिनांक:' : 'Date:'}</span>
              <select
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setDrillPage(1);
                }}
                className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                <option value="All">(All - {availableDates.length} {isMr ? 'दिवस' : 'days'})</option>
                {availableDates.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            {/* CSP_ID Filter */}
            {availableCspIds.length > 0 && (
              <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs">
                <Hash className="w-3.5 h-3.5 text-slate-500" />
                <span className="font-bold text-slate-600">CSP_ID:</span>
                <select
                  value={cspFilter}
                  onChange={(e) => {
                    setCspFilter(e.target.value);
                    setDrillPage(1);
                  }}
                  className="bg-transparent font-bold font-mono text-slate-900 focus:outline-none cursor-pointer"
                >
                  <option value="All">(All)</option>
                  {availableCspIds.map(id => (
                    <option key={id} value={id}>{id}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Quick Reset if any filter active */}
            {(periodMode !== 'all' || statusFilter !== 'All' || dateFilter !== 'All' || cspFilter !== 'All' || excludedTypes.size > 0) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold transition cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>{isMr ? 'फिल्टर रीसेट' : 'Reset Filters'}</span>
              </button>
            )}
          </div>

          {/* Number formatting toggle: Exact Excel digits vs Indian Rupee */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-500 hidden sm:inline">
              {isMr ? 'संख्या स्वरूप:' : 'Format:'}
            </span>
            <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setNumberFormat('excel')}
                className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                  numberFormat === 'excel'
                    ? 'bg-[#002a54] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                185100 (Excel)
              </button>
              <button
                type="button"
                onClick={() => setNumberFormat('inr')}
                className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                  numberFormat === 'inr'
                    ? 'bg-[#002a54] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ₹1,85,100
              </button>
            </div>
          </div>
        </div>

        {/* Print Header (visible only when printing) */}
        <div className="print-only px-6 pt-4 pb-2 border-b border-slate-300">
          <h2 className="text-base font-extrabold text-slate-900">
            SBI Kiosk Banking — व्यवहार तपासणी Pivot सारांश ({effectiveMode === 'uploaded' && activeUploadedBatch ? activeUploadedBatch.fileName : 'Saved Register'})
          </h2>
          <p className="text-xs text-slate-700">
            Period: {activePeriodLabel} | Status: {statusFilter === 'All' ? '(All)' : statusFilter} | Date: {dateFilter} | CSP_ID: {cspFilter}
          </p>
        </div>

        {/* Exact Excel Pivot Sheet Layout (Replicating uploaded screenshot) */}
        <div className="p-4 sm:p-6 overflow-x-auto">
          <div className="max-w-3xl mx-auto">
            <table className="w-full border-collapse text-sm bg-white select-text">
              <tbody>
                {/* Row 1: Status | (All) dropdown — Exact match to uploaded image */}
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold text-slate-900 w-[44%]">
                    Status
                  </td>
                  <td colSpan={2} className="border border-slate-300 bg-white p-0">
                    <div className="flex items-center justify-between px-3 py-1">
                      <select
                        aria-label="Status Filter"
                        value={statusFilter}
                        onChange={(e) => {
                          setStatusFilter(e.target.value as 'All' | 'Success' | 'Failure' | 'Pending');
                          setDrillPage(1);
                        }}
                        className="w-full bg-transparent font-medium text-slate-900 focus:outline-none cursor-pointer py-0.5"
                      >
                        <option value="All">(All)</option>
                        <option value="Success">Success</option>
                        <option value="Failure">Failure</option>
                        <option value="Pending">Pending</option>
                      </select>
                    </div>
                  </td>
                </tr>

                {/* Row 2: Blank spacer row just like Excel Pivot */}
                <tr>
                  <td colSpan={3} className="h-5 border-0 bg-white" />
                </tr>

                {/* Row 3: Empty | Data */}
                <tr>
                  <td className="border border-slate-300 bg-white px-3 py-1.5" />
                  <td
                    colSpan={2}
                    className="border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold text-slate-900 text-left"
                  >
                    Data
                  </td>
                </tr>

                {/* Row 4: Column Headers (Type of Transaction [▼] | Sum of Amount | Count of Type of Transaction) */}
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-3 py-1.5 text-left font-semibold text-slate-900 relative">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSort('type')}
                        className="inline-flex items-center gap-1.5 hover:text-blue-700 cursor-pointer text-left"
                        title="Sort Type of Transaction"
                      >
                        <span>Type of Transaction</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>

                      {/* Excel-style Filter Arrow Dropdown Popover */}
                      <div className="relative no-print" ref={typePopoverRef}>
                        <button
                          type="button"
                          onClick={() => setIsTypePopoverOpen(prev => !prev)}
                          className={`p-1 rounded border transition cursor-pointer ${
                            excludedTypes.size > 0
                              ? 'bg-amber-200 border-amber-500 text-amber-950'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-200'
                          }`}
                          title={isMr ? 'व्यवहार प्रकार फिल्टर करा' : 'Filter Transaction Types'}
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {isTypePopoverOpen && (
                          <div className="absolute left-0 top-full mt-1 w-72 bg-white border border-slate-300 rounded-xl shadow-2xl z-50 p-3 font-normal text-xs">
                            <div className="relative mb-2">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={typeSearchQuery}
                                onChange={(e) => setTypeSearchQuery(e.target.value)}
                                placeholder={isMr ? 'प्रकार शोधा...' : 'Search type...'}
                                className="w-full pl-8 pr-2 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                              />
                            </div>

                            <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-200">
                              <button
                                type="button"
                                onClick={() => setExcludedTypes(new Set())}
                                className="text-blue-700 hover:underline font-bold cursor-pointer"
                              >
                                (Select All)
                              </button>
                              <button
                                type="button"
                                onClick={() => setExcludedTypes(new Set(allDistinctTypes))}
                                className="text-slate-600 hover:underline font-semibold cursor-pointer"
                              >
                                Clear All
                              </button>
                            </div>

                            <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
                              {filteredTypeOptions.map(typeName => {
                                const checked = !excludedTypes.has(typeName);
                                return (
                                  <label
                                    key={typeName}
                                    className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-blue-50 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleTypeSelection(typeName)}
                                      className="rounded border-slate-300 text-blue-700"
                                    />
                                    <span className="truncate text-slate-800">{typeName}</span>
                                  </label>
                                );
                              })}
                            </div>

                            <div className="pt-2 mt-2 border-t border-slate-200 flex justify-end">
                              <button
                                type="button"
                                onClick={() => setIsTypePopoverOpen(false)}
                                className="px-3 py-1 bg-[#002a54] text-white rounded-lg font-bold cursor-pointer"
                              >
                                OK
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  <th className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-slate-900 w-[28%]">
                    <button
                      type="button"
                      onClick={() => toggleSort('sum')}
                      className="inline-flex items-center justify-end gap-1 hover:text-blue-700 cursor-pointer w-full"
                    >
                      <span>Sum of Amount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>

                  <th className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-slate-900 w-[28%]">
                    <button
                      type="button"
                      onClick={() => toggleSort('count')}
                      className="inline-flex items-center justify-end gap-1 hover:text-blue-700 cursor-pointer w-full"
                    >
                      <span>Count of Type of Transaction</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                </tr>

                {/* Data Rows */}
                {pivotRows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="border border-slate-300 px-4 py-8 text-center text-slate-500 text-sm">
                      {isMr
                        ? 'या फिल्टरसाठी कोणतेही व्यवहार उपलब्ध नाहीत.'
                        : 'No transactions match the selected filters.'}
                    </td>
                  </tr>
                ) : (
                  pivotRows.map((row) => {
                    const isSelected = selectedDrillType === row.typeOfTransaction;
                    return (
                      <tr
                        key={row.typeOfTransaction}
                        onClick={() => {
                          setSelectedDrillType(prev =>
                            prev === row.typeOfTransaction ? null : row.typeOfTransaction
                          );
                          setDrillPage(1);
                          setDrillSearch('');
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-100/90 font-semibold'
                            : 'hover:bg-sky-50/80'
                        }`}
                        title={isMr ? 'या प्रकारचे व्यवहार पाहण्यासाठी क्लिक करा' : 'Click to inspect rows'}
                      >
                        <td className="border border-slate-300 px-3 py-1.5 text-slate-900">
                          <div className="flex items-center justify-between gap-2">
                            <span>{row.typeOfTransaction}</span>
                            {statusFilter === 'All' && row.failureCount > 0 && (
                              <span
                                className="no-print text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200"
                                title={`Success: ${row.successCount}, Failure: ${row.failureCount}`}
                              >
                                ✓{row.successCount} / ✗{row.failureCount}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 text-right font-mono tabular-nums text-slate-900">
                          {formatAmountCell(row.sumOfAmount)}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 text-right font-mono tabular-nums text-slate-900">
                          {formatCountCell(row.count)}
                        </td>
                      </tr>
                    );
                  })
                )}

                {/* Footer Row: Grand Total */}
                <tr className="bg-slate-100 font-bold text-slate-950">
                  <td className="border border-slate-300 px-3 py-2">
                    Grand Total
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums">
                    {formatAmountCell(grandTotal.sumOfAmount)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums">
                    {formatCountCell(grandTotal.count)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Helpful Status Breakdown Summary right under the Pivot Table */}
            <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-slate-800">
                  {isMr ? 'एकूण सारांश:' : 'Summary:'}
                </span>
                <span className="font-mono font-bold text-emerald-700">
                  Success: {grandTotal.successCount.toLocaleString('en-IN')}
                </span>
                <span className="font-mono font-bold text-rose-700">
                  Failure: {grandTotal.failureCount.toLocaleString('en-IN')}
                </span>
                {grandTotal.pendingCount > 0 && (
                  <span className="font-mono font-bold text-amber-700">
                    Pending: {grandTotal.pendingCount.toLocaleString('en-IN')}
                  </span>
                )}
                <span className="font-mono font-bold text-blue-900">
                  {isMr ? 'एकूण रक्कम:' : 'Total Amount:'} ₹{grandTotal.sumOfAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                <span>{isMr ? 'कोणत्याही ओळीवर क्लिक करून सविस्तर व्यवहार पहा' : 'Click any row to drill down'}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Drill-Down Transactions Panel when a Pivot row is clicked */}
      {selectedDrillType && (
        <div className="no-print bg-white rounded-2xl border border-blue-200 shadow-sm overflow-hidden">
          <div className="px-4 sm:px-6 py-3.5 bg-blue-50/80 border-b border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-blue-950 flex items-center gap-2">
                <span>{selectedDrillType}</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-700 text-white text-xs font-mono">
                  {drillDownTransactions.length.toLocaleString('en-IN')} {isMr ? 'व्यवहार' : 'txns'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-mono font-bold border border-emerald-300">
                  ₹{drillDownTransactions.reduce((s, t) => s + (Number(t.amount) || 0), 0).toLocaleString('en-IN')}
                </span>
              </h3>
              <p className="text-[11px] text-blue-800">
                Status: {statusFilter === 'All' ? '(All)' : statusFilter} | Date: {dateFilter} | CSP_ID: {cspFilter}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={drillSearch}
                  onChange={(e) => {
                    setDrillSearch(e.target.value);
                    setDrillPage(1);
                  }}
                  placeholder={isMr ? 'ग्राहक, Ref क्र., रक्कम शोधा...' : 'Search customer, ref, amount...'}
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-blue-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
              <button
                type="button"
                onClick={() => setSelectedDrillType(null)}
                className="p-1.5 rounded-lg bg-white border border-blue-200 hover:bg-blue-100 text-slate-700 cursor-pointer"
                title={isMr ? 'बंद करा' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">{isMr ? 'दिनांक व वेळ' : 'Date & Time'}</th>
                  <th className="px-3 py-2">{isMr ? 'संदर्भ क्र. (RRN)' : 'Reference No'}</th>
                  <th className="px-3 py-2">{isMr ? 'ग्राहक नाव' : 'Customer Name'}</th>
                  <th className="px-3 py-2 text-right">{isMr ? 'रक्कम (₹)' : 'Amount'}</th>
                  <th className="px-3 py-2 text-center">Status</th>
                  <th className="px-3 py-2 text-right">KO Holding</th>
                  <th className="px-3 py-2">CSP_ID</th>
                  <th className="px-3 py-2 text-center">{isMr ? 'फ्लॅग' : 'Flag'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedDrillTxns.map((tx, idx) => {
                  const isFlagged = Boolean(investigationFlags[getKioskTxnFlagKey(tx)]);
                  return (
                    <tr
                      key={tx.id || `${tx.referenceNumber}-${idx}`}
                      className={
                        isFlagged
                          ? 'bg-amber-50/80 hover:bg-amber-100/70'
                          : 'hover:bg-slate-50'
                      }
                    >
                      <td className="px-3 py-2 font-mono text-slate-500">
                        {tx.srNo || (safeDrillPage - 1) * DRILL_PAGE_SIZE + idx + 1}
                      </td>
                      <td className="px-3 py-2 font-mono whitespace-nowrap text-slate-800">{tx.dateTime}</td>
                      <td className="px-3 py-2 font-mono text-slate-700">{tx.referenceNumber}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{tx.customerName || '-'}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                        <span>₹{tx.amount.toLocaleString('en-IN')}</span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            tx.status === 'Success'
                              ? 'bg-emerald-100 text-emerald-800'
                              : tx.status === 'Failure'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700">
                        {tx.koHoldingMissing ? 'NA' : `₹${tx.koHolding.toLocaleString('en-IN')}`}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">{tx.cspId}</td>
                      <td className="px-3 py-2 text-center">
                        {onToggleInvestigationFlag && (
                          <button
                            type="button"
                            onClick={() => onToggleInvestigationFlag(tx)}
                            title={isFlagged ? (isMr ? 'फ्लॅग काढा' : 'Remove flag') : (isMr ? 'तपासणीसाठी फ्लॅग करा' : 'Flag for investigation')}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                              isFlagged
                                ? 'bg-amber-600 text-white border-amber-700'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            <Flag className={`w-2.5 h-2.5 ${isFlagged ? 'fill-white' : ''}`} />
                            <span>{isFlagged ? (isMr ? 'फ्लॅग ✓' : 'Flagged') : (isMr ? 'फ्लॅग' : 'Flag')}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalDrillPages > 1 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-semibold">
                {isMr
                  ? `पृष्ठ ${safeDrillPage} / ${totalDrillPages} (एकूण ${drillDownTransactions.length.toLocaleString('en-IN')} नोंदी)`
                  : `Page ${safeDrillPage} of ${totalDrillPages} (${drillDownTransactions.length.toLocaleString('en-IN')} rows)`}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeDrillPage <= 1}
                  onClick={() => setDrillPage(p => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{isMr ? 'मागील' : 'Prev'}</span>
                </button>
                <button
                  type="button"
                  disabled={safeDrillPage >= totalDrillPages}
                  onClick={() => setDrillPage(p => Math.min(totalDrillPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold cursor-pointer"
                >
                  <span>{isMr ? 'पुढील' : 'Next'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3-Menu Monthly Target Progress & Shortfall Chart */}
      {(transactions.length > 0 || Boolean(activeUploadedBatch)) && (
        <div className="no-print">
          <KioskTargetMenuView
            transactions={transactions}
            lastImportedBatch={activeUploadedBatch}
            compact
            lang={lang}
          />
        </div>
      )}

      {/* Saved Transactions Monthly Comparison Graph (Previous vs Current Month across all menus) */}
      {transactions.length > 0 && (
        <div className="no-print">
          <MonthlyKioskComparisonWidget transactions={transactions} lang={lang} />
        </div>
      )}
    </div>
  );
};
