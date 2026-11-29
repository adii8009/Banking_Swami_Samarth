import React, { useRef, useState } from 'react';
import { BankingApplication } from '../types/banking';
import { BANKING_SERVICES, ALL_SERVICES } from '../data/services';
import { maskAccountNumber } from '../utils/bankingUtils';
import { Printer, Download, Eye, EyeOff, X, CheckCircle, FileText, Loader2, Trash2, Receipt, QrCode, Copy, Award } from 'lucide-react';
import jsPDF from 'jspdf';
import { toPng } from 'html-to-image';
import { QRCodeSVG } from 'qrcode.react';
import { tryNativePrintDialog } from '../utils/printHelper';

// National Emblem of India (Ashoka Lion Capital - सत्यमेव जयते)
const AshokaEmblem = () => (
  <div className="flex flex-col items-center">
    <svg viewBox="0 0 100 120" className="w-14 h-16 text-[#8B6508]" fill="currentColor">
      {/* 3 Lions of Sarnath */}
      {/* Center Lion Head & Mane */}
      <path d="M50 10 C43 10, 39 15, 39 21 C36 19, 33 20, 32 23 C31 26, 32 29, 34 31 C31 33, 29 36, 29 40 C29 44, 33 48, 37 49 C35 52, 35 56, 37 59 C39 62, 42 63, 45 64 C45 66, 47 67, 50 67 C53 67, 55 66, 55 64 C58 63, 61 62, 63 59 C65 56, 65 52, 63 49 C67 48, 71 44, 71 40 C71 36, 69 33, 66 31 C68 29, 69 26, 68 23 C67 20, 64 19, 61 21 C61 15, 57 10, 50 10 Z" />
      {/* Left Lion Profile */}
      <path d="M29 26 C24 26, 20 30, 20 36 C18 38, 17 41, 18 44 C19 47, 21 49, 23 50 C22 53, 23 57, 25 60 C28 63, 31 64, 34 64 C33 61, 31 58, 31 55 C29 53, 28 49, 29 45 C30 41, 31 39, 32 37 C31 33, 31 29, 29 26 Z" opacity="0.95" />
      {/* Right Lion Profile */}
      <path d="M71 26 C76 26, 80 30, 80 36 C82 38, 83 41, 82 44 C81 47, 79 49, 77 50 C78 53, 77 57, 75 60 C72 63, 69 64, 66 64 C67 61, 69 58, 69 55 C71 53, 72 49, 71 45 C70 41, 69 39, 68 37 C69 33, 69 29, 71 26 Z" opacity="0.95" />
      {/* Lion legs / paws base */}
      <path d="M38 64 C38 72, 40 78, 43 81 C45 83, 47 84, 50 84 C53 84, 55 83, 57 81 C60 78, 62 72, 62 64 Z" />
      {/* Circular abacus frieze */}
      <rect x="18" y="84" width="64" height="4" rx="1" />
      {/* Ashoka Chakra */}
      <circle cx="50" cy="94" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="50" cy="94" r="1.5" fill="currentColor" />
      <line x1="50" y1="88" x2="50" y2="100" stroke="currentColor" strokeWidth="0.8" />
      <line x1="44" y1="94" x2="56" y2="94" stroke="currentColor" strokeWidth="0.8" />
      <line x1="45.5" y1="89.5" x2="54.5" y2="98.5" stroke="currentColor" strokeWidth="0.8" />
      <line x1="45.5" y1="98.5" x2="54.5" y2="89.5" stroke="currentColor" strokeWidth="0.8" />
      {/* Horse on left & Bull on right */}
      <path d="M26 91 C26 89, 29 88, 31 89 C33 90, 35 93, 36 96 L26 96 Z" />
      <path d="M74 91 C74 89, 71 88, 69 89 C67 90, 65 93, 64 96 L74 96 Z" />
      {/* Abacus bottom bar */}
      <rect x="16" y="99" width="68" height="3" rx="1" />
      {/* Lotus base */}
      <path d="M24 102 C28 108, 38 111, 50 111 C62 111, 72 108, 76 102 Z" opacity="0.85" />
      {/* Satyameva Jayate text inscription */}
      <text x="50" y="119" textAnchor="middle" fontSize="7" fontWeight="bold" fontFamily="serif" fill="currentColor">
        सत्यमेव जयते
      </text>
    </svg>
  </div>
);

interface A4PrintModalProps {
  application: BankingApplication;
  onClose: () => void;
  lang?: 'mr' | 'en';
  initialMode?: 'letter' | 'receipt' | 'drd_certificate';
  onGenerateReceipt?: (appId: string) => void;
  onDeleteReceipt?: (appId: string, receiptNumber: string) => void;
}

export const A4PrintModal: React.FC<A4PrintModalProps> = ({ 
  application, 
  onClose, 
  lang = 'mr',
  initialMode,
  onGenerateReceipt,
  onDeleteReceipt
}) => {
  const isMr = lang === 'mr';
  const printRef = useRef<HTMLDivElement>(null);
  
  // Detect if this is a DRD BPL Certificate application
  const isDrdApp = application.serviceId === 'gp_bpl_certificate' || 
                   application.certificateType?.includes('DRD') ||
                   Boolean(application.bplListNo || application.customFieldsData?.bplListNo);

  const [viewMode, setViewMode] = useState<'letter' | 'receipt' | 'drd_certificate'>(() => {
    if (initialMode) return initialMode;
    if (isDrdApp) return 'drd_certificate';
    return 'letter';
  });

  const [isDownloading, setIsDownloading] = useState(false);
  const [confirmDeleteReceipt, setConfirmDeleteReceipt] = useState(false);

  const service = ALL_SERVICES.find(s => s.id === application.serviceId) || BANKING_SERVICES.find(s => s.id === application.serviceId);

  const [printSuccessNotice, setPrintSuccessNotice] = useState(false);
  const [showQRScanPreview, setShowQRScanPreview] = useState(false);
  const [copiedScanText, setCopiedScanText] = useState(false);

  const isGpApp = application.sector === 'grampanchayat';

  // 1. Applicant Name & 2. Reason (अर्जाचे कारण / शेरा)
  const applicantName = application.applicantName?.trim() || 'अर्जदार';
  const applicationReason = application.reason?.trim() || 
    (service?.formalSubjectMr 
      ? service.formalSubjectMr.replace('करून मिळण्याबाबत.', '').replace('मिळण्याबाबत.', '').replace('विषय:', '').trim()
      : `${application.serviceTitleMr} साठी अधिकृत अर्ज`);
  const receiptDate = application.formattedDateMr?.split(',')[0] || application.applicationDate?.slice(0, 10) || new Date().toISOString().slice(0, 10);

  // DRD Specific BPL Certificate Fields
  const drdApplicantNameMr = application.applicantName?.trim() || 'तुकाराम मथुराम जाधव';
  const drdApplicantNameEn = application.applicantNameEn?.trim() || 
                             application.customFieldsData?.applicantNameEn?.trim() || 
                             'TUKARAM MATHURAM JADHAV';
  const drdVillage = application.villageName?.trim() || 
                     application.customFieldsData?.villageName?.trim() || 
                     application.gramPanchayatName?.replace('ग्रामपंचायत', '').trim() || 
                     'RAIKHEL';
  const drdTaluka = application.talukaName?.trim() || 
                    application.customFieldsData?.talukaName?.trim() || 
                    'TULJAPUR';
  const drdDistrict = application.districtName?.trim() || 
                      application.customFieldsData?.districtName?.trim() || 
                      'OSMANABAD';
  const drdBplYear = application.bplYear?.trim() || 
                     application.customFieldsData?.bplYear?.trim() || 
                     '2007';
  const drdBplListNo = application.bplListNo?.trim() || 
                       application.customFieldsData?.bplListNo?.trim() || 
                       application.customFieldsData?.bplFamilyNo?.trim() || 
                       '12';
  const drdDispatchNo = application.dispatchNo?.trim() || 
                        application.customFieldsData?.bplDispatchNo?.trim() || 
                        `MH-BPL/2026/${application.id.slice(-5) || '00024'}`;
  const drdVerificationToken = application.verificationToken?.trim() || 
                               application.customFieldsData?.verificationToken?.trim() || 
                               '22726610XSm747';
  
  // Format Date in DD/MM/YYYY for the certificate matching PDF sample "08/11/2026"
  const certDateObj = application.applicationDate ? new Date(application.applicationDate) : new Date();
  const certDay = String(certDateObj.getDate()).padStart(2, '0');
  const certMonth = String(certDateObj.getMonth() + 1).padStart(2, '0');
  const certYear = certDateObj.getFullYear();
  const drdFormattedDate = `${certDay}/${certMonth}/${certYear}`;

  // Government Verification URL for QR code matching PDF exactly
  const verificationUrl = `http://serviceonline.gov.in/userCertificate.html?tokenNo=${drdVerificationToken}`;

  // DRD Live Scan Text for preview
  const drdQrText = [
    `महाराष्ट्र शासन / Government of Maharashtra`,
    `ग्रामपंचायत कार्यालय – ${drdVillage} (जि. ${drdDistrict})`,
    `दारिद्र्य रेषेखालील कुटुंबाचा दाखला (DRD Certificate)`,
    `जावक क्र (Dispatch No): ${drdDispatchNo}`,
    `दिनांक (Date): ${drdFormattedDate}`,
    `अर्जदार: ${drdApplicantNameMr} (${drdApplicantNameEn})`,
    `गावाचे नाव: ${drdVillage}, ता. ${drdTaluka}, जि. ${drdDistrict}`,
    `सन ${drdBplYear} यादीतील क्र: ${drdBplListNo}`,
    `पडताळणी टोकन: ${drdVerificationToken}`,
    `सत्यापन लिंक: ${verificationUrl}`
  ].join('\n');

  // General Receipt/Letter QR Code payload
  const generalQrPayload = [
    `अर्जदाराचे नाव: ${applicantName}`,
    `अर्जाचे कारण: ${applicationReason}`,
    `अर्ज क्रमांक: ${application.id}`,
    `तारीख: ${receiptDate}`,
    application.receiptNumber ? `पावती क्रमांक: ${application.receiptNumber}` : '',
    isGpApp 
      ? `ग्रामपंचायत: ${application.gramPanchayatName || 'तुळजापूर'}`
      : `खाते क्रमांक: ${application.accountNumber}`,
    `सेवा प्रकार: ${application.serviceTitleMr}`,
    `अधिकृत सेवा शुल्क: रु. १०/- रोख प्राप्त (PAID)`,
    isGpApp
      ? `कार्यालय: ग्रामपंचायत ${application.gramPanchayatName || 'तुळजापूर'} नागरी सुविधा केंद्र`
      : `शाखा: तुळजापूर (CSP कोड: TLP-SBI-492)`
  ].filter(Boolean).join('\n');

  const activeQrPayload = viewMode === 'drd_certificate' ? drdQrText : generalQrPayload;
  const qrDataPayload = generalQrPayload;

  const handlePrint = async () => {
    tryNativePrintDialog();
    // Automatically generate and download A4 PDF as reliable fallback
    await handleDownloadPDF();
    setPrintSuccessNotice(true);
    setTimeout(() => setPrintSuccessNotice(false), 4000);
  };

  const handleDownloadPDF = async () => {
    if (!printRef.current) return;
    setIsDownloading(true);
    try {
      const element = printRef.current;
      
      const imgData = await toPng(element, {
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        fontEmbedCSS: '',
        skipFonts: true,
        cacheBust: false,
      });

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      const pdfWidth = 210;
      const pdfHeight = 297;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      
      const pdfFilename = viewMode === 'drd_certificate' 
        ? `DRD_Certificate_${drdDispatchNo.replace(/[\/\\]/g, '_')}_${drdApplicantNameEn.replace(/\s+/g, '_')}.pdf`
        : `Arj_${application.id}.pdf`;
      pdf.save(pdfFilename);
    } catch (err) {
      console.error('PDF Download Error:', err);
      window.print();
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-2 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[96vh]">
        
        {/* Top Control Bar - Hidden in Print */}
        <div className="no-print bg-slate-900 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <span className="p-2 bg-blue-600/30 text-blue-400 rounded-lg">
              {viewMode === 'drd_certificate' ? <Award className="w-5 h-5 text-amber-400" /> : <FileText className="w-5 h-5" />}
            </span>
            <div>
              <div className="font-bold text-sm sm:text-base flex items-center gap-2">
                <span>
                  {viewMode === 'drd_certificate'
                    ? (isMr ? 'दारिद्र्य रेषेखालील (DRD) दाखला' : 'Below Poverty Line (DRD) Certificate')
                    : (isMr ? 'A4 अर्ज पत्र व डाऊनलोड' : 'A4 Application & Download')}
                </span>
                <span className="text-xs px-2 py-0.5 bg-blue-500/20 text-blue-300 rounded font-mono border border-blue-400/30">
                  {viewMode === 'drd_certificate' ? drdDispatchNo : application.id}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {viewMode === 'drd_certificate'
                  ? (isMr ? 'महाराष्ट्र शासन व ग्रामपंचायत अधिकृत नमुना • तंतोतंत PDF फॉरमॅट' : 'Govt of Maharashtra Official Template')
                  : (isMr ? '१ पानावर तंतोतंत बसणारा मानक A4 फॉरमॅट' : 'Strict single A4 page fit')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* View Mode Toggle */}
            <div className="bg-slate-800 p-1 rounded-lg border border-slate-700 flex text-xs font-medium">
              {isDrdApp && (
                <button
                  type="button"
                  onClick={() => setViewMode('drd_certificate')}
                  className={`px-3 py-1 rounded transition-colors flex items-center gap-1 ${viewMode === 'drd_certificate' ? 'bg-amber-600 text-white font-bold shadow' : 'text-slate-300 hover:text-white'}`}
                >
                  <Award className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isMr ? 'DRD दाखला (प्रमाणपत्र)' : 'DRD Certificate'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewMode('letter')}
                className={`px-3 py-1 rounded transition-colors ${viewMode === 'letter' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:text-white'}`}
              >
                {isMr ? 'अर्ज पत्र' : 'Application'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('receipt')}
                className={`px-3 py-1 rounded transition-colors ${viewMode === 'receipt' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:text-white'}`}
              >
                {isMr ? 'पोच पावती' : 'Receipt'}
              </button>
            </div>

            {/* Receipt Actions when in Receipt Mode */}
            {viewMode === 'receipt' && (
              <>
                {application.receiptNumber ? (
                  confirmDeleteReceipt ? (
                    <div className="flex items-center gap-1.5 bg-rose-950/90 border border-rose-500 px-2.5 py-1 rounded-lg text-xs">
                      <span className="text-rose-200 font-semibold">{isMr ? 'पावती डिलिट? (-₹१०)' : 'Delete?'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (onDeleteReceipt) {
                            onDeleteReceipt(application.id, application.receiptNumber!);
                          }
                          setConfirmDeleteReceipt(false);
                        }}
                        className="px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded cursor-pointer"
                      >
                        {isMr ? 'होय, डिलिट' : 'Yes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteReceipt(false)}
                        className="px-1.5 py-0.5 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {isMr ? 'रद्द' : 'No'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteReceipt(true)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold rounded-lg shadow-sm transition cursor-pointer"
                      title="पावती डिलिट करा व हिशोबातून रु. १० कमी करा"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isMr ? 'पावती डिलिट (-₹१०)' : 'Delete Receipt (-₹10)'}</span>
                    </button>
                  )
                ) : (
                  onGenerateReceipt && (
                    <button
                      type="button"
                      onClick={() => onGenerateReceipt(application.id)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow-sm transition cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>{isMr ? '✓ पावती तयार करा (+₹१०)' : 'Create Receipt (+₹10)'}</span>
                    </button>
                  )
                )}
              </>
            )}

            {/* DOWNLOAD BUTTON (Direct PDF) */}
            <button
              type="button"
              disabled={isDownloading}
              onClick={handleDownloadPDF}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white text-xs sm:text-sm font-bold rounded-lg shadow-md hover:shadow-lg transition cursor-pointer"
            >
              {isDownloading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isMr ? 'डाउनलोड होत आहे...' : 'Downloading...'}</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>{isMr ? 'DOWNLOAD (PDF)' : 'DOWNLOAD'}</span>
                </>
              )}
            </button>

            {/* QR Scan Text Preview Toggle */}
            <button
              type="button"
              onClick={() => setShowQRScanPreview(!showQRScanPreview)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs sm:text-sm font-semibold rounded-lg border border-slate-700 transition cursor-pointer"
              title="मोबाईलवर स्कॅन केल्यावर दिसणारी माहिती तपासा"
            >
              <QrCode className="w-4 h-4 text-emerald-400" />
              <span>{isMr ? 'QR स्कॅन माहिती' : 'QR Scan Text'}</span>
            </button>

            {/* Print Action */}
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold rounded-lg shadow-md transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{isMr ? 'A4 प्रिंट' : 'Print'}</span>
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* QR Scan Output Preview Drawer */}
        {showQRScanPreview && (
          <div className="no-print bg-slate-800 text-slate-100 border-b border-slate-700 px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs animate-in fade-in">
            <div className="space-y-1.5 flex-1">
              <div className="font-bold text-emerald-400 flex items-center gap-2">
                <QrCode className="w-4 h-4" />
                <span>{isMr ? 'मोबाईल कॅमेऱ्याने QR स्कॅन केल्यावर थेट दिसणारा मजकूर (Live Scan Result):' : 'Decoded text upon mobile QR scan:'}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-200 bg-slate-950 p-2.5 rounded-lg border border-slate-700 whitespace-pre-line leading-relaxed select-all">
                {activeQrPayload}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(activeQrPayload);
                  setCopiedScanText(true);
                  setTimeout(() => setCopiedScanText(false), 2000);
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedScanText ? (isMr ? '✓ कॉपी झाले!' : 'Copied!') : (isMr ? 'मजकूर कॉपी करा' : 'Copy Text')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQRScanPreview(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                title="बंद करा"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Print Success / Download Notification Banner */}
        {printSuccessNotice && (
          <div className="no-print bg-emerald-600 text-white text-xs font-bold px-4 py-2 flex items-center justify-between shadow-sm animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-white" />
              <span>{isMr ? '✓ A4 PDF प्रत डाऊनलोड झाली आहे! तुम्ही ही फाईल थेट प्रिंट करू शकता.' : '✓ A4 PDF downloaded! You can print it directly.'}</span>
            </div>
            <button type="button" onClick={() => setPrintSuccessNotice(false)} className="text-white/80 hover:text-white p-0.5">✕</button>
          </div>
        )}

        {/* Scrollable Printable Document Container */}
        <div className="flex-1 overflow-y-auto bg-slate-200 p-2 sm:p-5 flex justify-center">
          
          {/* Strictly 1-Page A4 Sheet (210mm x 297mm) */}
          <div 
            ref={printRef}
            className="print-container bg-white text-slate-900 w-full max-w-[210mm] min-h-[290mm] max-h-[295mm] shadow-xl p-8 border border-slate-300 text-[12px] leading-snug flex flex-col justify-between"
            style={{ boxSizing: 'border-box' }}
          >
            {viewMode === 'drd_certificate' ? (
              // ==================== MODE 0: दारिद्र्य रेषेखालील कुटुंबाचा दाखला (DRD BPL Certificate) ====================
              // Strictly matches the official Government of Maharashtra Gram Panchayat sample PDF
              <div className="flex flex-col justify-between h-full text-black px-3 sm:px-6 py-2 select-text font-serif">
                <div>
                  {/* Top Framed Title Box */}
                  <div className="text-center border-2 border-black py-2.5 px-4 mb-3 bg-white">
                    <h1 className="text-base sm:text-xl font-bold tracking-wide text-black font-serif">
                      दारिद्र्य रेषेखालील कुटुंबाचा दाखला
                    </h1>
                    <h2 className="text-xs sm:text-sm font-semibold tracking-wider text-black font-serif mt-0.5">
                      Below Poverty Line Certificate
                    </h2>
                  </div>

                  {/* Header: National Ashoka Emblem in center, Office details, QR on top right */}
                  <div className="relative flex items-center justify-between pb-1">
                    {/* Left optical balance spacer */}
                    <div className="w-24 shrink-0 hidden sm:block"></div>

                    {/* Center: Ashoka Emblem & Bilingual Office Details */}
                    <div className="flex flex-col items-center text-center flex-1">
                      <div className="mb-1">
                        <AshokaEmblem />
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-black tracking-wide font-sans">
                        ग्रामपंचायत कार्यालय – <span className="uppercase">{drdVillage}</span>
                      </div>
                      <div className="text-[11px] sm:text-xs font-semibold text-black tracking-wide mt-0.5 font-sans">
                        तालुका – <span className="uppercase">{drdTaluka}</span> जिल्हा – <span className="uppercase">{drdDistrict}.</span>
                      </div>
                      <div className="text-[11px] sm:text-xs font-semibold text-black tracking-wide mt-1 font-sans">
                        Gram Panchyat Office - <span className="uppercase">{drdVillage}</span>
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-medium text-black tracking-wide font-sans">
                        Taluka- <span className="uppercase">{drdTaluka}</span> District - <span className="uppercase">{drdDistrict}</span>
                      </div>
                    </div>

                    {/* Top Right: Scannable 2D Barcode (QR Code) encoding the official URL */}
                    <div className="shrink-0 flex flex-col items-center">
                      <div className="bg-white p-1 border border-black shadow-2xs">
                        <QRCodeSVG
                          value={verificationUrl}
                          size={82}
                          level="M"
                          includeMargin={false}
                        />
                      </div>
                      <span className="text-[8px] font-mono text-black mt-0.5 font-bold">
                        Scan to Verify
                      </span>
                    </div>
                  </div>

                  {/* Solid Black Horizontal Divider */}
                  <hr className="border-t-2 border-black my-2" />

                  {/* Dispatch No. & Date */}
                  <div className="flex justify-between items-center text-xs font-bold text-black mb-3 font-sans">
                    <div>
                      <span>Dispatch No. / जा. क्र.: </span>
                      <span className="font-mono text-black underline underline-offset-2">{drdDispatchNo}</span>
                    </div>
                    <div>
                      <span>Date/दिनांक- </span>
                      <span className="font-mono text-black underline underline-offset-2">{drdFormattedDate}</span>
                    </div>
                  </div>

                  {/* Issuing Authority Block */}
                  <div className="text-xs text-black leading-snug mb-3 font-sans">
                    <p className="font-bold">ग्रामसेवक/ग्रामविकास अधिकारी</p>
                    <p className="italic text-[11px]">Gramsevak / Village Development Officer</p>
                    <p className="font-semibold mt-1">
                      ग्रामपंचायत कार्यालय – <span className="uppercase">{drdVillage}</span> तालुका - <span className="uppercase">{drdTaluka}</span> जिल्हा – <span className="uppercase">{drdDistrict}</span> महाराष्ट्र.
                    </p>
                    <p className="text-[11px]">
                      Gram Panchyat Office - <span className="uppercase">{drdVillage}</span> Taluka - <span className="uppercase">{drdTaluka}</span> District- <span className="uppercase">{drdDistrict}.</span> Maharashtra.
                    </p>
                  </div>

                  {/* Bilingual Certificate Body with Alternating Marathi & English Lines matching PDF */}
                  <div className="text-xs leading-loose text-black space-y-1.5 mt-3 mb-4 font-sans">
                    <div>
                      <span>यांच्याकडून प्रमाणपत्र देण्यात येते कि </span>
                      <span className="font-bold text-sm underline underline-offset-2">{drdApplicantNameMr} .</span>
                    </div>
                    <div className="italic text-[11px]">
                      <span>Is issuing the certificate to </span>
                      <span className="font-bold not-italic text-xs underline underline-offset-2 uppercase">{drdApplicantNameEn} .</span>
                    </div>

                    <div className="pt-1">
                      <span>रा. </span>
                      <span className="font-bold underline underline-offset-2 uppercase">{drdVillage}</span>
                      <span>, तालुका - </span>
                      <span className="font-bold underline underline-offset-2 uppercase">{drdTaluka}</span>
                      <span> जिल्हा - </span>
                      <span className="font-bold underline underline-offset-2 uppercase">{drdDistrict}.</span>
                    </div>
                    <div className="italic text-[11px]">
                      <span>is a resident of a village - </span>
                      <span className="font-bold not-italic underline underline-offset-2 uppercase">{drdVillage}</span>
                      <span> Taluka - </span>
                      <span className="font-bold not-italic underline underline-offset-2 uppercase">{drdTaluka}</span>
                      <span> District- </span>
                      <span className="font-bold not-italic underline underline-offset-2 uppercase">{drdDistrict}.</span>
                    </div>

                    <div className="pt-1">
                      <span>सन </span>
                      <span className="font-bold underline underline-offset-2">{drdBplYear}</span>
                      <span> या वर्षातील दारिद्र्य रेषेखालील यादीतील क्रमांक – </span>
                      <span className="font-bold text-sm underline underline-offset-2">{drdBplListNo}</span>
                      <span> आहे.</span>
                    </div>
                    <div className="italic text-[11px]">
                      <span>in the year </span>
                      <span className="font-bold not-italic underline underline-offset-2">{drdBplYear}</span>
                      <span>, his Below Poverty Line List No. is – </span>
                      <span className="font-bold not-italic text-xs underline underline-offset-2">{drdBplListNo}</span>
                      <span> .</span>
                    </div>

                    <div className="pt-2 leading-relaxed">
                      <p className="font-medium">
                        सदरचे प्रमाणपत्र अर्जदाराच्या मागणीनुसार व प्रतिज्ञापत्र घेऊन तसेच स्थानिक चौकशीनुसार देण्यात येत आहे.
                      </p>
                      <p className="italic text-[11px] mt-0.5">
                        The certificate is issued on request of applicant and affidavit given by him & local level enquiry.
                      </p>
                    </div>
                  </div>

                  {/* Place & Stamp / Signature Block */}
                  <div className="flex justify-between items-end pt-3 pb-2 font-sans">
                    <div className="text-xs font-semibold text-black space-y-1">
                      <div>
                        Place / ठिकाण : <span className="font-bold uppercase">{drdVillage} ({drdVillage})</span>
                      </div>
                    </div>

                    <div className="text-center min-w-[240px]">
                      <div className="h-16 flex items-center justify-center">
                        <div className="border border-dashed border-slate-400 rounded-full w-20 h-20 flex flex-col items-center justify-center text-[9px] text-slate-500 italic rotate-[-5deg] bg-slate-50/50">
                          <span>ग्रामपंचायत</span>
                          <span className="font-bold text-[10px] uppercase">{drdVillage}</span>
                          <span>गोल शिक्का</span>
                        </div>
                      </div>
                      <div className="text-xs font-bold text-black mt-2">
                        (सही व शिक्का)
                      </div>
                      <div className="text-[11px] text-black italic">
                        (Signature with Stamp)
                      </div>
                      <div className="text-xs font-bold text-black mt-0.5">
                        ग्रामसेवक/ग्रामविकास अधिकारी
                      </div>
                      <div className="text-[11px] text-black">
                        Gramsevak / Village development Officer
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Verification Footer Rule & Verification URL */}
                <div className="mt-auto pt-2 font-sans">
                  <hr className="border-t border-black mb-1.5" />
                  <div className="text-[10px] text-black font-mono leading-tight flex flex-wrap items-center justify-between gap-1">
                    <div>
                      <span>Your Reference Number is: </span>
                      <span className="font-bold">{drdDispatchNo}</span>
                      <span> . To verify: </span>
                      <span className="underline break-all">{verificationUrl}</span>
                    </div>
                    <div className="text-[9px] text-slate-600 font-sans">
                      महाराष्ट्र शासन ई-सेवा प्रणाली • अधिकृत डिजिटल प्रत
                    </div>
                  </div>
                </div>
              </div>
            ) : viewMode === 'letter' ? (
              // ==================== MODE 1: अर्ज पत्र (Application Letter) ====================
              <div className="flex flex-col justify-between h-full">
                <div>
                  {/* Clean Official Application Header - No SBI Logo / No SBI Branding Header */}
                  <div className="border-b-2 border-slate-800 pb-2 mb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-wide uppercase">
                          {isGpApp ? 'ग्रामपंचायत नागरी सेवा अर्ज (GRAM PANCHAYAT APPLICATION)' : 'बँकिंग सेवा अर्ज (BANKING SERVICE APPLICATION)'}
                        </h1>
                        <p className="text-[11px] font-semibold text-slate-600">
                          अर्जाचा प्रकार: <span className="text-slate-900 font-bold">{application.serviceTitleMr}</span>
                        </p>
                      </div>

                      <div className="text-right text-xs">
                        <div className="font-mono font-bold text-slate-900 text-sm">
                          अर्ज क्र: {application.id}
                        </div>
                        <div className="text-slate-600 text-[11px]">
                          दिनांक: {application.formattedDateMr.split(',')[0]}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* To: Branch Manager or Gram Panchayat */}
                  {isGpApp ? (
                    <div className="text-xs mb-2.5 space-y-0.5 text-slate-900">
                      <p className="font-bold">प्रति,</p>
                      <p className="font-semibold">मा. सरपंच / ग्रामसेवक / ग्रामविकास अधिकारी महोदय,</p>
                      <p>ग्रामपंचायत कार्यालय: {application.gramPanchayatName || 'तुळजापूर'}, जि. धाराशिव (महाराष्ट्र).</p>
                    </div>
                  ) : (
                    <div className="text-xs mb-2.5 space-y-0.5 text-slate-900">
                      <p className="font-bold">प्रति,</p>
                      <p className="font-semibold">मा. शाखा व्यवस्थापक महोदय,</p>
                      <p>बँक शाखा: तुळजापूर, जि. धाराशिव (महाराष्ट्र).</p>
                    </div>
                  )}

                  {/* Subject Line */}
                  <div className="bg-slate-100 p-2 rounded border-l-4 border-slate-800 mb-2.5">
                    <p className="text-xs font-bold text-slate-900">
                      विषय: {service?.formalSubjectMr || `${application.serviceTitleMr} करून मिळण्याबाबत.`}
                    </p>
                  </div>

                  {/* Body Text */}
                  <div className="text-xs space-y-1.5 text-slate-900 text-justify mb-3">
                    <p className="font-bold">महोदय,</p>
                    <p className="indent-6 leading-relaxed">
                      {isGpApp 
                        ? `सस्नेह नमस्कार. मी खालील सही करणारा/करणारी अर्जदार, ग्रामपंचायत ${application.gramPanchayatName || 'तुळजापूर'} हद्दीतील नागरिक असून, माझा व मिळकतीचा तपशील खालीलप्रमाणे आहे.`
                        : 'सस्नेह नमस्कार. मी खालील सही करणारा/करणारी खातेदार, आपल्या तुळजापूर शाखेतील बचत/चालू खातेधारक असून, माझ्या बँक खात्याचा तपशील खालीलप्रमाणे आहे.'}
                    </p>
                    <p className="indent-6 leading-relaxed">
                      {service?.formalLetterBodyMr || `सदर ${application.serviceTitleMr} हा दाखला / सेवा मला त्वरित मंजूर करून देण्यात यावी ही नम्र विनंती. अर्जासोबत आवश्यक ती सर्व कागदपत्रे जोडलेली आहेत.`}
                    </p>
                    {application.reason && (
                      <p className="text-slate-800 bg-amber-50/70 p-1.5 rounded border border-amber-200 text-[11px]">
                        <span className="font-semibold text-amber-950">अर्जाचे कारण / शेरा: </span>
                        {application.reason}
                      </p>
                    )}
                  </div>

                  {/* Applicant Info Table */}
                  <div className="mb-3">
                    <div className="text-xs font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-3 bg-slate-800 inline-block rounded-xs"></span>
                      {isGpApp ? 'नागरिक व ग्रामपंचायत तपशील (Citizen & Gram Panchayat Details):' : 'खातेदार व बँक तपशील (Account Holder Information):'}
                    </div>

                    <table className="w-full text-xs border border-slate-300 border-collapse">
                      <tbody>
                        <tr className="border-b border-slate-300">
                          <td className="bg-slate-50 font-bold p-1.5 w-1/4 border-r border-slate-300">{isGpApp ? 'अर्जदाराचे पूर्ण नाव' : 'खातेदाराचे पूर्ण नाव'}</td>
                          <td className="p-1.5 font-semibold text-slate-900 w-1/4 border-r border-slate-300">{application.applicantName}</td>
                          <td className="bg-slate-50 font-bold p-1.5 w-1/4 border-r border-slate-300">वडिलांचे / पतीचे नाव</td>
                          <td className="p-1.5 text-slate-800 w-1/4">{application.guardianName}</td>
                        </tr>
                        {isGpApp ? (
                          <>
                            <tr className="border-b border-slate-300">
                              <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">ग्रामपंचायत कार्यालय</td>
                              <td className="p-1.5 font-bold text-emerald-900 border-r border-slate-300">
                                {application.gramPanchayatName || 'तुळजापूर'}
                              </td>
                              <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">वॉर्ड / प्रभाग क्र.</td>
                              <td className="p-1.5 font-semibold text-slate-900">{application.wardNumber || 'लागू नाही'}</td>
                            </tr>
                            <tr className="border-b border-slate-300">
                              <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">मिळकत / घर क्र.</td>
                              <td className="p-1.5 font-mono text-slate-800 border-r border-slate-300">{application.propertyNumber || application.accountNumber || '-'}</td>
                              <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">मोबाईल क्रमांक</td>
                              <td className="p-1.5 font-mono font-semibold text-slate-900">{application.mobileNumber}</td>
                            </tr>
                          </>
                        ) : (
                          <>
                            <tr className="border-b border-slate-300">
                              <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">बँक खाते क्रमांक</td>
                              <td className="p-1.5 font-mono font-bold text-blue-900 border-r border-slate-300">
                                {application.accountNumber}
                              </td>
                              <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">मोबाईल क्रमांक</td>
                              <td className="p-1.5 font-mono font-semibold text-slate-900">{application.mobileNumber}</td>
                            </tr>
                            <tr className="border-b border-slate-300">
                              <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">बँकेचे नाव व शाखा</td>
                              <td className="p-1.5 border-r border-slate-300">{application.bankName}, शाखा: {application.branchName}</td>
                              <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">IFSC कोड / CIF</td>
                              <td className="p-1.5 font-mono text-slate-800">{application.ifscCode} {application.cifNumber ? `| CIF: ${application.cifNumber}` : ''}</td>
                            </tr>
                          </>
                        )}
                        <tr>
                          <td className="bg-slate-50 font-bold p-1.5 border-r border-slate-300">संपूर्ण पत्ता</td>
                          <td colSpan={3} className="p-1.5 text-slate-800">{application.address}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Service Specific Custom Fields */}
                  {Object.keys(application.customFieldsData).length > 0 && (
                    <div className="mb-3">
                      <div className="text-xs font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                        <span className="w-1.5 h-3 bg-slate-800 inline-block rounded-xs"></span>
                        सेवेसंबंधी अतिरिक्त तपशील (Service Specific Details):
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded p-2 text-xs grid grid-cols-2 gap-2">
                        {Object.entries(application.customFieldsData).map(([key, val]) => {
                          const fieldDef = service?.specialFields.find(f => f.id === key);
                          const label = fieldDef?.labelMr || key;
                          return (
                            <div key={key} className="flex flex-col">
                              <span className="text-[10px] font-medium text-slate-500">{label}:</span>
                              <span className="font-semibold text-slate-900 text-xs">{val || '-'}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Submitted Documents Checklist */}
                  <div className="mb-3">
                    <div className="text-xs font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-3 bg-slate-800 inline-block rounded-xs"></span>
                      सोबत जोडलेली आवश्यक कागदपत्रे (Enclosures Checklist):
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-xs">
                      {(service?.requiredDocsMr || application.documentsSubmitted).map((doc, idx) => {
                        const isSubmitted = application.documentsSubmitted.includes(doc) || true;
                        return (
                          <div key={idx} className="flex items-center gap-1.5 text-slate-800 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                            <span className={`w-3 h-3 rounded-xs border flex items-center justify-center text-[9px] ${isSubmitted ? 'bg-slate-800 border-slate-800 text-white' : 'border-slate-400'}`}>
                              {isSubmitted ? '✓' : ''}
                            </span>
                            <span>{doc}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Declaration */}
                  <div className="text-[10px] text-slate-600 border-t border-slate-200 pt-1.5 mb-3 leading-tight">
                    <span className="font-bold">खातेदाराची हमी (Declaration): </span>
                    मी याद्वारे जाहीर करतो/करते की वरील सर्व दिलेली माहिती खरी व बिनचूक आहे. या खात्याशी संबंधित सर्व बँकिंग नियम मला मान्य असून त्यास मी बांधील राहीन.
                  </div>
                </div>

                {/* Footer Section - ONLY Applicant Signature (NO Branch Manager, NO Swami Samarth) */}
                <div className="pt-3 border-t-2 border-slate-800 flex justify-between items-end text-xs">
                  <div className="flex items-center gap-3 text-slate-700">
                    <div className="bg-white p-1 rounded border border-slate-300 shadow-2xs shrink-0 flex items-center justify-center">
                      <QRCodeSVG value={qrDataPayload} size={50} level="M" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="font-semibold">दिनांक: <span className="font-normal">{receiptDate}</span></p>
                      <p className="font-semibold">ठिकाण: <span className="font-normal">तुळजापूर</span></p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">अर्ज क्र: {application.id}</p>
                    </div>
                  </div>

                  <div className="text-center min-w-[220px]">
                    <div className="h-14 border border-dashed border-slate-400 rounded flex items-center justify-center text-slate-400 text-[11px] italic mb-1 bg-slate-50">
                      {application.signatureConfirmed ? (
                        <span className="text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5" /> स्वाक्षरी / संमती दिलेली
                        </span>
                      ) : (
                        'येथे सही / अंगठा करावा'
                      )}
                    </div>
                    <p className="font-bold text-slate-900">अर्जदाराची स्वाक्षरी / अंगठा</p>
                    <p className="text-[10px] text-slate-600">({application.applicantName})</p>
                  </div>
                </div>

              </div>
            ) : (
              // ==================== MODE 2: ग्राहक पोच पावती (Customer Receipt) ====================
              <div className="flex flex-col justify-between h-full">
                <div>
                  {/* Clean Receipt Header - No SBI Logo / No Swami Samarth Header */}
                  <div className="border-b-2 border-slate-800 pb-2 mb-4 flex justify-between items-start">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900">
                        बँकिंग सेवा - ग्राहक पोच पावती
                      </h2>
                      <p className="text-xs text-slate-600">
                        शाखा: तुळजापूर • अधिकृत ग्राहक प्रत
                      </p>
                      {application.receiptNumber ? (
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span className="text-[11px] font-mono font-extrabold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded">
                            पावती क्रमांक: {application.receiptNumber}
                          </span>
                          <span className="text-[10px] text-emerald-700 font-semibold">✓ हिशोबात जमा</span>
                        </div>
                      ) : (
                        <div className="mt-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded inline-block">
                          ⚠️ पावती तयार नाही (किंवा डिलिट केलेली आहे)
                        </div>
                      )}
                    </div>

                    <div className="text-right">
                      <div className="bg-slate-900 text-white font-mono px-3 py-1 rounded text-xs font-bold inline-block">
                        {application.id}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">स्वयंचलित अर्ज क्र.</p>
                      {application.receiptGeneratedAt && (
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                          वेळ: {new Date(application.receiptGeneratedAt).toLocaleTimeString('mr-IN', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs mb-3">
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500">अर्जाचा प्रकार:</div>
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">{application.serviceTitleMr}</div>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500">अर्जदाराचे नाव:</div>
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">{applicantName}</div>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500">खाते क्रमांक:</div>
                      <div className="font-mono font-bold text-slate-900 text-xs sm:text-sm">
                        {application.accountNumber}
                      </div>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500">मोबाईल क्रमांक:</div>
                      <div className="font-mono font-bold text-slate-900">{application.mobileNumber}</div>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500">अर्जाची तारीख:</div>
                      <div className="font-semibold text-slate-800">{application.formattedDateMr}</div>
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-200">
                      <div className="text-[10px] text-slate-500">सध्याची स्थिती:</div>
                      <div className="font-bold text-emerald-700">
                        {application.status === 'pending' ? 'प्रलंबित (स्वीकारला)' :
                         application.status === 'under_review' ? 'तपासणी सुरू' :
                         application.status === 'approved' ? 'मंजूर' : 'पूर्ण झाले'}
                      </div>
                    </div>

                    {/* Application Reason explicitly in Receipt */}
                    <div className="bg-amber-50/70 p-2 rounded border border-amber-200/80 col-span-2">
                      <div className="text-[10px] text-amber-900 font-bold">अर्जाचे कारण / शेरा (Reason):</div>
                      <div className="font-semibold text-slate-900 text-xs">{applicationReason}</div>
                    </div>

                    {/* Rs 10 Official Service Fee Block */}
                    {application.receiptNumber ? (
                      <div className="bg-emerald-50/90 p-2.5 rounded border border-emerald-300 col-span-2 flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-emerald-800 font-semibold">अधिकृत अर्ज सेवा शुल्क (Service Fee):</div>
                          <div className="font-extrabold text-emerald-950 text-xs">रु. १०/- (अक्षरी रु. दहा फक्त)</div>
                          <div className="text-[10px] text-emerald-700 font-mono mt-0.5">
                            पावती क्र: {application.receiptNumber} • संचालक हिशोब वहीत जमा
                          </div>
                        </div>
                        <div className="bg-emerald-700 text-white font-bold text-[10px] px-2.5 py-1 rounded shadow-xs">
                          ✓ रोख प्राप्त (PAID)
                        </div>
                      </div>
                    ) : (
                      <div className="bg-amber-50 p-2.5 rounded border border-amber-300 col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-[10px] text-amber-800 font-bold">⚠️ पावती अद्याप तयार केलेली नाही (किंवा डिलिट केली आहे)</div>
                          <div className="text-xs text-amber-900 font-medium">पावती तयार केल्यावरच रु. १०/- संचालक हिशोबात जमा होतील.</div>
                        </div>
                        {onGenerateReceipt && (
                          <button
                            type="button"
                            onClick={() => onGenerateReceipt(application.id)}
                            className="no-print px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-lg shadow-xs transition cursor-pointer"
                          >
                            ✓ पावती तयार करा (+₹१०)
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Unique QR Code for Quick Mobile Scanning (Encoding Applicant Name, Reason, Application ID, and Date) */}
                  <div className="bg-gradient-to-r from-slate-50 via-blue-50/30 to-slate-50 border border-slate-300 rounded-lg p-3 mb-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="bg-white p-2 rounded-lg border border-slate-300 shadow-xs shrink-0 flex items-center justify-center">
                        <QRCodeSVG
                          value={qrDataPayload}
                          size={90}
                          level="M"
                          includeMargin={false}
                        />
                      </div>
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                          <QrCode className="w-4 h-4 text-blue-700" />
                          <span>{isMr ? 'मोबाईल स्कॅनिंग पावती QR कोड' : 'Receipt Mobile Scan QR Code'}</span>
                          <span className="text-[10px] font-mono text-emerald-800 bg-emerald-100 border border-emerald-300 px-1.5 py-0.2 rounded font-bold">
                            VERIFIED
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {isMr 
                            ? 'मोबाईल कॅमेऱ्याने स्कॅन करा: अर्जदाराचे नाव, अर्जाचे कारण, अर्ज क्र. व तारीख त्वरित दिसेल.'
                            : 'Scan via mobile camera: instantly view Applicant Name, Reason, Application ID & Date.'}
                        </p>
                        
                        {/* Highlights of decoded information in QR */}
                        <div className="space-y-1 pt-0.5">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-800 bg-white/95 px-2 py-0.5 rounded border border-slate-200">
                            <span className="text-slate-500 text-[10px] shrink-0">अर्जदाराचे नाव:</span>
                            <b className="text-slate-900 font-bold">{applicantName}</b>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-800 bg-amber-50/80 px-2 py-0.5 rounded border border-amber-200/80">
                            <span className="text-amber-900 font-semibold text-[10px] shrink-0">अर्जाचे कारण:</span>
                            <b className="text-amber-950 font-medium truncate max-w-[280px]">{applicationReason}</b>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono pt-0.5">
                            <span>अर्ज क्र: <b className="text-blue-900 font-bold">{application.id}</b></span>
                            <span>•</span>
                            <span>दिनांक: <b>{receiptDate}</b></span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 hidden sm:block pl-3 border-l border-slate-200">
                      <div className="text-[10px] text-slate-500 font-medium">{isMr ? 'त्वरित पडताळणी' : 'Quick Verify'}</div>
                      <div className="text-[11px] font-mono font-bold text-slate-800 mt-0.5">{application.id}</div>
                      <div className="text-[9px] text-emerald-600 font-semibold mt-1">✓ नाव व कारण समाविष्ट</div>
                    </div>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 p-2.5 rounded text-[11px] text-slate-700 mb-4">
                    <div className="font-bold mb-0.5 text-slate-900">महत्त्वाची सूचना:</div>
                    <p>सदर पोच पावती अर्ज स्थिती तपासण्यासाठी जपून ठेवावी. अर्ज स्थिती जाणून घेण्यासाठी अर्ज क्रमांकासह संपर्क साधावा.</p>
                  </div>
                </div>

                {/* Footer Section - ONLY Applicant Acknowledgement (NO Branch Officer, NO Swami Samarth) */}
                <div className="pt-3 border-t-2 border-slate-800 flex justify-between items-end text-xs">
                  <div className="space-y-0.5 text-slate-700">
                    <p className="font-semibold">नोंदणी तारीख: <span className="font-normal">{application.formattedDateMr.split(',')[0]}</span></p>
                    <p className="font-semibold">ठिकाण: <span className="font-normal">तुळजापूर</span></p>
                  </div>

                  <div className="text-center min-w-[200px]">
                    <div className="h-12 border border-dashed border-slate-400 rounded flex items-center justify-center text-slate-400 text-[11px] italic mb-1 bg-slate-50">
                      {application.signatureConfirmed ? (
                        <span className="text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5" /> स्वाक्षरी / संमती दिलेली
                        </span>
                      ) : (
                        'येथे सही / अंगठा करावा'
                      )}
                    </div>
                    <p className="font-bold text-slate-900">अर्जदाराची स्वाक्षरी</p>
                    <p className="text-[10px] text-slate-600">({application.applicantName})</p>
                  </div>
                </div>

              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
};

