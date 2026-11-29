import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  Files,
  FileText,
  Loader2,
  Printer,
  X
} from 'lucide-react';
import {
  BachatGatMember,
  BachatGatState,
  BachatGatTxnType
} from '../types/bachatGat';
import {
  buildMemberDigitalPassbook,
  calcMonthlyLoanInterest,
  formatMonthKeyMr,
  getTodayIsoDate
} from '../utils/bachatGatUtils';
import {
  buildCombinedMembersPassbookPdf,
  buildIndividualMembersPassbookZip,
  buildSingleMemberPassbookPdf,
  renderAllMembersPassbookPageDataUrls,
  sanitizePdfFilenamePart
} from '../utils/memberPassbookPdfCanvas';
import { isEmbeddedIframe } from '../utils/printHelper';

interface BachatGatAllMembersPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: BachatGatState;
  selectedMonth: string;
  initialMode?: 'combined' | 'individual_zip' | 'individual_direct';
  lang?: 'mr' | 'en';
}

type ExportScope = 'active' | 'all' | 'with_txns';
type ExportJobType = 'combined' | 'individual_zip' | 'individual_direct' | 'print_all';

export const BachatGatAllMembersPdfModal: React.FC<BachatGatAllMembersPdfModalProps> = ({
  isOpen,
  onClose,
  state,
  selectedMonth,
  initialMode = 'combined',
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';

  const [scope, setScope] = useState<ExportScope>('active');
  const [previewIdx, setPreviewIdx] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportJobType, setExportJobType] = useState<ExportJobType | null>(null);
  const [progressCurrent, setProgressCurrent] = useState<number>(0);
  const [progressTotal, setProgressTotal] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const [printPageUrls, setPrintPageUrls] = useState<string[]>([]);

  const cancelRef = useRef<boolean>(false);

  const targetMembers = useMemo<BachatGatMember[]>(() => {
    if (scope === 'all') return state.members;
    if (scope === 'with_txns') {
      const txnMemberIds = new Set(state.transactions.map(t => t.memberId));
      const loanMemberIds = new Set(state.loans.map(l => l.memberId));
      const fdMemberIds = new Set(state.fds.map(f => f.memberId));
      return state.members.filter(
        m => txnMemberIds.has(m.id) || loanMemberIds.has(m.id) || fdMemberIds.has(m.id)
      );
    }
    const active = state.members.filter(m => m.active);
    return active.length > 0 ? active : state.members;
  }, [state.members, state.transactions, state.loans, state.fds, scope]);

  const safeIdx =
    targetMembers.length === 0 ? 0 : Math.min(previewIdx, targetMembers.length - 1);
  const currentMember = targetMembers[safeIdx] || null;

  const passbookData = useMemo(() => {
    if (!currentMember) return null;
    return buildMemberDigitalPassbook(currentMember, state, selectedMonth);
  }, [currentMember, state, selectedMonth]);

  useEffect(() => {
    if (isOpen) {
      setNoticeText(null);
      setPrintPageUrls([]);
      cancelRef.current = false;
    } else {
      cancelRef.current = true;
      document.body.classList.remove('printing-bg-all-members');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isExporting, onClose]);

  if (!isOpen) return null;

  const todayIso = getTodayIsoDate();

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

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const handleRunBatchExport = async (mode: 'combined' | 'individual_zip' | 'individual_direct') => {
    if (targetMembers.length === 0 || isExporting) return;

    cancelRef.current = false;
    setIsExporting(true);
    setExportJobType(mode);
    setNoticeText(null);
    setProgressCurrent(0);
    setProgressTotal(targetMembers.length);

    const onProgress = (cur: number, total: number, m: BachatGatMember) => {
      setProgressCurrent(cur);
      setProgressTotal(total);
      setProgressLabel(`${m.accountNumber} · ${m.memberNo}. ${m.name}`);
    };

    try {
      if (mode === 'combined') {
        const pdf = await buildCombinedMembersPassbookPdf(
          targetMembers,
          state,
          selectedMonth,
          lang,
          onProgress,
          () => cancelRef.current
        );
        if (pdf && !cancelRef.current) {
          const blob = pdf.output('blob');
          triggerBlobDownload(
            blob,
            `Swami_Vivekanand_All_${targetMembers.length}_Members_Combined_${selectedMonth}.pdf`
          );
          setNoticeText(
            isMr
              ? `✓ सर्व ${targetMembers.length} सभासदांची संपूर्ण एकत्रित Passbook PDF (${pdf.getNumberOfPages()} पाने) डाऊनलोड झाली!`
              : `✓ Complete Combined PDF (${pdf.getNumberOfPages()} pages for ${targetMembers.length} members) downloaded!`
          );
        }
      } else if (mode === 'individual_zip') {
        const result = await buildIndividualMembersPassbookZip(
          targetMembers,
          state,
          selectedMonth,
          lang,
          onProgress,
          () => cancelRef.current
        );
        if (result && !cancelRef.current) {
          triggerBlobDownload(
            result.blob,
            `Swami_Vivekanand_Individual_${result.count}_PDFs_${selectedMonth}.zip`
          );
          setNoticeText(
            isMr
              ? `✓ सर्व ${result.count} सभासदांच्या प्रत्येकी स्वतंत्र पासबुक PDF फाईल्स एका ZIP मध्ये पूर्ण डाऊनलोड झाल्या!`
              : `✓ All ${result.count} individual member passbook PDFs downloaded in one ZIP archive!`
          );
        }
      } else {
        // Direct individual downloads sequentially
        let downloadedCount = 0;
        for (let i = 0; i < targetMembers.length; i++) {
          if (cancelRef.current) break;
          const m = targetMembers[i];
          onProgress(i + 1, targetMembers.length, m);

          const singlePdf = buildSingleMemberPassbookPdf(m, state, selectedMonth, lang);
          const noPad = String(m.memberNo).padStart(2, '0');
          const fileName = `${noPad}_${sanitizePdfFilenamePart(m.accountNumber)}_${sanitizePdfFilenamePart(m.name)}.pdf`;
          triggerBlobDownload(singlePdf.output('blob'), fileName);
          downloadedCount += 1;
          await new Promise(r => setTimeout(r, 240));
        }

        if (!cancelRef.current) {
          setNoticeText(
            isMr
              ? downloadedCount > 10
                ? `✓ ${downloadedCount} स्वतंत्र PDF फाईल्स पाठवल्या (जर ब्राउझरने १० पेक्षा जास्त थेट फाईल्स अडवल्या असतील तर शेजारील 'ZIP एकदम' बटण वापरा).`
                : `✓ ${downloadedCount} सभासदांच्या स्वतंत्र PDF फाईल्स थेट डाऊनलोड झाल्या!`
              : `✓ Triggered ${downloadedCount} individual PDF downloads!`
          );
        }
      }
    } catch (err) {
      console.error('All members batch PDF export error:', err);
      setNoticeText(
        isMr
          ? 'PDF तयार करताना तांत्रिक अडचण आली. कृपया पुन्हा प्रयत्न करा.'
          : 'Error generating batch PDF.'
      );
    } finally {
      setIsExporting(false);
      setExportJobType(null);
    }
  };

  const handlePrintAllMembers = async () => {
    if (targetMembers.length === 0 || isExporting) return;

    cancelRef.current = false;
    setIsExporting(true);
    setExportJobType('print_all');
    setNoticeText(null);
    setProgressCurrent(0);
    setProgressTotal(targetMembers.length);

    const onProgress = (cur: number, total: number, m: BachatGatMember) => {
      setProgressCurrent(cur);
      setProgressTotal(total);
      setProgressLabel(`${m.accountNumber} · ${m.memberNo}. ${m.name}`);
    };

    try {
      if (isEmbeddedIframe()) {
        // Preview iframe blocks native window.print(); generate full multi-page Print-Ready PDF directly
        const pdf = await buildCombinedMembersPassbookPdf(
          targetMembers,
          state,
          selectedMonth,
          lang,
          onProgress,
          () => cancelRef.current
        );
        if (pdf && !cancelRef.current) {
          const blob = pdf.output('blob');
          triggerBlobDownload(
            blob,
            `Swami_Vivekanand_Print_Ready_${targetMembers.length}_Members_${selectedMonth}.pdf`
          );
          setNoticeText(
            isMr
              ? `✓ सर्व ${targetMembers.length} सभासदांची संपूर्ण प्रिंट-रेडी PDF (${pdf.getNumberOfPages()} A4 पाने) डाऊनलोड झाली — ती उघडून Ctrl+P ने पूर्ण प्रिंट करा!`
              : `✓ Complete Print-Ready PDF (${pdf.getNumberOfPages()} A4 pages) downloaded — open and print with Ctrl+P.`
          );
        }
      } else {
        // Standalone browser tab: render all A4 pages cleanly into isolated print portal & invoke window.print()
        const urls = await renderAllMembersPassbookPageDataUrls(
          targetMembers,
          state,
          selectedMonth,
          lang,
          onProgress,
          () => cancelRef.current
        );
        if (urls && urls.length > 0 && !cancelRef.current) {
          setPrintPageUrls(urls);
          await new Promise<void>(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 120)))
          );
          document.body.classList.add('printing-bg-all-members');
          const cleanupPrint = () => {
            document.body.classList.remove('printing-bg-all-members');
            setPrintPageUrls([]);
            window.removeEventListener('afterprint', cleanupPrint);
          };
          window.addEventListener('afterprint', cleanupPrint);
          window.print();
          // Fallback cleanup after print dialog closes synchronously
          setTimeout(() => {
            document.body.classList.remove('printing-bg-all-members');
          }, 500);
        }
      }
    } catch (err) {
      console.error('All members print error:', err);
      setNoticeText(
        isMr
          ? 'प्रिंट तयार करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
          : 'Error preparing print pages.'
      );
    } finally {
      setIsExporting(false);
      setExportJobType(null);
    }
  };

  const modalContent = (
    <>
      <div
        id="bachat-gat-all-members-modal-portal"
        className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/80 p-2 sm:p-4 overflow-y-auto"
      >
        <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-slate-300">
          {/* Top Modal Header */}
          <div className="bg-slate-900 text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="p-2 bg-sky-500/20 text-sky-300 rounded-xl border border-sky-400/30">
                <Files className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  {isMr
                    ? 'सर्व सभासद पासबुक PDF — एकत्रित आणि प्रत्येकी स्वतंत्र एकदम'
                    : 'All Members Passbook PDF — Combined & All Individual at Once'}
                </h2>
                <p className="text-[11px] text-slate-300">
                  {state.config.groupName} ·{' '}
                  {isMr
                    ? `निवडलेले सभासद: ${targetMembers.length} · ${formatMonthKeyMr(selectedMonth, 'mr')}`
                    : `Selected Members: ${targetMembers.length}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isExporting || targetMembers.length === 0}
                onClick={handlePrintAllMembers}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {isExporting && exportJobType === 'print_all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Printer className="w-3.5 h-3.5" />
                )}
                <span>
                  {isExporting && exportJobType === 'print_all'
                    ? `${progressCurrent}/${progressTotal}...`
                    : isMr
                    ? `प्रिंट (सर्व ${targetMembers.length})`
                    : `Print All (${targetMembers.length})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>{isMr ? 'बंद करा' : 'Close'}</span>
              </button>
            </div>
          </div>

        {/* Controls Bar: Both Menus Prominent */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3.5 space-y-3 shrink-0">
          {/* Row 1: Scope Filter + Member Preview Navigator */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-white rounded-lg border border-slate-200">
              {(
                [
                  {
                    id: 'active',
                    mr: `सक्रिय सभासद (${state.members.filter(m => m.active).length})`,
                    en: `Active (${state.members.filter(m => m.active).length})`
                  },
                  {
                    id: 'all',
                    mr: `सर्व सभासद (${state.members.length})`,
                    en: `All (${state.members.length})`
                  },
                  {
                    id: 'with_txns',
                    mr: 'फक्त व्यवहार असलेले',
                    en: 'Only With Entries'
                  }
                ] as const
              ).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isExporting}
                  onClick={() => {
                    setScope(opt.id);
                    setPreviewIdx(0);
                  }}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                    scope === opt.id
                      ? 'bg-[#002a54] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isMr ? opt.mr : opt.en}
                </button>
              ))}
            </div>

            {targetMembers.length > 0 && (
              <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white divide-x divide-slate-200 text-xs">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() =>
                    setPreviewIdx(
                      (safeIdx - 1 + targetMembers.length) % targetMembers.length
                    )
                  }
                  className="px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{isMr ? 'मागील' : 'Prev'}</span>
                </button>
                <span className="px-3 py-1.5 font-mono font-bold text-[#002a54]">
                  {safeIdx + 1} / {targetMembers.length}
                </span>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() =>
                    setPreviewIdx((safeIdx + 1) % targetMembers.length)
                  }
                  className="px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer flex items-center gap-1"
                >
                  <span>{isMr ? 'पुढील' : 'Next'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Row 2: The TWO Core Export Menus */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Menu 1: Combined Single PDF */}
            <div
              className={`p-3 rounded-xl border bg-white flex flex-col justify-between gap-2.5 ${
                initialMode === 'combined'
                  ? 'border-[#002a54] ring-1 ring-[#002a54]/15'
                  : 'border-[#002a54]/25'
              }`}
            >
              <div>
                <div className="text-xs font-extrabold text-[#002a54] flex items-center gap-1.5">
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>
                    {isMr
                      ? `१. सर्व ${targetMembers.length} सभासदांची एकत्रित PDF (एकच फाईल)`
                      : `1. Combined Single PDF (${targetMembers.length} Members)`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isMr
                    ? 'सर्व सभासदांचे पासबुक एकाच A4 PDF फाईलमध्ये — प्रत्येक सभासद स्वतंत्र पानावर.'
                    : 'All selected member passbooks merged in one multi-page PDF file.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isExporting || targetMembers.length === 0}
                  onClick={() => handleRunBatchExport('combined')}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#002a54] hover:bg-[#093e78] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {isExporting && exportJobType === 'combined' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isExporting && exportJobType === 'combined'
                      ? isMr
                        ? `तयार होत आहे (${progressCurrent}/${progressTotal})...`
                        : `Generating (${progressCurrent}/${progressTotal})...`
                      : isMr
                      ? `एकत्रित PDF डाऊनलोड (${targetMembers.length})`
                      : `Download Combined PDF (${targetMembers.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isExporting || targetMembers.length === 0}
                  onClick={handlePrintAllMembers}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#002a54] bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-[#002a54] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isMr ? 'प्रिंट' : 'Print'}</span>
                </button>
              </div>
            </div>

            {/* Menu 2: Individual Separate PDFs at Once */}
            <div className="p-3 rounded-xl border border-emerald-300 bg-white flex flex-col justify-between gap-2.5">
              <div>
                <div className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                  <FileArchive className="w-4 h-4 shrink-0" />
                  <span>
                    {isMr
                      ? `२. प्रत्येकी स्वतंत्र PDF एकदम (${targetMembers.length} वेगळ्या फाईल्स)`
                      : `2. All Individual PDFs at Once (${targetMembers.length} Files)`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isMr
                    ? 'प्रत्येक सभासदाची नावानुसार स्वतंत्र PDF (उदा. 01_BG-1001_नाव.pdf) एकदम ZIP मध्ये किंवा थेट.'
                    : 'Separate PDF per member bundled in a ZIP or downloaded directly.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isExporting || targetMembers.length === 0}
                  onClick={() => handleRunBatchExport('individual_zip')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {isExporting && exportJobType === 'individual_zip' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileArchive className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isExporting && exportJobType === 'individual_zip'
                      ? `${progressCurrent}/${progressTotal}...`
                      : isMr
                      ? `सर्व ${targetMembers.length} स्वतंत्र PDF (ZIP एकदम)`
                      : `All ${targetMembers.length} PDFs (ZIP)`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isExporting || targetMembers.length === 0}
                  onClick={() => handleRunBatchExport('individual_direct')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                  title={
                    isMr
                      ? 'प्रत्येक सभासदाची PDF थेट स्वतंत्र फाईल म्हणून डाऊनलोड करा'
                      : 'Download individual PDF files sequentially'
                  }
                >
                  <Files className="w-3.5 h-3.5" />
                  <span>
                    {isExporting && exportJobType === 'individual_direct'
                      ? `${progressCurrent}/${progressTotal}...`
                      : isMr
                      ? 'थेट स्वतंत्र PDF'
                      : 'Direct Files'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Progress Bar while Batch Generating */}
          {isExporting && (
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  {isMr ? 'तयार होत आहे:' : 'Processing:'} {progressLabel}
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-extrabold text-[#002a54]">
                    {progressCurrent} / {progressTotal}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      cancelRef.current = true;
                    }}
                    className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-bold hover:bg-rose-200 cursor-pointer"
                  >
                    {isMr ? 'थांबवा' : 'Stop'}
                  </button>
                </div>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-150"
                  style={{
                    width: `${progressTotal > 0 ? Math.round((progressCurrent / progressTotal) * 100) : 0}%`
                  }}
                />
              </div>
            </div>
          )}

          {noticeText && (
            <div className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{noticeText}</span>
            </div>
          )}
        </div>

        {/* Live A4 Member Sheet Preview & Capture Target */}
        <div className="flex-1 overflow-auto bg-slate-200 p-3 sm:p-5">
          {!currentMember || !passbookData ? (
            <div className="max-w-lg mx-auto bg-white rounded-xl border border-slate-300 p-8 text-center text-xs text-slate-500">
              {isMr
                ? 'निवडलेल्या निकषानुसार कोणताही सभासद उपलब्ध नाही.'
                : 'No members match the selected scope.'}
            </div>
          ) : (
            <div className="mx-auto bg-white text-slate-900 border border-slate-300 shadow-lg w-[740px] min-w-[740px] max-w-[740px] p-5 space-y-4">
              {/* Member Sheet Header */}
              <div className="flex items-start justify-between gap-4 border-b-2 border-[#002a54] pb-3">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-extrabold text-[#002a54] uppercase tracking-wide">
                    {state.config.groupName}
                  </div>
                  {(state.config.bankNameBranch ||
                    state.config.bankAccountNumber ||
                    state.config.ifscCode) && (
                    <div className="text-[10.5px] font-semibold text-slate-600 flex flex-wrap gap-x-3">
                      {state.config.bankNameBranch && <span>{state.config.bankNameBranch}</span>}
                      {state.config.bankAccountNumber && (
                        <span className="font-mono">Ac No. {state.config.bankAccountNumber}</span>
                      )}
                      {state.config.ifscCode && (
                        <span className="font-mono">IFSC: {state.config.ifscCode}</span>
                      )}
                    </div>
                  )}
                  <h3 className="text-lg font-extrabold text-slate-900 pt-1">
                    {currentMember.memberNo}. {currentMember.name}
                  </h3>
                  <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-4">
                    <span>
                      {isMr ? 'खाते क्र.:' : 'Acct No:'}{' '}
                      <strong className="font-mono text-[#002a54]">
                        {currentMember.accountNumber}
                      </strong>
                    </span>
                    <span>
                      {isMr ? 'सभासद ID:' : 'ID:'}{' '}
                      <strong className="font-mono">{currentMember.id}</strong>
                    </span>
                    {currentMember.mobile && (
                      <span>
                        {isMr ? 'मोबाईल:' : 'Mob:'}{' '}
                        <strong className="font-mono">{currentMember.mobile}</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right text-[10.5px] text-slate-600 space-y-0.5 shrink-0 font-mono">
                  <div className="font-bold text-[#002a54]">
                    {isMr ? 'वैयक्तिक डिजिटल पासबुक' : 'MEMBER PASSBOOK'}
                  </div>
                  <div>
                    {isMr ? 'दिनांक:' : 'Date:'} {todayIso}
                  </div>
                  <div>
                    {formatMonthKeyMr(selectedMonth, lang)}:{' '}
                    <strong
                      className={
                        passbookData.summary.paidSelectedMonth
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }
                    >
                      {passbookData.summary.paidSelectedMonth
                        ? isMr
                          ? 'जमा'
                          : 'Paid'
                        : isMr
                        ? 'बाकी'
                        : 'Due'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* 4-Metric Member Closing Summary Strip */}
              <div className="grid grid-cols-4 divide-x divide-slate-300 border border-slate-300 rounded-lg bg-slate-50 text-[11px]">
                <div className="px-2.5 py-2">
                  <div className="text-slate-500 font-bold">
                    {isMr ? 'एकूण जमा शेअर्स' : 'Total Shares'}
                  </div>
                  <div className="text-sm font-extrabold font-mono text-slate-900">
                    ₹{passbookData.summary.totalSharesDeposited.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {passbookData.summary.shareMonthsCount} {isMr ? 'महिने' : 'mo'}
                  </div>
                </div>

                <div className="px-2.5 py-2">
                  <div className="text-slate-500 font-bold">
                    {isMr ? 'बाकी कर्ज (१%)' : 'Loan Balance'}
                  </div>
                  <div className="text-sm font-extrabold font-mono text-amber-700">
                    ₹{passbookData.summary.activeLoanPrincipal.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {isMr ? 'मासिक १%:' : '1%/mo:'} ₹
                    {passbookData.summary.monthlyLoanInterestDue.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="px-2.5 py-2">
                  <div className="text-slate-500 font-bold">
                    {isMr ? 'सक्रिय FD (१०%)' : 'Active FD'}
                  </div>
                  <div className="text-sm font-extrabold font-mono text-[#002a54]">
                    ₹{passbookData.summary.activeFdPrincipal.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-emerald-700">
                    {isMr ? 'वार्षिक:' : 'Yearly:'} ₹
                    {passbookData.summary.annualFdInterestExpected.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="px-2.5 py-2">
                  <div className="text-slate-500 font-bold">
                    {isMr ? 'डिविडंट / नोंदी' : 'Dividend / Txns'}
                  </div>
                  <div className="text-sm font-extrabold font-mono text-emerald-700">
                    ₹{passbookData.summary.totalDividendReceived.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {passbookData.counts.all} {isMr ? 'एकूण व्यवहार' : 'entries'}
                  </div>
                </div>
              </div>

              {/* Active Loans Mini-Summary if any */}
              {passbookData.loans.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-extrabold text-slate-800">
                    {isMr
                      ? `कर्ज खाते तपशील (${passbookData.loans.length})`
                      : `Loans (${passbookData.loans.length})`}
                  </div>
                  <table className="w-full table-fixed border-collapse text-[10px] border border-slate-300">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                        <th className="px-2 py-1 text-left w-[15%]">{isMr ? 'दिनांक' : 'Date'}</th>
                        <th className="px-2 py-1 text-left w-[35%]">{isMr ? 'तपशील / चेक / साक्षीदार' : 'Details'}</th>
                        <th className="px-2 py-1 text-right w-[16%]">{isMr ? 'मूळ कर्ज' : 'Principal'}</th>
                        <th className="px-2 py-1 text-right w-[16%]">{isMr ? 'बाकी मुद्दल' : 'Balance'}</th>
                        <th className="px-2 py-1 text-right w-[10%]">{isMr ? '१% व्याज' : '1%/mo'}</th>
                        <th className="px-2 py-1 text-center w-[8%]">{isMr ? 'स्थिती' : 'St.'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {passbookData.loans.map(loan => (
                        <tr key={loan.id}>
                          <td className="px-2 py-1 font-mono">{loan.startDate}</td>
                          <td className="px-2 py-1 break-words">
                            {loan.chequeNumber
                              ? `${isMr ? 'चेक क्र.:' : 'Chq:'} ${loan.chequeNumber}`
                              : loan.witnessSummary || loan.notes || '-'}
                          </td>
                          <td className="px-2 py-1 text-right font-mono">
                            ₹{loan.principal.toLocaleString('en-IN')}
                          </td>
                          <td className="px-2 py-1 text-right font-mono font-bold text-amber-800">
                            ₹{loan.outstandingPrincipal.toLocaleString('en-IN')}
                          </td>
                          <td className="px-2 py-1 text-right font-mono text-rose-700">
                            {loan.status === 'active'
                              ? `₹${calcMonthlyLoanInterest(loan.outstandingPrincipal, loan.monthlyRatePct).toLocaleString('en-IN')}`
                              : '-'}
                          </td>
                          <td className="px-2 py-1 text-center font-bold">
                            {loan.status === 'active'
                              ? isMr ? 'सक्रिय' : 'Active'
                              : isMr ? 'पूर्ण' : 'Closed'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Chronological Passbook Ledger Table */}
              <div className="space-y-1">
                <div className="text-[11px] font-extrabold text-slate-800">
                  {isMr
                    ? 'एकत्रित पासबुक व्यवहार नोंदवही (शेअर्स · कर्ज · FD · डिविडंट)'
                    : 'Chronological Passbook Ledger'}
                </div>
                <table className="w-full table-fixed border-collapse text-[10px] border border-slate-300">
                  <colgroup>
                    <col style={{ width: '5%' }} />
                    <col style={{ width: '13%' }} />
                    <col style={{ width: '34%' }} />
                    <col style={{ width: '16%' }} />
                    <col style={{ width: '17%' }} />
                    <col style={{ width: '15%' }} />
                  </colgroup>
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                      <th className="px-1.5 py-1.5 text-center border-r border-slate-300">#</th>
                      <th className="px-1.5 py-1.5 text-left border-r border-slate-300">
                        {isMr ? 'दिनांक' : 'Date'}
                      </th>
                      <th className="px-1.5 py-1.5 text-left border-r border-slate-300">
                        {isMr ? 'तपशील व नोंद' : 'Particulars'}
                      </th>
                      <th className="px-1.5 py-1.5 text-right border-r border-slate-300">
                        {isMr ? 'शेअर्स (शिल्लक)' : 'Shares (Bal)'}
                      </th>
                      <th className="px-1.5 py-1.5 text-right border-r border-slate-300">
                        {isMr ? 'कर्ज (बाकी)' : 'Loan (Bal)'}
                      </th>
                      <th className="px-1.5 py-1.5 text-right">
                        {isMr ? 'FD (शिल्लक)' : 'FD (Bal)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {passbookData.entriesChronological.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-5 text-center text-slate-500">
                          {isMr
                            ? 'या सभासदाची अद्याप कोणतीही पासबुक नोंद नाही.'
                            : 'No passbook transactions recorded yet.'}
                        </td>
                      </tr>
                    ) : (
                      passbookData.entriesChronological.map((entry, idx) => (
                        <tr key={entry.txn.id} className="align-top">
                          <td className="px-1.5 py-1 text-center font-mono text-slate-500 border-r border-slate-200">
                            {idx + 1}
                          </td>
                          <td className="px-1.5 py-1 font-mono border-r border-slate-200 whitespace-nowrap">
                            <div>{entry.txn.date}</div>
                            <div className="text-[9px] text-slate-500">
                              {entry.txn.paymentMode === 'cash'
                                ? isMr ? 'रोख' : 'Cash'
                                : isMr ? 'बँक' : 'Bank'}
                            </div>
                          </td>
                          <td className="px-1.5 py-1 border-r border-slate-200 break-words">
                            <div className="font-bold text-slate-900">
                              {getTxnLabel(entry.txn.type)}
                            </div>
                            {entry.dividendReceived > 0 && (
                              <div className="text-[9.5px] font-bold text-emerald-700">
                                +₹{entry.dividendReceived.toLocaleString('en-IN')}{' '}
                                {isMr ? 'डिविडंट' : 'Dividend'}
                              </div>
                            )}
                            {entry.txn.notes && (
                              <div className="text-[9px] text-slate-500">{entry.txn.notes}</div>
                            )}
                          </td>
                          <td className="px-1.5 py-1 text-right font-mono border-r border-slate-200">
                            {entry.shareCredit > 0 ? (
                              <div className="font-bold text-emerald-700">
                                +₹{entry.shareCredit.toLocaleString('en-IN')}
                              </div>
                            ) : (
                              <div className="text-slate-300">-</div>
                            )}
                            <div className="text-[9px] text-slate-500">
                              ₹{entry.runningShareBalance.toLocaleString('en-IN')}
                            </div>
                          </td>
                          <td className="px-1.5 py-1 text-right font-mono border-r border-slate-200">
                            {entry.loanDebit > 0 ? (
                              <div className="font-bold text-amber-800">
                                +₹{entry.loanDebit.toLocaleString('en-IN')}
                              </div>
                            ) : entry.loanCredit > 0 || entry.loanInterest > 0 ? (
                              <div>
                                {entry.loanCredit > 0 && (
                                  <div className="font-bold text-emerald-700">
                                    -₹{entry.loanCredit.toLocaleString('en-IN')}
                                  </div>
                                )}
                                {entry.loanInterest > 0 && (
                                  <div className="text-[9px] text-rose-700">
                                    +{isMr ? 'व्याज' : 'Int'} ₹
                                    {entry.loanInterest.toLocaleString('en-IN')}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="text-slate-300">-</div>
                            )}
                            <div className="text-[9px] text-slate-500">
                              ₹{entry.runningLoanBalance.toLocaleString('en-IN')}
                            </div>
                          </td>
                          <td className="px-1.5 py-1 text-right font-mono">
                            {entry.fdDeposit > 0 ? (
                              <div className="font-bold text-[#002a54]">
                                +₹{entry.fdDeposit.toLocaleString('en-IN')}
                              </div>
                            ) : entry.fdWithdrawal > 0 ? (
                              <div className="font-bold text-slate-700">
                                -₹{entry.fdWithdrawal.toLocaleString('en-IN')}
                              </div>
                            ) : (
                              <div className="text-slate-300">-</div>
                            )}
                            <div className="text-[9px] text-slate-500">
                              ₹{entry.runningFdBalance.toLocaleString('en-IN')}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 border-t border-slate-300 font-extrabold text-slate-900">
                      <td colSpan={3} className="px-2 py-1.5 border-r border-slate-300">
                        {isMr ? 'अंतिम शिल्लक (Closing)' : 'Closing Balance'}
                      </td>
                      <td className="px-1.5 py-1.5 text-right font-mono text-emerald-800 border-r border-slate-300">
                        ₹{passbookData.summary.totalSharesDeposited.toLocaleString('en-IN')}
                      </td>
                      <td className="px-1.5 py-1.5 text-right font-mono text-amber-800 border-r border-slate-300">
                        ₹{passbookData.summary.activeLoanPrincipal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-1.5 py-1.5 text-right font-mono text-[#002a54]">
                        ₹{passbookData.summary.activeFdPrincipal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Footer Signature Line */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                <span>
                  {state.config.groupName} · {currentMember.accountNumber}
                </span>
                <span>
                  {isMr ? 'अध्यक्ष / सचिव स्वाक्षरी' : 'President / Secretary Signature'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

      {printPageUrls.length > 0 && (
        <div id="bachat-gat-all-members-print-portal" className="print-only">
          {printPageUrls.map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt={`Passbook page ${idx + 1}`}
              className="bg-all-members-print-page"
            />
          ))}
        </div>
      )}
    </>
  );

  return createPortal(modalContent, document.body);
};
