import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Download, X, FileSpreadsheet, Layers, Maximize2, CheckCircle2 } from 'lucide-react';
import jsPDF from 'jspdf';
import { toPng } from 'html-to-image';
import { tryNativePrintDialog } from '../utils/printHelper';
import { DenominationCounts, OtherCashAccount } from './ByCashDenominationMenu';
import {
  CashPlannerStore,
  PlannerTotalsSummary,
  computePlannerTotals
} from './CashPlannerPanel';

const HIGH_ACCOUNT_THRESHOLD = 10000;
const SINGLE_A4_PRINTABLE_HEIGHT_PX = 1035; // 274mm at 96dpi — fits cleanly inside 287mm printable A4 height

const DENOM_ROWS: Array<{
  key: keyof Omit<DenominationCounts, 'coinsAmount' | 'openingCash'>;
  value: number;
  label: string;
}> = [
  { key: 'n500', value: 500, label: '₹500' },
  { key: 'n200', value: 200, label: '₹200' },
  { key: 'n100', value: 100, label: '₹100' },
  { key: 'n50', value: 50, label: '₹50' },
  { key: 'n20', value: 20, label: '₹20' },
  { key: 'n10', value: 10, label: '₹10' }
];

interface ByCashPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  cashDateKey: string;
  denoms: DenominationCounts;
  otherAccounts: OtherCashAccount[];
  extraAnamatAccounts: OtherCashAccount[];
  denoCashTotal: number;
  totalNoteCount: number;
  otherAccountsTotal: number;
  anamatTotal: number;
  totalCashGrand: number;
  netOwnCash: number;
  netCashChange: number;
  cashInAmount: number;
  cashOutAmount: number;
  expectedDrawerCash: number;
  drawerVariance: number;
  plannerStore: CashPlannerStore;
  savedAt?: string;
  lang?: 'mr' | 'en';
}

export const ByCashPrintModal: React.FC<ByCashPrintModalProps> = ({
  isOpen,
  onClose,
  cashDateKey,
  denoms,
  otherAccounts,
  extraAnamatAccounts,
  denoCashTotal,
  totalNoteCount,
  otherAccountsTotal,
  anamatTotal,
  totalCashGrand,
  netOwnCash,
  netCashChange,
  cashInAmount,
  cashOutAmount,
  expectedDrawerCash,
  drawerVariance,
  plannerStore,
  savedAt,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const a4FrameRef = useRef<HTMLDivElement>(null);
  const contentMeasureRef = useRef<HTMLDivElement>(null);
  const [includePlanner, setIncludePlanner] = useState(true);
  const [fitOnePage, setFitOnePage] = useState(true);
  const [fitScale, setFitScale] = useState(1);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  // Add body classes so @media print isolates #cash-menu-print-portal cleanly
  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add('printing-cash-menu');
    if (fitOnePage) {
      document.body.classList.add('cash-menu-fit-one-page');
    } else {
      document.body.classList.remove('cash-menu-fit-one-page');
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('printing-cash-menu');
      document.body.classList.remove('cash-menu-fit-one-page');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, fitOnePage, onClose]);

  // Measure unscaled height of the 196mm content and compute exact CSS transform scale to fit 1 A4 page
  useLayoutEffect(() => {
    if (!isOpen || !contentMeasureRef.current) return;
    const measure = () => {
      const el = contentMeasureRef.current;
      if (!el) return;
      if (!fitOnePage) {
        setFitScale(1);
        return;
      }
      // Temporarily read scrollHeight; since transform:scale doesn't alter scrollHeight, scrollHeight is true unscaled height
      const unscaledHeight = el.scrollHeight;
      if (unscaledHeight > SINGLE_A4_PRINTABLE_HEIGHT_PX) {
        const nextScale = Math.max(
          0.5,
          Number((SINGLE_A4_PRINTABLE_HEIGHT_PX / unscaledHeight).toFixed(4))
        );
        setFitScale(nextScale);
      } else {
        setFitScale(1);
      }
    };
    measure();
    const raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [
    isOpen,
    fitOnePage,
    includePlanner,
    otherAccounts.length,
    extraAnamatAccounts.length,
    plannerStore,
    cashDateKey
  ]);

  if (!isOpen || typeof document === 'undefined') return null;

  const plannerTotals: PlannerTotalsSummary = computePlannerTotals(plannerStore, cashDateKey);
  const pettyList = plannerStore.pettyExpensesByDate[cashDateKey] || [];
  const totalCommitments =
    plannerTotals.pettyExpensesTotal +
    plannerTotals.staffPendingAmount +
    plannerTotals.loanPendingAmount +
    plannerTotals.pigmyDailyTotal;
  const surplusAfterCommitments = netOwnCash - totalCommitments;
  const hasOpeningCash = (denoms.openingCash || 0) > 0;

  const handleDownloadPdf = async (fromPrintFallback = false) => {
    const captureNode = fitOnePage ? a4FrameRef.current : contentMeasureRef.current;
    if (!captureNode) return;
    setIsGeneratingPdf(true);
    setPrintNotice(null);
    try {
      const imgData = await toPng(captureNode, {
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        fontEmbedCSS: '',
        skipFonts: true,
        cacheBust: false
      });

      const img = new Image();
      img.src = imgData;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load rendered PNG for PDF'));
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const marginX = 6;
      const marginY = 5;
      const contentWidth = pageWidth - marginX * 2;
      const printableHeight = pageHeight - marginY * 2;

      if (fitOnePage) {
        const scale = Math.min(contentWidth / img.width, printableHeight / img.height);
        const drawWidth = img.width * scale;
        const drawHeight = img.height * scale;
        const xOffset = (pageWidth - drawWidth) / 2;
        pdf.addImage(imgData, 'PNG', xOffset, marginY, drawWidth, drawHeight, undefined, 'FAST');
      } else {
        const imgHeightMm = (img.height * contentWidth) / img.width;
        let heightLeft = imgHeightMm;
        let pageIndex = 0;

        while (heightLeft > 0.5 || pageIndex === 0) {
          if (pageIndex > 0) pdf.addPage();
          const yOffset = marginY - pageIndex * printableHeight;
          pdf.addImage(imgData, 'PNG', marginX, yOffset, contentWidth, imgHeightMm, undefined, 'FAST');

          pdf.setFillColor(255, 255, 255);
          pdf.rect(0, 0, pageWidth, marginY, 'F');
          pdf.rect(0, pageHeight - marginY, pageWidth, marginY, 'F');

          heightLeft -= printableHeight;
          pageIndex += 1;
        }
      }

      pdf.save(`SBI_Rokh_Rakkam_Menu_A4_${cashDateKey}.pdf`);
      setPrintNotice(
        fromPrintFallback
          ? isMr
            ? '✓ प्रिव्ह्यू विंडोमध्ये थेट प्रिंट ब्लॉक असल्याने रोख मेनूची A4 PDF फाईल डाऊनलोड केली आहे — फाईल उघडून प्रिंट करा.'
            : '✓ Native print was blocked by preview iframe; A4 PDF downloaded so you can print directly.'
          : isMr
            ? '✓ रोख रक्कम मेनू A4 PDF डाऊनलोड झाली आहे.'
            : '✓ Cash Menu A4 PDF downloaded.'
      );
    } catch (err) {
      console.error('Cash Menu PDF generation error:', err);
      tryNativePrintDialog();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleNativePrint = async () => {
    const opened = tryNativePrintDialog();
    if (!opened) {
      await handleDownloadPdf(true);
    }
  };

  const innerScaleStyle: React.CSSProperties =
    fitOnePage && fitScale < 1
      ? {
          width: `${(100 / fitScale).toFixed(3)}%`,
          transform: `scale(${fitScale})`,
          transformOrigin: 'top left'
        }
      : {
          width: '100%'
        };

  const modalContent = (
    <div id="cash-menu-print-portal">
      <div className="cash-menu-print-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/80 p-2 sm:p-4 overflow-y-auto">
        <div className="cash-menu-print-dialog relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-slate-300">
          {/* Top Print Toolbar (Hidden during printing) */}
          <div className="no-print bg-slate-900 text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-700 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="p-2 bg-emerald-500/20 text-emerald-300 rounded-xl border border-emerald-400/30">
                <Printer className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-black text-white">
                  {isMr
                    ? `रोख रक्कम मेनू A4 प्रिंट • तारीख ${cashDateKey}`
                    : `Cash Menu A4 Print Preview • ${cashDateKey}`}
                </h2>
                <p className="text-[11px] text-slate-300">
                  {fitOnePage
                    ? isMr
                      ? `संपूर्ण मेनू १ A4 पानावर फिट केला आहे (${Math.round(fitScale * 100)}% स्केल)`
                      : `Fitted onto 1 A4 portrait page (${Math.round(fitScale * 100)}% scale)`
                    : isMr
                      ? 'पूर्ण आकारातील बहु-पृष्ठीय प्रिंट स्वरूप'
                      : 'Full-scale multi-page layout'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFitOnePage(prev => !prev)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer border transition ${
                  fitOnePage
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                }`}
                title="संपूर्ण तक्ता एका A4 पानावर बसवा"
              >
                <Maximize2 className="w-3 h-3" />
                <span>{fitOnePage ? '✓ १ A4 पान (Fit)' : 'मल्टी-पेज'}</span>
              </button>

              <div className="flex items-center bg-slate-800 rounded-xl p-1 border border-slate-700">
                <button
                  type="button"
                  onClick={() => setIncludePlanner(true)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                    includePlanner ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>{isMr ? 'संपूर्ण मेनू' : 'Full Menu'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncludePlanner(false)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                    !includePlanner ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  <span>{isMr ? 'फक्त ३ रोख तक्ते' : 'Cash Tables Only'}</span>
                </button>
              </div>

              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={() => handleDownloadPdf(false)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isGeneratingPdf ? (isMr ? 'PDF तयार होत आहे...' : 'Generating...') : 'A4 PDF डाऊनलोड'}</span>
              </button>

              <button
                type="button"
                onClick={handleNativePrint}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isMr ? 'प्रिंट करा (A4)' : 'Print (A4)'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
                aria-label="Close Print Preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {printNotice && (
            <div className="no-print bg-emerald-600 text-white text-xs font-bold px-4 py-2 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{printNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setPrintNotice(null)}
                className="p-0.5 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Scrollable Preview Area with Exact A4 Frame (196mm x 278mm when Fit-1-Page is ON) */}
          <div className="cash-menu-print-scroll flex-1 overflow-auto bg-slate-200 p-3 sm:p-5">
            <div
              ref={a4FrameRef}
              style={{
                width: '196mm',
                height: fitOnePage ? '278mm' : 'auto',
                overflow: fitOnePage ? 'hidden' : 'visible'
              }}
              className="cash-menu-a4-frame bg-white text-slate-950 mx-auto p-3 border border-slate-300 shadow-lg"
            >
              <div
                ref={contentMeasureRef}
                style={innerScaleStyle}
                className="space-y-1.5 text-[9.5px] leading-tight font-sans"
              >
                {/* Official Compact A4 Print Header */}
                <div className="border-b-2 border-slate-900 pb-1.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[8.5px] font-bold uppercase tracking-wider text-emerald-800">
                      SBI Kiosk Banking • Swami Samarth Banking &amp; e-Seva Center, Tuljapur
                    </div>
                    <h1 className="text-sm font-black text-slate-950 leading-snug">
                      रोख रक्कम मेनू — दैनंदिन ताळमेळ व आर्थिक नियोजन अहवाल
                    </h1>
                  </div>
                  <div className="text-right font-mono text-[9px] bg-slate-50 border border-slate-300 rounded px-2.5 py-1 shrink-0">
                    <div>
                      तारीख: <strong className="text-[11px] text-slate-950">{cashDateKey}</strong> •{' '}
                      <span className="text-slate-600">
                        {savedAt ? `सेव (${new Date(savedAt).toLocaleTimeString('mr-IN')})` : 'चालू नोंद'}
                      </span>
                    </div>
                    <div className="text-[8px] text-slate-500">
                      प्रिंट: {new Date().toLocaleDateString('mr-IN')} {new Date().toLocaleTimeString('mr-IN')}
                    </div>
                  </div>
                </div>

                {/* Compact 4-Card Summary Strip */}
                <div className="grid grid-cols-4 gap-1.5">
                  <div className="border border-slate-300 rounded px-2 py-1 bg-emerald-50/70">
                    <div className="text-[8px] font-bold text-slate-600">1. DENO CASH ({totalNoteCount} नोटा)</div>
                    <div className="text-xs font-mono font-black text-slate-950">
                      ₹{denoCashTotal.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="border border-slate-300 rounded px-2 py-1 bg-lime-100/80">
                    <div className="text-[8px] font-bold text-slate-700">2. TOTAL CASH (DENO + OTHER)</div>
                    <div className="text-xs font-mono font-black text-slate-950">
                      ₹{totalCashGrand.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="border border-purple-300 rounded px-2 py-1 bg-purple-50">
                    <div className="text-[8px] font-bold text-purple-900">3. (-) जादा अनामत रक्कम</div>
                    <div className="text-xs font-mono font-black text-purple-950">
                      ₹{anamatTotal.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="border border-emerald-800 rounded px-2 py-1 bg-emerald-700 text-white">
                    <div className="text-[8px] font-bold text-emerald-100">4. निव्वळ स्वतःची रोख (NET OWN CASH)</div>
                    <div className="text-xs font-mono font-black">
                      {netOwnCash < 0 ? '-' : ''}₹{Math.abs(netOwnCash).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* PART A: 3 CORE CASH TABLES SIDE BY SIDE (ALWAYS 3 COLS ON A4 WIDTH) */}
                <div className="grid grid-cols-3 gap-2 items-start">
                  {/* 1. CASH DENO */}
                  <table className="w-full text-[9.5px] border-collapse border border-slate-500">
                    <thead>
                      <tr className="bg-indigo-100 font-black text-slate-950">
                        <th colSpan={3} className="border border-slate-500 px-1.5 py-[2px] text-center">
                          1. CASH DENO
                        </th>
                      </tr>
                      <tr className="bg-emerald-50 font-bold text-slate-800">
                        <th className="border border-slate-400 px-1.5 py-[2px] text-center">DENO</th>
                        <th className="border border-slate-400 px-1.5 py-[2px] text-center">COUNT</th>
                        <th className="border border-slate-400 px-1.5 py-[2px] text-right">TOTAL</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono">
                      {DENOM_ROWS.map(d => {
                        const cnt = denoms[d.key] || 0;
                        return (
                          <tr key={d.key}>
                            <td className="border border-slate-400 px-1.5 py-[2px] text-center font-bold bg-orange-50/80">
                              {d.label}
                            </td>
                            <td className="border border-slate-400 px-1.5 py-[2px] text-center">{cnt}</td>
                            <td className="border border-slate-400 px-1.5 py-[2px] text-right font-bold">
                              {(cnt * d.value).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        );
                      })}
                      <tr>
                        <td className="border border-slate-400 px-1.5 py-[2px] text-center font-sans font-bold">नाणी (₹)</td>
                        <td className="border border-slate-400 px-1.5 py-[2px] text-center">-</td>
                        <td className="border border-slate-400 px-1.5 py-[2px] text-right font-bold">
                          {(denoms.coinsAmount || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr className="font-black bg-emerald-700 text-white">
                        <td colSpan={2} className="border border-slate-500 px-1.5 py-[3px] font-sans">
                          DENO CASH ({totalNoteCount})
                        </td>
                        <td className="border border-slate-500 px-1.5 py-[3px] text-right">
                          {denoCashTotal.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* 2. OTHER ACCOUNTS */}
                  <table className="w-full text-[9.5px] border-collapse border border-slate-500">
                    <thead>
                      <tr className="bg-red-600 text-white font-black">
                        <th colSpan={2} className="border border-slate-500 px-1.5 py-[2px] text-center">
                          2. OTHER (इतर खाती • &gt;10k ठळक)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className={denoCashTotal > HIGH_ACCOUNT_THRESHOLD ? 'bg-amber-100 font-black' : ''}>
                        <td className="border border-slate-400 px-1.5 py-[2px] font-bold">DENO CASH</td>
                        <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono font-black">
                          {denoCashTotal.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      {otherAccounts.map(acc => {
                        const amt = Number(acc.amount) || 0;
                        const isHigh = amt > HIGH_ACCOUNT_THRESHOLD;
                        return (
                          <tr key={acc.id} className={isHigh ? 'bg-amber-100 font-black' : ''}>
                            <td className={`border border-slate-400 px-1.5 py-[2px] ${isHigh ? 'font-black text-slate-950' : ''}`}>
                              {acc.name}
                            </td>
                            <td
                              className={`border border-slate-400 px-1.5 py-[2px] text-right font-mono ${
                                isHigh ? 'font-black text-rose-900' : 'font-semibold'
                              }`}
                            >
                              {amt.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-slate-100 font-bold text-slate-700">
                        <td className="border border-slate-400 px-1.5 py-[2px]">इतर खाती बेरीज</td>
                        <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono">
                          {otherAccountsTotal.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr className="bg-lime-400 font-black text-slate-950">
                        <td className="border border-slate-500 px-1.5 py-[3px]">TOTAL CASH</td>
                        <td className="border border-slate-500 px-1.5 py-[3px] text-right font-mono">
                          ₹{totalCashGrand.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* 3. EXTRA ANAMAT + NET OWN CASH */}
                  <table className="w-full text-[9.5px] border-collapse border border-slate-500">
                    <thead>
                      <tr className="bg-purple-700 text-white font-black">
                        <th colSpan={2} className="border border-slate-500 px-1.5 py-[2px] text-center">
                          3. जादा अनामत रक्कम
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {extraAnamatAccounts.length === 0 ? (
                        <tr>
                          <td colSpan={2} className="border border-slate-400 px-1.5 py-1.5 text-center text-slate-400">
                            नोंद नाही (₹0)
                          </td>
                        </tr>
                      ) : (
                        extraAnamatAccounts.map(acc => {
                          const amt = Number(acc.amount) || 0;
                          const isHigh = amt > HIGH_ACCOUNT_THRESHOLD;
                          return (
                            <tr key={acc.id} className={isHigh ? 'bg-amber-100 font-black' : ''}>
                              <td className={`border border-slate-400 px-1.5 py-[2px] ${isHigh ? 'font-black text-slate-950' : ''}`}>
                                {acc.name}
                              </td>
                              <td
                                className={`border border-slate-400 px-1.5 py-[2px] text-right font-mono ${
                                  isHigh ? 'font-black text-rose-900' : 'font-semibold'
                                }`}
                              >
                                {amt.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          );
                        })
                      )}
                      <tr className="bg-purple-200 font-black text-purple-950">
                        <td className="border border-slate-500 px-1.5 py-[3px]">TOTAL ANAMAT</td>
                        <td className="border border-slate-500 px-1.5 py-[3px] text-right font-mono">
                          ₹{anamatTotal.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr className="bg-emerald-700 font-black text-white">
                        <td className="border border-slate-500 px-1.5 py-[3px]">NET OWN CASH</td>
                        <td className="border border-slate-500 px-1.5 py-[3px] text-right font-mono">
                          {netOwnCash < 0 ? '-' : ''}₹{Math.abs(netOwnCash).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* COMPACT DRAWER RECONCILIATION BAR */}
                <div className="border border-slate-400 rounded px-2 py-1 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono">
                  <span>
                    सुरुवातीची रोख: <strong>₹{(denoms.openingCash || 0).toLocaleString('en-IN')}</strong>
                  </span>
                  <span>
                    जमा (+): <strong className="text-emerald-800">₹{cashInAmount.toLocaleString('en-IN')}</strong>
                  </span>
                  <span>
                    वाटप (-): <strong className="text-rose-800">₹{cashOutAmount.toLocaleString('en-IN')}</strong>
                  </span>
                  <span>
                    व्यवहार फरक: <strong>{netCashChange < 0 ? '-' : '+'}₹{Math.abs(netCashChange).toLocaleString('en-IN')}</strong>
                  </span>
                  {hasOpeningCash && (
                    <span>
                      अपेक्षित गल्ला: <strong>₹{expectedDrawerCash.toLocaleString('en-IN')}</strong> (
                      <strong className={drawerVariance === 0 ? 'text-emerald-800' : 'text-rose-800'}>
                        {drawerVariance === 0
                          ? 'ताळमेळ बरोबर ✓'
                          : drawerVariance > 0
                            ? `+₹${drawerVariance.toLocaleString('en-IN')}`
                            : `-₹${Math.abs(drawerVariance).toLocaleString('en-IN')}`}
                      </strong>
                      )
                    </span>
                  )}
                </div>

                {/* PART B: COMPLETE FINANCIAL PLANNING (ALWAYS 2x2 GRID ON A4 WIDTH) */}
                {includePlanner && (
                  <div className="space-y-1.5">
                    <div className="bg-slate-900 text-white px-2.5 py-1 rounded flex items-center justify-between gap-2">
                      <span className="font-black text-[10px]">
                        4. खर्च व आर्थिक नियोजन (किरकोळ खर्च · कामगार पगार · कर्जाचे हफ्ते · पिग्मी)
                      </span>
                      <span className="font-mono text-[9.5px] text-amber-300 font-bold">
                        एकूण नियोजित तरतूद: ₹{totalCommitments.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 items-start">
                      {/* 4.1 Petty Expenses */}
                      <table className="w-full text-[9px] border-collapse border border-slate-500">
                        <thead>
                          <tr className="bg-amber-600 text-white font-black">
                            <th colSpan={2} className="border border-slate-500 px-1.5 py-[2px] text-left">
                              ४.१ दैनिक किरकोळ खर्च ({cashDateKey})
                            </th>
                          </tr>
                          <tr className="bg-amber-50 font-bold text-slate-800">
                            <th className="border border-slate-400 px-1.5 py-[2px] text-left">तपशील</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-right w-20">रक्कम (₹)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pettyList.length === 0 ? (
                            <tr>
                              <td colSpan={2} className="border border-slate-400 px-1.5 py-1 text-center text-slate-400">
                                नोंद नाही (₹0)
                              </td>
                            </tr>
                          ) : (
                            pettyList.map(item => (
                              <tr key={item.id}>
                                <td className="border border-slate-400 px-1.5 py-[2px] font-semibold">{item.title}</td>
                                <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono font-bold">
                                  ₹{(Number(item.amount) || 0).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))
                          )}
                          <tr className="bg-amber-100 font-black text-amber-950">
                            <td className="border border-slate-500 px-1.5 py-[2px]">एकूण किरकोळ खर्च</td>
                            <td className="border border-slate-500 px-1.5 py-[2px] text-right font-mono">
                              ₹{plannerTotals.pettyExpensesTotal.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {/* 4.2 Staff Salaries */}
                      <table className="w-full text-[9px] border-collapse border border-slate-500">
                        <thead>
                          <tr className="bg-blue-700 text-white font-black">
                            <th colSpan={4} className="border border-slate-500 px-1.5 py-[2px] text-left">
                              ४.२ कामगार पगार नियोजन (Staff Salaries)
                            </th>
                          </tr>
                          <tr className="bg-blue-50 font-bold text-slate-800">
                            <th className="border border-slate-400 px-1.5 py-[2px] text-left">कामगार</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-right">मासिक</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-right">दिलेले</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-center">स्थिती</th>
                          </tr>
                        </thead>
                        <tbody>
                          {plannerStore.staffSalaries.map(st => (
                            <tr key={st.id}>
                              <td className="border border-slate-400 px-1.5 py-[2px] font-semibold">
                                {st.staffName} <span className="text-[8px] text-slate-500">({st.role})</span>
                              </td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono">
                                ₹{st.monthlySalary.toLocaleString('en-IN')}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono">
                                ₹{st.paidAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-center font-bold">
                                {st.isPaid ? 'दिला ✓' : 'बाकी'}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-blue-100 font-black text-blue-950">
                            <td className="border border-slate-500 px-1.5 py-[2px]">एकूण / बाकी</td>
                            <td className="border border-slate-500 px-1.5 py-[2px] text-right font-mono">
                              ₹{plannerTotals.staffTotalMonthly.toLocaleString('en-IN')}
                            </td>
                            <td colSpan={2} className="border border-slate-500 px-1.5 py-[2px] text-right font-mono text-rose-800">
                              बाकी: ₹{plannerTotals.staffPendingAmount.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {/* 4.3 Loan EMIs */}
                      <table className="w-full text-[9px] border-collapse border border-slate-500">
                        <thead>
                          <tr className="bg-rose-700 text-white font-black">
                            <th colSpan={4} className="border border-slate-500 px-1.5 py-[2px] text-left">
                              ४.३ कर्जाचे हफ्ते नियोजन (Loan EMI)
                            </th>
                          </tr>
                          <tr className="bg-rose-50 font-bold text-slate-800">
                            <th className="border border-slate-400 px-1.5 py-[2px] text-left">कर्ज / संस्था</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-center">तारीख</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-right">हप्ता (₹)</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-center">स्थिती</th>
                          </tr>
                        </thead>
                        <tbody>
                          {plannerStore.loanEmis.map(l => (
                            <tr key={l.id}>
                              <td className="border border-slate-400 px-1.5 py-[2px] font-semibold">
                                {l.loanName} <span className="text-[8px] text-slate-500">({l.bankOrLender})</span>
                              </td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-center font-mono">{l.dueDay}</td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono font-bold">
                                ₹{l.emiAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-center font-bold">
                                {l.isPaidThisMonth ? 'भरला ✓' : 'बाकी'}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-rose-100 font-black text-rose-950">
                            <td colSpan={2} className="border border-slate-500 px-1.5 py-[2px]">एकूण मासिक हफ्ते</td>
                            <td className="border border-slate-500 px-1.5 py-[2px] text-right font-mono">
                              ₹{plannerTotals.loanTotalMonthly.toLocaleString('en-IN')}
                            </td>
                            <td className="border border-slate-500 px-1.5 py-[2px] text-right font-mono text-rose-800">
                              बाकी: ₹{plannerTotals.loanPendingAmount.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {/* 4.4 Pigmy Savings */}
                      <table className="w-full text-[9px] border-collapse border border-slate-500">
                        <thead>
                          <tr className="bg-emerald-700 text-white font-black">
                            <th colSpan={4} className="border border-slate-500 px-1.5 py-[2px] text-left">
                              ४.४ दैनिक व मासिक पिग्मी नियोजन (Pigmy)
                            </th>
                          </tr>
                          <tr className="bg-emerald-50 font-bold text-slate-800">
                            <th className="border border-slate-400 px-1.5 py-[2px] text-left">पिग्मी खाते</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-right">रोज (₹)</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-center">दिवस</th>
                            <th className="border border-slate-400 px-1.5 py-[2px] text-right">जमा (₹)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {plannerStore.pigmyPlans.map(p => (
                            <tr key={p.id}>
                              <td className="border border-slate-400 px-1.5 py-[2px] font-semibold">
                                {p.accountName}{' '}
                                <span className="text-[8px] font-bold">({p.depositedToday ? 'आज ✓' : 'बाकी'})</span>
                              </td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono">
                                ₹{p.dailyAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-center font-mono">
                                {p.completedDays}/{p.targetDays}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-[2px] text-right font-mono font-bold">
                                ₹{(p.dailyAmount * p.completedDays).toLocaleString('en-IN')}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-emerald-100 font-black text-emerald-950">
                            <td className="border border-slate-500 px-1.5 py-[2px]">रोजची / एकूण जमा</td>
                            <td className="border border-slate-500 px-1.5 py-[2px] text-right font-mono">
                              ₹{plannerTotals.pigmyDailyTotal.toLocaleString('en-IN')}
                            </td>
                            <td colSpan={2} className="border border-slate-500 px-1.5 py-[2px] text-right font-mono">
                              जमा: ₹{plannerTotals.pigmyDepositedMonthTotal.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Final Net Surplus Strip */}
                    <div className="border border-slate-800 rounded px-2.5 py-1 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[9.5px] font-mono">
                        निव्वळ स्वतःची रोख (<strong>₹{netOwnCash.toLocaleString('en-IN')}</strong>) − एकूण तरतूद (
                        <strong className="text-rose-800">₹{totalCommitments.toLocaleString('en-IN')}</strong>)
                      </div>
                      <div
                        className={`px-2.5 py-0.5 rounded font-mono font-black text-[10px] border ${
                          surplusAfterCommitments >= 0
                            ? 'bg-emerald-100 text-emerald-950 border-emerald-400'
                            : 'bg-rose-100 text-rose-950 border-rose-400'
                        }`}
                      >
                        नियोजनानंतर निव्वळ शिल्लक: {surplusAfterCommitments < 0 ? '-' : ''}₹
                        {Math.abs(surplusAfterCommitments).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                )}

                {/* Compact Signature Footer */}
                <div className="pt-2 border-t border-slate-300 flex items-end justify-between text-[9px] text-slate-600">
                  <div>
                    स्वामी समर्थ बँकिंग सेवा केंद्र, तुळजापूर • दिनांक: {cashDateKey}
                  </div>
                  <div className="text-center">
                    <div className="h-4" />
                    <div className="border-t border-slate-400 px-3 pt-0.5 font-bold text-slate-800">
                      ऑपरेटर / संचालक स्वाक्षरी
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="h-4" />
                    <div className="border-t border-slate-400 px-3 pt-0.5 font-bold text-slate-800">
                      तपासणी व प्रमाणित स्वाक्षरी
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
