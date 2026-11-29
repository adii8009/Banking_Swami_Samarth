import React, { useState, useEffect } from 'react';
import { BankingApplication, ApplicationStatus } from '../types/banking';
import { BANKING_SERVICES, ALL_SERVICES } from '../data/services';
import {
  getStatusBadgeInfo,
  maskAccountNumber,
  generateApplicationWhatsAppTemplate,
  buildWhatsAppShareUrl
} from '../utils/bankingUtils';
import { 
  X, Printer, Download, CheckCircle, Clock, Eye, EyeOff, AlertTriangle, 
  Trash2, FileText, ArrowRight, ShieldCheck, UserCheck, CheckCircle2, Receipt, DollarSign,
  Landmark, Building2, MessageCircle, Copy, ExternalLink, RotateCcw
} from 'lucide-react';

interface ApplicationDetailsModalProps {
  application: BankingApplication;
  onClose: () => void;
  onUpdateStatus: (id: string, newStatus: ApplicationStatus, note: string) => void;
  onOpenPrint: (app: BankingApplication) => void;
  onDelete: (id: string) => void;
  lang?: 'mr' | 'en';
  onGenerateReceipt?: (appId: string) => void;
  onDeleteReceipt?: (appId: string, receiptNumber: string) => void;
}

export const ApplicationDetailsModal: React.FC<ApplicationDetailsModalProps> = ({
  application,
  onClose,
  onUpdateStatus,
  onOpenPrint,
  onDelete,
  lang = 'mr',
  onGenerateReceipt,
  onDeleteReceipt
}) => {
  const isMr = lang === 'mr';
  const isGp = application.sector === 'grampanchayat';
  const service = ALL_SERVICES.find(s => s.id === application.serviceId);

  const [showFullAccount, setShowFullAccount] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<ApplicationStatus>(application.status);
  const [statusNote, setStatusNote] = useState('');
  const [showStatusUpdateBox, setShowStatusUpdateBox] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDeleteReceipt, setConfirmDeleteReceipt] = useState(false);

  // WhatsApp Share Composer state
  const [showWhatsAppBox, setShowWhatsAppBox] = useState(false);
  const [waMode, setWaMode] = useState<'status' | 'receipt'>('status');
  const [waPhone, setWaPhone] = useState(application.mobileNumber || '');
  const [waMessage, setWaMessage] = useState(() =>
    generateApplicationWhatsAppTemplate(application, 'status', isMr)
  );
  const [waCopied, setWaCopied] = useState(false);

  useEffect(() => {
    setWaPhone(application.mobileNumber || '');
    setWaMessage(generateApplicationWhatsAppTemplate(application, waMode, isMr));
  }, [application, waMode, isMr]);

  const openWhatsAppBox = (mode: 'status' | 'receipt') => {
    setWaMode(mode);
    setWaMessage(generateApplicationWhatsAppTemplate(application, mode, isMr));
    setShowWhatsAppBox(true);
    setWaCopied(false);
  };

  const handleCopyWhatsAppText = async () => {
    try {
      await navigator.clipboard.writeText(waMessage);
      setWaCopied(true);
      setTimeout(() => setWaCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const badge = getStatusBadgeInfo(application.status, isMr);

  const handleStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStatus(
      application.id,
      selectedStatus,
      statusNote.trim() || `स्थिती बदल: ${selectedStatus}`
    );
    setShowStatusUpdateBox(false);
    setStatusNote('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200">
        
        {/* Header */}
        <div className={`text-white px-6 py-4 flex items-center justify-between ${
          isGp ? 'bg-gradient-to-r from-[#064e3b] to-[#047857]' : 'bg-[#002a54]'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              {isGp ? <Landmark className="w-5 h-5 text-emerald-300" /> : <FileText className="w-5 h-5 text-sky-300" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold">{application.serviceTitleMr}</h2>
                <span className={`text-xs px-2 py-0.5 rounded-full font-bold border ${badge.bg}`}>
                  {badge.label}
                </span>
                {isGp && (
                  <span className="text-[10px] bg-emerald-500/30 text-emerald-100 border border-emerald-400/30 px-2 py-0.5 rounded-full font-bold">
                    🏛️ ग्रामपंचायत
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-200">
                {isGp ? 'दाखला / अर्ज क्रमांक: ' : 'अर्ज क्रमांक: '}
                <span className="font-mono font-bold text-white">{application.id}</span> • {application.formattedDateMr}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-slate-50 text-sm">
          
          {/* Quick Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-2">
              {(application.serviceId === 'gp_bpl_certificate' || application.certificateType?.includes('DRD')) && (
                <button
                  type="button"
                  onClick={() => onOpenPrint(application)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold rounded-lg shadow-xs transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isMr ? '📜 DRD दाखला (प्रमाणपत्र)' : 'DRD Certificate'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenPrint(application)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg shadow-xs transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isMr ? 'A4 अर्ज / डाउनलोड' : 'A4 Download & Print'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowStatusUpdateBox(!showStatusUpdateBox)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{isMr ? 'स्थिती बदला (Status)' : 'Update Status'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (showWhatsAppBox) {
                    setShowWhatsAppBox(false);
                  } else {
                    openWhatsAppBox(waMode);
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#128C7E] hover:bg-[#0e7468] text-white text-xs font-bold rounded-lg shadow-xs transition cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{isMr ? 'WhatsApp वर पाठवा' : 'Share via WhatsApp'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
                  title="अर्ज हटवा"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              ) : (
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-rose-600 font-medium">खात्री आहे?</span>
                  <button
                    type="button"
                    onClick={() => onDelete(application.id)}
                    className="px-2 py-1 bg-rose-600 text-white rounded font-bold hover:bg-rose-700"
                  >
                    होय
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 bg-slate-200 text-slate-700 rounded"
                  >
                    रद्द
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ==================== WHATSAPP SHARE COMPOSER PANEL ==================== */}
          {showWhatsAppBox && (
            <div className="bg-emerald-50/80 border-2 border-[#25D366]/60 rounded-xl p-4 space-y-3 shadow-xs animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-[#25D366] text-white rounded-lg">
                    <MessageCircle className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-emerald-950">
                      {isMr ? 'ग्राहकाला WhatsApp संदेश पाठवा' : 'Share Details via WhatsApp'}
                    </h3>
                    <p className="text-[11px] text-emerald-800">
                      {isMr
                        ? 'अर्ज स्थिती किंवा पावतीचा तयार मजकूर तपासा व थेट WhatsApp वर पाठवा'
                        : 'Review or edit the generated status/receipt message and send directly via WhatsApp'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-emerald-200">
                    <button
                      type="button"
                      onClick={() => openWhatsAppBox('status')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                        waMode === 'status'
                          ? 'bg-emerald-700 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {isMr ? 'अर्ज स्थिती' : 'Status Update'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openWhatsAppBox('receipt')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                        waMode === 'receipt'
                          ? 'bg-emerald-700 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {isMr ? 'पावती तपशील' : 'Receipt Details'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowWhatsAppBox(false)}
                    className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                    aria-label="Close WhatsApp share panel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-xs font-bold text-emerald-950">
                  {isMr ? 'ग्राहकाचा WhatsApp मोबाईल नंबर:' : 'Customer WhatsApp Mobile:'}
                </label>
                <div className="sm:col-span-2 flex items-center gap-2">
                  <input
                    type="tel"
                    value={waPhone}
                    onChange={(e) => setWaPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="flex-1 px-3 py-1.5 bg-white border border-emerald-300 rounded-lg font-mono font-bold text-xs text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                  <button
                    type="button"
                    onClick={() => setWaMessage(generateApplicationWhatsAppTemplate(application, waMode, isMr))}
                    className="px-2.5 py-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    title={isMr ? 'मूळ टेम्प्लेट पुन्हा लोड करा' : 'Reset template text'}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isMr ? 'रिसेट' : 'Reset'}</span>
                  </button>
                </div>
              </div>

              <div>
                <textarea
                  rows={8}
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  className="w-full p-3 bg-white border border-emerald-300 rounded-xl text-xs font-sans text-slate-900 leading-relaxed focus:outline-none focus:border-emerald-700"
                  aria-label="WhatsApp message template"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleCopyWhatsAppText}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  {waCopied ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">{isMr ? 'संदेश कॉपी झाला ✓' : 'Copied ✓'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isMr ? 'मजकूर कॉपी करा' : 'Copy Text'}</span>
                    </>
                  )}
                </button>

                <a
                  href={buildWhatsAppShareUrl(waPhone, waMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-[#128C7E] hover:bg-[#0e7468] text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{isMr ? 'WhatsApp उघडून पाठवा' : 'Open WhatsApp & Send'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* ==================== RECEIPT & FEE MANAGEMENT SECTION ==================== */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#002a54]" />
                <h3 className="text-xs font-bold text-slate-900">
                  {isMr ? 'ग्राहक पावती व सेवा शुल्क (₹१०) नियोजन' : 'Receipt & Fee (₹10) Management'}
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-500">
                {application.receiptNumber ? (
                  <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold border border-emerald-200">
                    {isMr ? 'पावती जारी ✓' : 'Issued ✓'}
                  </span>
                ) : (
                  <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-bold border border-amber-200">
                    {isMr ? 'पावती प्रलंबित' : 'Pending'}
                  </span>
                )}
              </span>
            </div>

            {application.receiptNumber ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/70 border border-emerald-200 p-3 rounded-xl">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-300">
                      {application.receiptNumber}
                    </span>
                    <span className="text-xs font-bold text-emerald-800">
                      रु. १०/- रोख प्राप्त
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-700 mt-1">
                    {isMr 
                      ? '✓ पावती शुल्क रु. १०/- संचालक हिशोब वहीत जमा झाले आहे.' 
                      : 'Fee Rs. 10 recorded in cashbook.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openWhatsAppBox('receipt')}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#128C7E] hover:bg-[#0e7468] text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
                    title={isMr ? 'पावतीचा तपशील WhatsApp वर पाठवा' : 'Share Receipt via WhatsApp'}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{isMr ? 'WhatsApp पावती' : 'WhatsApp Receipt'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenPrint(application)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{isMr ? 'पावती प्रिंट / पहा' : 'View Receipt'}</span>
                  </button>

                  {confirmDeleteReceipt ? (
                    <div className="flex items-center gap-1 bg-rose-950 border border-rose-600 px-2 py-1 rounded-lg text-xs">
                      <span className="text-rose-200 text-[11px]">{isMr ? 'खात्री? (-₹१०)' : 'Sure?'}</span>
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
                        {isMr ? 'डिलिट' : 'Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteReceipt(false)}
                        className="px-1 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {isMr ? 'रद्द' : 'No'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteReceipt(true)}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 border border-rose-300 rounded-lg text-xs font-semibold transition cursor-pointer"
                      title="पावती डिलिट करा व हिशोबातून रु. १० कमी करा"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isMr ? 'पावती डिलिट (-₹१०)' : 'Delete Receipt'}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/70 border border-amber-200 p-3 rounded-xl">
                <div>
                  <div className="text-xs font-bold text-amber-900">
                    {isMr ? 'या अर्जाची पावती अद्याप तयार केलेली नाही' : 'Receipt Not Generated Yet'}
                  </div>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    {isMr 
                      ? 'पावती तयार केल्यावर पावती क्रमांक जारी होईल व रु. १०/- हिशोबामध्ये आपोआप जोडले जातील.' 
                      : 'Creating receipt will generate receipt number and add Rs. 10 to cashbook.'}
                  </p>
                </div>

                {onGenerateReceipt && (
                  <button
                    type="button"
                    onClick={() => onGenerateReceipt(application.id)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>{isMr ? '✓ पावती तयार करा व ₹१० हिशोबात जोडा' : 'Generate Receipt (+₹10)'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Status Update Panel (Expandable) */}
          {showStatusUpdateBox && (
            <form onSubmit={handleStatusSubmit} className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-blue-900">
                  {isMr ? 'अर्जाची स्थिती बदला व शेरा नोंदवा:' : 'Update Application Status & Note:'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowStatusUpdateBox(false)}
                  className="text-slate-400 hover:text-slate-600 text-xs"
                >
                  बंद करा
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'pending', labelMr: 'प्रलंबित (Pending)' },
                  { id: 'under_review', labelMr: 'तपासणीत (In Review)' },
                  { id: 'approved', labelMr: 'मंजूर (Approved)' },
                  { id: 'completed', labelMr: 'पूर्ण (Completed)' },
                  { id: 'rejected', labelMr: 'नाकारले (Rejected)' }
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedStatus(item.id as ApplicationStatus)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border text-center transition ${selectedStatus === item.id ? 'bg-blue-700 text-white border-blue-700 shadow-sm' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}
                  >
                    {item.labelMr}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder={isMr ? 'स्थिती बदलाचे कारण / शाखा अधिकाऱ्यांचा शेरा नमूद करा...' : 'Enter remark/reason...'}
                className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition"
                >
                  {isMr ? 'स्थिती अद्ययावत करा' : 'Update Status'}
                </button>
              </div>
            </form>
          )}

          {/* Details Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className={`px-4 py-2 text-xs font-bold border-b ${
              isGp ? 'bg-emerald-50 text-emerald-950 border-emerald-200' : 'bg-slate-100 text-slate-800 border-slate-200'
            }`}>
              {isGp ? (isMr ? 'ग्रामपंचायत व अर्जदार माहिती' : 'GP & Applicant Information') : (isMr ? 'खातेदार व बँक माहिती' : 'Applicant & Bank Information')}
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 font-medium block">अर्जदाराचे नाव:</span>
                <span className="font-bold text-slate-900">{application.applicantName}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">वडिलांचे / पतीचे नाव:</span>
                <span className="font-semibold text-slate-800">{application.guardianName}</span>
              </div>
              {isGp && (
                <>
                  <div>
                    <span className="text-slate-500 font-medium block">ग्रामपंचायतीचे नाव:</span>
                    <span className="font-bold text-emerald-950">{application.gramPanchayatName || 'तुळजापूर'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium block">मिळकत / वॉर्ड माहिती:</span>
                    <span className="font-semibold text-slate-800">
                      {application.propertyNumber ? `मिळकत क्र.: ${application.propertyNumber}` : ''}
                      {application.wardNumber ? ` | वॉर्ड क्र.: ${application.wardNumber}` : ''}
                      {!application.propertyNumber && !application.wardNumber && '-'}
                    </span>
                  </div>
                </>
              )}
              <div>
                <span className="text-slate-500 font-medium block">{isGp ? 'बँक खाते क्रमांक (लाभासाठी):' : 'बँक खाते क्रमांक:'}</span>
                <span className="font-mono font-bold text-blue-900">
                  {application.accountNumber}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">मोबाईल क्रमांक:</span>
                <span className="font-mono font-bold text-slate-800">{application.mobileNumber}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">{isGp ? 'कार्यालय / सेवा केंद्र:' : 'बँकेचे नाव व शाखा:'}</span>
                <span className="font-semibold text-slate-800">{application.bankName}, शाखा: {application.branchName}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">{isGp ? 'केंद्र संदर्भ कोड:' : 'IFSC / CIF क्र.:'}</span>
                <span className="font-mono text-slate-800">{application.ifscCode} {application.cifNumber ? `(CIF: ${application.cifNumber})` : ''}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 font-medium block">संपूर्ण पत्ता:</span>
                <span className="text-slate-800">{application.address}</span>
              </div>
              {application.reason && (
                <div className="sm:col-span-2 bg-amber-50 p-2 rounded border border-amber-200 text-amber-900">
                  <span className="font-semibold">अर्जाचे कारण / शेरा: </span>
                  <span>{application.reason}</span>
                </div>
              )}
            </div>
          </div>

          {/* Dynamic Service Specific Fields */}
          {Object.keys(application.customFieldsData).length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="bg-blue-50 px-4 py-2 text-xs font-bold text-blue-900 border-b border-blue-100">
                {isMr ? 'सेवेसंबंधी विशिष्ट नोंदवलेली माहिती' : 'Service Custom Fields'}
              </div>
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(application.customFieldsData).map(([key, val]) => {
                  const fieldDef = service?.specialFields.find(f => f.id === key);
                  const label = fieldDef?.labelMr || key;
                  return (
                    <div key={key}>
                      <span className="text-slate-500 font-medium block">{label}:</span>
                      <span className="font-semibold text-slate-900">{val || '-'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Submitted Documents */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 border-b border-slate-200">
              {isMr ? 'दाखल कागदपत्रे पडताळणी' : 'Submitted Documents'}
            </div>
            <div className="p-4 flex flex-wrap gap-2 text-xs">
              {application.documentsSubmitted.length > 0 ? (
                application.documentsSubmitted.map((doc, idx) => (
                  <span key={idx} className="bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-1 rounded-md flex items-center gap-1 font-medium">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    {doc}
                  </span>
                ))
              ) : (
                <span className="text-slate-500">कागदपत्रे जोडलेली नाहीत.</span>
              )}
            </div>
          </div>

          {/* Audit & Status History Timeline */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 border-b border-slate-200 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-700" />
              <span>{isMr ? 'अर्जाचा इतिहास व बदल नोंद (Audit Timeline)' : 'Application Timeline'}</span>
            </div>
            <div className="p-4 space-y-3">
              {application.history.map((hist, idx) => {
                const histBadge = getStatusBadgeInfo(hist.status, isMr);
                return (
                  <div key={idx} className="flex items-start gap-3 text-xs border-l-2 border-blue-200 pl-3 py-0.5">
                    <div className="w-2 h-2 rounded-full bg-blue-600 -ml-[17px] mt-1.5 border border-white"></div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${histBadge.bg}`}>
                          {histBadge.label}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {new Date(hist.timestamp).toLocaleDateString('mr-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className="text-[11px] text-slate-700 font-medium">
                          • {hist.updatedBy}
                        </span>
                      </div>
                      <p className="text-slate-800 mt-1">{hist.note}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="bg-white px-6 py-3 border-t border-slate-200 flex justify-between items-center text-xs">
          <div className="text-slate-500">
            नोंदणी ऑपरेटर: <span className="font-semibold text-slate-800">{application.operatorName}</span> ({application.operatorCode})
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-lg transition"
          >
            {isMr ? 'बंद करा' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
