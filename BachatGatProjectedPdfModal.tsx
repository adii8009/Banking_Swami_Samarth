import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import jsPDF from 'jspdf';
import { toPng } from 'html-to-image';
import { Download, Printer, X, FileText, CheckCircle2 } from 'lucide-react';
import { tryNativePrintDialog } from '../utils/printHelper';
import { BachatGatState } from '../types/bachatGat';
import {
  computeProjectedNextMonthReport,
  formatMonthKeyMr,
  getNextMonthKey,
  getTodayIsoDate,
  ProjectedLoanMode,
  ProjectedMemberCollectionItem
} from '../utils/bachatGatUtils';

interface BachatGatProjectedPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: BachatGatState;
  selectedMonth: string;
  lang?: 'mr' | 'en';
}

const ROWS_PAGE_1 = 20;
const ROWS_NEXT_PAGES = 25;

export const BachatGatProjectedPdfModal: React.FC<BachatGatProjectedPdfModalProps> = ({
  isOpen,
  onClose,
  state,
  selectedMonth,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const [targetMonthKey, setTargetMonthKey] = useState<string>(() => getNextMonthKey(selectedMonth));
  const [loanMode, setLoanMode] = useState<ProjectedLoanMode>('total_min');
  const [loanMinPerLakh, setLoanMinPerLakh] = useState<string>('5000');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const pageRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (isOpen) {
      setTargetMonthKey(getNextMonthKey(selectedMonth));
      setPdfNotice(null);
    }
  }, [isOpen, selectedMonth]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add('printing-bg-projected');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('printing-bg-projected');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const report = useMemo(() => {
    return computeProjectedNextMonthReport(state, {
      targetMonthKey,
      loanMode,
      loanMinPerLakh: Math.max(state.config.monthlyShareAmount, Number(loanMinPerLakh) || 5000)
    });
  }, [state, targetMonthKey, loanMode, loanMinPerLakh]);

  const pages = useMemo(() => {
    const list = report.items;
    if (list.length === 0) return [[]] as ProjectedMemberCollectionItem[][];
    const chunks: ProjectedMemberCollectionItem[][] = [];
    chunks.push(list.slice(0, ROWS_PAGE_1));
    let cursor = ROWS_PAGE_1;
    while (cursor < list.length) {
      chunks.push(list.slice(cursor, cursor + ROWS_NEXT_PAGES));
      cursor += ROWS_NEXT_PAGES;
    }
    return chunks;
  }, [report.items]);

  if (!isOpen || typeof document === 'undefined') return null;

  const targetMonthLabel = formatMonthKeyMr(targetMonthKey, lang);
  const todayStr = getTodayIsoDate();

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    setPdfNotice(null);
    try {
      pageRefs.current = pageRefs.current.slice(0, pages.length);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const marginX = 6;
      const marginY = 6;
      const contentWidth = pageWidth - marginX * 2;
      const maxPrintableHeight = pageHeight - marginY * 2;
      let hasAddedPage = false;

      for (let i = 0; i < pages.length; i++) {
        const node = pageRefs.current[i];
        if (!node) continue;

        node.scrollIntoView({ block: 'start', inline: 'nearest' });
        await new Promise<void>(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );

        const captureWidth = Math.max(node.scrollWidth, node.offsetWidth, 740);
        const captureHeight = Math.max(node.scrollHeight, node.offsetHeight);

        const imgData = await toPng(node, {
          quality: 0.98,
          pixelRatio: 2,
          width: captureWidth,
          height: captureHeight,
          backgroundColor: '#ffffff',
          fontEmbedCSS: '',
          skipFonts: true,
          cacheBust: false,
          style: {
            margin: '0',
            boxShadow: 'none'
          }
        });

        const img = new Image();
        img.src = imgData;
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error(`Failed to render page ${i + 1}`));
        });

        const totalHeightMm = (img.height * contentWidth) / img.width;

        if (totalHeightMm <= maxPrintableHeight) {
          if (hasAddedPage) pdf.addPage();
          pdf.addImage(
            imgData,
            'PNG',
            marginX,
            marginY,
            contentWidth,
            totalHeightMm,
            undefined,
            'FAST'
          );
          hasAddedPage = true;
        } else {
          // If a page ever grows taller than one A4 height, slice cleanly across pages instead of clipping/shrinking
          const sliceHeightPx = Math.max(
            20,
            Math.floor((maxPrintableHeight * img.width) / contentWidth)
          );
          let offsetY = 0;
          while (offsetY < img.height) {
            const currentSlicePx = Math.min(sliceHeightPx, img.height - offsetY);
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = currentSlicePx;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(
                img,
                0,
                offsetY,
                img.width,
                currentSlicePx,
                0,
                0,
                img.width,
                currentSlicePx
              );
              const sliceData = canvas.toDataURL('image/png');
              const sliceHeightMm = (currentSlicePx * contentWidth) / img.width;
              if (hasAddedPage) pdf.addPage();
              pdf.addImage(
                sliceData,
                'PNG',
                marginX,
                marginY,
                contentWidth,
                sliceHeightMm,
                undefined,
                'FAST'
              );
              hasAddedPage = true;
            }
            offsetY += currentSlicePx;
          }
        }
      }

      pdf.save(`BachatGat_Projected_${targetMonthKey}.pdf`);
      setPdfNotice(
        isMr
          ? `✓ ${targetMonthLabel} साठी संपूर्ण ${report.items.length} सभासदांची कॉमन A4 PDF (${pages.length} पाने) डाऊनलोड झाली आहे.`
          : `✓ Complete Projected A4 PDF (${pages.length} pages, ${report.items.length} members) downloaded for ${targetMonthLabel}.`
      );
    } catch (err) {
      console.error('Projected Bachat Gat PDF error:', err);
      setPdfNotice(
        isMr
          ? 'PDF तयार करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
          : 'Failed to generate PDF. Please try again.'
      );
      tryNativePrintDialog();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleNativePrint = async () => {
    const opened = tryNativePrintDialog();
    if (!opened) {
      await handleDownloadPdf();
    }
  };

  const modalContent = (
    <div id="bachat-gat-projected-pdf-portal">
      <div className="bg-proj-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/80 p-2 sm:p-4 overflow-y-auto">
        <div className="bg-proj-dialog relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-slate-300">
          {/* Top Control Bar (Excluded from PDF & Print) */}
          <div className="no-print bg-slate-900 text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="p-2 bg-emerald-500/20 text-emerald-300 rounded-xl border border-emerald-400/30">
                <FileText className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  {isMr
                    ? `पुढील महिना अपेक्षित वसुली कॉमन PDF • ${targetMonthLabel}`
                    : `Next Month Projected Collection PDF • ${targetMonthLabel}`}
                </h2>
                <p className="text-[11px] text-slate-300">
                  {isMr
                    ? `सर्व ${report.items.length} सभासदांची यादी (${pages.length} A4 पाने) · एकूण अपेक्षित: ₹${report.totalProjectedCollection.toLocaleString('en-IN')}`
                    : `${report.items.length} members (${pages.length} A4 pages) · Expected: ₹${report.totalProjectedCollection.toLocaleString('en-IN')}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isGeneratingPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {isGeneratingPdf
                    ? isMr ? 'PDF तयार होत आहे...' : 'Generating PDF...'
                    : isMr ? 'कॉमन PDF डाऊनलोड करा' : 'Download Common PDF'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleNativePrint}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isMr ? 'प्रिंट' : 'Print'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title={isMr ? 'बंद करा' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Rule & Month Configuration Strip (Excluded from PDF & Print) */}
          <div className="no-print bg-slate-800 text-slate-100 px-4 sm:px-5 py-2.5 border-b border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 font-semibold">
                <span className="text-slate-300">{isMr ? 'पुढील महिना:' : 'Target Month:'}</span>
                <input
                  type="month"
                  value={targetMonthKey}
                  onChange={e => e.target.value && setTargetMonthKey(e.target.value)}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-600 font-mono text-white text-xs"
                />
              </label>

              <label className="inline-flex items-center gap-1.5 font-semibold">
                <span className="text-slate-300">{isMr ? '१ लाख कर्जावर किमान (₹):' : 'Min for ₹1L Loan:'}</span>
                <input
                  type="number"
                  min={state.config.monthlyShareAmount}
                  step="100"
                  value={loanMinPerLakh}
                  onChange={e => setLoanMinPerLakh(e.target.value)}
                  className="w-24 px-2 py-1 rounded bg-slate-900 border border-slate-600 font-mono font-bold text-emerald-300 text-xs"
                />
              </label>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-900 rounded-lg border border-slate-700">
              <button
                type="button"
                onClick={() => setLoanMode('total_min')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  loanMode === 'total_min'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isMr
                  ? `एकूण ₹${Number(loanMinPerLakh || 5000).toLocaleString('en-IN')} (शेअर ₹२,००० + १% व्याज + मुद्दल)`
                  : `Total ₹${loanMinPerLakh || 5000} incl. Share`}
              </button>
              <button
                type="button"
                onClick={() => setLoanMode('emi_plus_share')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  loanMode === 'emi_plus_share'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isMr
                  ? `कर्ज ₹${Number(loanMinPerLakh || 5000).toLocaleString('en-IN')} + शेअर ₹२,००० वेगळा`
                  : `Loan EMI ₹${loanMinPerLakh || 5000} + ₹2,000 Share`}
              </button>
            </div>
          </div>

          {pdfNotice && (
            <div className="no-print bg-emerald-600 text-white text-xs font-bold px-4 py-2 flex items-center gap-2 shrink-0">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{pdfNotice}</span>
            </div>
          )}

          {/* A4 Preview Scroll Area */}
          <div className="bg-proj-scroll flex-1 overflow-auto bg-slate-200 p-3 sm:p-5 space-y-5">
            {pages.map((pageRows, pageIndex) => {
              const isFirstPage = pageIndex === 0;
              const isLastPage = pageIndex === pages.length - 1;
              return (
                <div
                  key={pageIndex}
                  ref={el => {
                    pageRefs.current[pageIndex] = el;
                  }}
                  className="bg-projected-a4-page mx-auto bg-white text-slate-900 border border-slate-300 shadow-lg w-[740px] min-w-[740px] max-w-[740px] shrink-0 p-4 space-y-2.5"
                >
                  {/* Sheet Header */}
                  {isFirstPage ? (
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-4 border-b-2 border-[#002a54] pb-2.5">
                        <div>
                          <div className="text-[11px] font-bold text-[#002a54] uppercase tracking-wide">
                            {state.config.groupName} ({state.members.length} {isMr ? 'सभासद' : 'Members'})
                          </div>
                          <h1 className="text-lg font-extrabold text-slate-900 leading-tight mt-0.5">
                            {isMr
                              ? `पुढील महिना अपेक्षित वसुली यादी — ${targetMonthLabel}`
                              : `Projected Collection Schedule — ${targetMonthLabel}`}
                          </h1>
                          {(state.config.bankNameBranch || state.config.bankAccountNumber || state.config.ifscCode) && (
                            <div className="text-[10.5px] font-bold text-slate-700 mt-0.5 flex flex-wrap items-center gap-x-3">
                              {state.config.bankNameBranch && <span>{state.config.bankNameBranch}</span>}
                              {state.config.bankAccountNumber && (
                                <span className="font-mono">Ac No. {state.config.bankAccountNumber}</span>
                              )}
                              {state.config.ifscCode && (
                                <span className="font-mono">IFSC: {state.config.ifscCode}</span>
                              )}
                            </div>
                          )}
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            {isMr
                              ? `नियम: बिगर कर्ज सभासद ₹${report.nonLoanAmount.toLocaleString('en-IN')} (शेअर्स) · ₹१,००,००० कर्जदार किमान ${
                                  loanMode === 'total_min'
                                    ? `₹${report.loanMinTotalPerLakh.toLocaleString('en-IN')} एकूण (शेअर्स + १% व्याज + मुद्दल)`
                                    : `₹${report.loanMinTotalPerLakh.toLocaleString('en-IN')} कर्ज हप्ता + ₹${report.nonLoanAmount.toLocaleString('en-IN')} शेअर्स`
                                }`
                              : `Rule: Non-Loan ₹${report.nonLoanAmount} · Loan ₹1L min ₹${report.loanMinTotalPerLakh}`}
                          </p>
                        </div>
                        <div className="text-right text-[11px] font-mono text-slate-600 shrink-0">
                          <div>{isMr ? `दिनांक: ${todayStr}` : `Date: ${todayStr}`}</div>
                          <div>
                            {isMr
                              ? `पान ${pageIndex + 1} / ${pages.length}`
                              : `Page ${pageIndex + 1} of ${pages.length}`}
                          </div>
                        </div>
                      </div>

                      {/* Hairline Summary Strip */}
                      <div className="grid grid-cols-5 divide-x divide-slate-300 border border-slate-300 rounded-lg bg-slate-50 text-[11px]">
                        <div className="px-2.5 py-2">
                          <div className="text-slate-500 font-bold">{isMr ? 'एकूण सभासद' : 'Members'}</div>
                          <div className="text-sm font-extrabold font-mono text-slate-900">
                            {report.items.length}
                          </div>
                          <div className="text-[10px] text-slate-600">
                            {isMr
                              ? `कर्जदार: ${report.borrowerCount} · बिगर कर्ज: ${report.nonLoanCount}`
                              : `Loan: ${report.borrowerCount} · Clear: ${report.nonLoanCount}`}
                          </div>
                        </div>
                        <div className="px-2.5 py-2">
                          <div className="text-slate-500 font-bold">{isMr ? 'अपेक्षित शेअर्स' : 'Shares'}</div>
                          <div className="text-sm font-extrabold font-mono tabular-nums text-[#002a54]">
                            ₹{report.totalProjectedShare.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div className="px-2.5 py-2">
                          <div className="text-slate-500 font-bold">{isMr ? 'अपेक्षित १% व्याज' : '1% Interest'}</div>
                          <div className="text-sm font-extrabold font-mono tabular-nums text-rose-700">
                            ₹{report.totalProjectedInterest.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div className="px-2.5 py-2">
                          <div className="text-slate-500 font-bold">{isMr ? 'अपेक्षित मुद्दल' : 'Loan Prin.'}</div>
                          <div className="text-sm font-extrabold font-mono tabular-nums text-amber-800">
                            ₹{report.totalProjectedPrincipal.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div className="px-2.5 py-2 bg-emerald-50/70">
                          <div className="text-emerald-900 font-bold">
                            {isMr ? 'एकूण अपेक्षित वसुली' : 'Total Expected'}
                          </div>
                          <div className="text-sm font-extrabold font-mono tabular-nums text-emerald-800">
                            ₹{report.totalProjectedCollection.toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between border-b border-slate-300 pb-2 text-[11px]">
                      <div className="font-extrabold text-[#002a54]">
                        {state.config.groupName} — {targetMonthLabel}{' '}
                        {isMr ? 'अपेक्षित वसुली यादी (पुढील भाग)' : 'Projected Collection (Contd.)'}
                      </div>
                      <div className="font-mono text-slate-600">
                        {isMr
                          ? `पान ${pageIndex + 1} / ${pages.length}`
                          : `Page ${pageIndex + 1} of ${pages.length}`}
                      </div>
                    </div>
                  )}

                  {/* Member Projection Table */}
                  <table className="w-full table-fixed border-collapse text-[10.5px]">
                    <colgroup>
                      <col style={{ width: '4.5%' }} />
                      <col style={{ width: '10.5%' }} />
                      <col style={{ width: '23%' }} />
                      <col style={{ width: '13%' }} />
                      <col style={{ width: '10%' }} />
                      <col style={{ width: '10%' }} />
                      <col style={{ width: '10%' }} />
                      <col style={{ width: '12%' }} />
                      <col style={{ width: '7%' }} />
                    </colgroup>
                    <thead>
                      <tr className="bg-slate-100 border-y border-slate-400 text-slate-800 font-extrabold">
                        <th className="px-1 py-1.5 text-center border-x border-slate-300">#</th>
                        <th className="px-1.5 py-1.5 text-left border-r border-slate-300">
                          {isMr ? 'खाते क्र.' : 'Acct No.'}
                        </th>
                        <th className="px-1.5 py-1.5 text-left border-r border-slate-300">
                          {isMr ? 'सभासदाचे नाव' : 'Member Name'}
                        </th>
                        <th className="px-1.5 py-1.5 text-right border-r border-slate-300">
                          {isMr ? 'बाकी कर्ज' : 'Loan Bal.'}
                        </th>
                        <th className="px-1.5 py-1.5 text-right border-r border-slate-300">
                          {isMr ? 'शेअर्स' : 'Share'}
                        </th>
                        <th className="px-1.5 py-1.5 text-right border-r border-slate-300">
                          {isMr ? '१% व्याज' : '1% Int.'}
                        </th>
                        <th className="px-1.5 py-1.5 text-right border-r border-slate-300">
                          {isMr ? 'मुद्दल हप्ता' : 'Prin.'}
                        </th>
                        <th className="px-1.5 py-1.5 text-right border-r border-slate-300 bg-emerald-50 text-emerald-950">
                          {isMr ? 'एकूण देय' : 'Total'}
                        </th>
                        <th className="px-1 py-1.5 text-center border-r border-slate-300">
                          {isMr ? 'सही' : 'Sign'}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map(item => (
                        <tr
                          key={item.member.id}
                          className={`border-b border-slate-200 ${
                            item.hasLoan ? 'bg-amber-50/30' : 'bg-white'
                          }`}
                        >
                          <td className="px-1 py-1 text-center font-mono text-slate-600 border-x border-slate-200">
                            {item.member.memberNo}
                          </td>
                          <td className="px-1.5 py-1 font-mono font-bold text-[#002a54] border-r border-slate-200 whitespace-nowrap">
                            {item.member.accountNumber}
                          </td>
                          <td className="px-1.5 py-1 font-semibold text-slate-900 border-r border-slate-200 break-words">
                            {item.member.name}
                          </td>
                          <td className="px-1.5 py-1 text-right font-mono tabular-nums text-amber-800 border-r border-slate-200 whitespace-nowrap">
                            {item.activeLoanPrincipal > 0
                              ? `₹${item.activeLoanPrincipal.toLocaleString('en-IN')}`
                              : '-'}
                          </td>
                          <td className="px-1.5 py-1 text-right font-mono tabular-nums text-slate-800 border-r border-slate-200 whitespace-nowrap">
                            ₹{item.projectedShare.toLocaleString('en-IN')}
                          </td>
                          <td className="px-1.5 py-1 text-right font-mono tabular-nums text-rose-700 border-r border-slate-200 whitespace-nowrap">
                            {item.projectedInterest > 0
                              ? `₹${item.projectedInterest.toLocaleString('en-IN')}`
                              : '-'}
                          </td>
                          <td className="px-1.5 py-1 text-right font-mono tabular-nums text-slate-800 border-r border-slate-200 whitespace-nowrap">
                            {item.projectedPrincipal > 0
                              ? `₹${item.projectedPrincipal.toLocaleString('en-IN')}`
                              : '-'}
                          </td>
                          <td className="px-1.5 py-1 text-right font-mono tabular-nums font-extrabold text-emerald-900 bg-emerald-50/40 border-r border-slate-200 whitespace-nowrap">
                            ₹{item.projectedTotal.toLocaleString('en-IN')}
                          </td>
                          <td className="px-1 py-1 border-r border-slate-200" />
                        </tr>
                      ))}
                    </tbody>

                    {isLastPage && (
                      <tfoot>
                        <tr className="bg-slate-100 border-y-2 border-slate-400 font-extrabold text-slate-900">
                          <td className="px-1 py-1.5 text-center font-mono border-x border-slate-300">
                            {report.items.length}
                          </td>
                          <td colSpan={2} className="px-1.5 py-1.5 border-r border-slate-300">
                            {isMr ? 'एकूण एकत्रित बेरीज (सर्व सभासद)' : 'Grand Total'}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono tabular-nums text-amber-800 border-r border-slate-300 whitespace-nowrap">
                            ₹{report.totalLoanOutstandingBefore.toLocaleString('en-IN')}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono tabular-nums border-r border-slate-300 whitespace-nowrap">
                            ₹{report.totalProjectedShare.toLocaleString('en-IN')}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono tabular-nums text-rose-700 border-r border-slate-300 whitespace-nowrap">
                            ₹{report.totalProjectedInterest.toLocaleString('en-IN')}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono tabular-nums border-r border-slate-300 whitespace-nowrap">
                            ₹{report.totalProjectedPrincipal.toLocaleString('en-IN')}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono tabular-nums text-emerald-900 bg-emerald-100/70 border-r border-slate-300 whitespace-nowrap">
                            ₹{report.totalProjectedCollection.toLocaleString('en-IN')}
                          </td>
                          <td className="px-1 py-1.5 border-r border-slate-300" />
                        </tr>
                      </tfoot>
                    )}
                  </table>

                  {/* Footer / Signature Block on Last Page */}
                  {isLastPage && (
                    <div className="pt-3 flex items-end justify-between text-[11px] text-slate-700">
                      <div className="space-y-0.5">
                        <div className="font-semibold">
                          {isMr
                            ? `* यादीतील सर्व हप्ते भरल्यास गटाचे एकूण बाकी कर्ज ₹${report.totalLoanOutstandingBefore.toLocaleString('en-IN')} वरून ₹${report.totalLoanOutstandingAfter.toLocaleString('en-IN')} इतके कमी होईल.`
                            : `* Total loan balance reduces from ₹${report.totalLoanOutstandingBefore.toLocaleString('en-IN')} to ₹${report.totalLoanOutstandingAfter.toLocaleString('en-IN')}.`}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {isMr
                            ? 'टीप: कर्जदाराकडे १ लाख रुपयांपेक्षा जास्त किंवा कमी कर्ज असल्यास १% व्याजासह प्रमाणानुसार किमान हप्ता दाखवला आहे.'
                            : 'Note: Loan installments scale with remaining principal and 1% monthly interest.'}
                        </div>
                      </div>
                      <div className="flex items-center gap-8 pt-4 shrink-0">
                        <div className="text-center border-t border-slate-400 pt-1 w-28 font-bold">
                          {isMr ? 'सचिव सही' : 'Secretary'}
                        </div>
                        <div className="text-center border-t border-slate-400 pt-1 w-28 font-bold">
                          {isMr ? 'अध्यक्ष सही' : 'President'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
