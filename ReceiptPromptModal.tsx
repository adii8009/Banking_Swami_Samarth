import React from 'react';
import { BankingApplication } from '../types/banking';
import { Receipt, CheckCircle, X, ShieldCheck, ArrowRight, DollarSign } from 'lucide-react';

interface ReceiptPromptModalProps {
  application: BankingApplication;
  onGenerateReceipt: (appId: string) => void;
  onSkip: () => void;
  lang?: 'mr' | 'en';
}

export const ReceiptPromptModal: React.FC<ReceiptPromptModalProps> = ({
  application,
  onGenerateReceipt,
  onSkip,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const defaultReceiptNo = `REC-2026-${application.id.slice(-4)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5 overflow-y-auto backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-300">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-[#002a54] to-[#0a4275] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-md">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold">
                {isMr ? 'अर्ज तयार झाला! आता पावती तयार करा' : 'Application Created! Generate Receipt'}
              </h2>
              <p className="text-xs text-sky-200">
                {isMr ? 'अधिकृत ग्राहक पोच पावती व हिशोब नोंदणी' : 'Official Customer Receipt & Cashbook Entry'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center gap-2.5 text-emerald-900 text-xs">
            <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <div>
              <span className="font-bold">अर्ज क्र. {application.id}</span> यशस्वीरीत्या जतन करण्यात आला आहे.
            </div>
          </div>

          {/* Details Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2">
            <div className="flex justify-between items-center py-1 border-b border-slate-200">
              <span className="text-slate-500">{isMr ? 'अर्जदाराचे नाव:' : 'Applicant Name:'}</span>
              <span className="font-bold text-slate-900">{application.applicantName}</span>
            </div>

            <div className="flex justify-between items-center py-1 border-b border-slate-200">
              <span className="text-slate-500">{isMr ? 'बँकिंग सेवा:' : 'Service:'}</span>
              <span className="font-semibold text-slate-800">{application.serviceTitleMr}</span>
            </div>

            <div className="flex justify-between items-center py-1 border-b border-slate-200">
              <span className="text-slate-500">{isMr ? 'खाते क्रमांक:' : 'Account Number:'}</span>
              <span className="font-mono font-bold text-blue-900">{application.accountNumber}</span>
            </div>

            <div className="flex justify-between items-center py-1 border-b border-slate-200">
              <span className="text-slate-500">{isMr ? 'प्रस्तावित पावती क्रमांक:' : 'Receipt Number:'}</span>
              <span className="font-mono font-extrabold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-300">
                {defaultReceiptNo}
              </span>
            </div>

            {/* Fee Amount Highlight */}
            <div className="flex justify-between items-center pt-2 text-sm font-bold text-slate-900">
              <div className="flex items-center gap-1.5 text-emerald-800">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>{isMr ? 'अधिकृत पावती शुल्क:' : 'Official Receipt Fee:'}</span>
              </div>
              <div className="text-emerald-700 font-mono text-base">
                रु. १०/- (रोख)
              </div>
            </div>
          </div>

          {/* Rule Note */}
          <div className="bg-amber-50 border border-amber-300/80 rounded-xl p-3 text-[11px] text-amber-900 leading-snug">
            <span className="font-bold">{isMr ? 'महत्त्वाची नोंद: ' : 'Note: '}</span>
            {isMr
              ? 'आता पावती तयार केल्यावरच संचालक हिशोब वहीत रु. १०/- जमा होतील. ही पावती नंतर कधीही डिलिट करता येईल, व डिलिट केल्यास हिशोबातून रु. १०/- आपोआप कमी होतील.'
              : 'Generating this receipt will record Rs. 10 in your private cashbook. If you delete the receipt later, Rs. 10 will be deducted automatically.'}
          </div>

        </div>

        {/* Modal Actions */}
        <div className="bg-slate-100 px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={onSkip}
            className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-xl transition cursor-pointer"
          >
            {isMr ? 'पावती नंतर तयार करा (पैसे जोडू नका)' : 'Skip for now'}
          </button>

          <button
            type="button"
            onClick={() => onGenerateReceipt(application.id)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-600 active:scale-95 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md hover:shadow-lg transition cursor-pointer"
          >
            <Receipt className="w-4 h-4" />
            <span>{isMr ? '✓ पावती तयार करा व ₹१० हिशोबात जोडा' : 'Generate Receipt & Add ₹10'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};
