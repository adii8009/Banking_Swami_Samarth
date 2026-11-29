import React from 'react';
import { BankingApplication, ServiceSector } from '../types/banking';
import { BANKING_SERVICES } from '../data/services';
import { getStatusBadgeInfo, maskAccountNumber } from '../utils/bankingUtils';
import { 
  AlertOctagon, AlertTriangle, ShieldAlert, PlusCircle, 
  Clock, CheckCircle, Printer, ArrowRight, DollarSign, Smartphone,
  Landmark, Droplets
} from 'lucide-react';

interface GrievancePortalViewProps {
  applications: BankingApplication[];
  onOpenNewForm: (serviceId?: string) => void;
  onSelectApplication: (app: BankingApplication) => void;
  onOpenPrint: (app: BankingApplication) => void;
  lang?: 'mr' | 'en';
  activeSector?: ServiceSector;
}

export const GrievancePortalView: React.FC<GrievancePortalViewProps> = ({
  applications,
  onOpenNewForm,
  onSelectApplication,
  onOpenPrint,
  lang = 'mr',
  activeSector = 'bank'
}) => {
  const isMr = lang === 'mr';
  const isGp = activeSector === 'grampanchayat';

  const grievanceApps = applications.filter(a => {
    const matchesSector = activeSector ? (a.sector || 'bank') === activeSector : true;
    const isGrievance = a.serviceCategory === 'grievance' || a.serviceCategory === 'gp_grievance' || a.priority === 'urgent';
    return matchesSector && isGrievance;
  });

  const pendingGrievances = grievanceApps.filter(a => a.status === 'pending');
  const reviewGrievances = grievanceApps.filter(a => a.status === 'under_review');
  const resolvedGrievances = grievanceApps.filter(a => a.status === 'completed' || a.status === 'approved');

  return (
    <div className="space-y-6">
      
      {/* Top Grievance Header */}
      <div className={`text-white rounded-2xl p-6 shadow-lg ${
        isGp 
          ? 'bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900'
          : 'bg-gradient-to-r from-rose-900 via-rose-800 to-amber-900'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border flex items-center gap-1 ${
                isGp ? 'bg-emerald-500/30 text-emerald-200 border-emerald-400/30' : 'bg-rose-500/30 text-rose-200 border-rose-400/30'
              }`}>
                {isGp ? <Landmark className="w-3.5 h-3.5" /> : <AlertOctagon className="w-3.5 h-3.5" />}
                {isGp ? (isMr ? 'नागरी तक्रार कक्ष' : 'Civic Grievance Redressal') : (isMr ? 'जलद निवारण कक्ष' : 'Fast-Track Grievance Redressal')}
              </span>
              <span className="text-xs text-slate-200">{isGp ? 'ग्रामपंचायत तुळजापूर' : 'SBI तुळजापूर शाखा'}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {isGp 
                ? (isMr ? 'ग्रामपंचायत नागरी तक्रार निवारण कक्ष' : 'Gram Panchayat Civic Grievance Portal')
                : (isMr ? 'बँकिंग तक्रार नोंदणी व निवारण कक्ष' : 'Banking Grievance Redressal Portal')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-100 max-w-2xl">
              {isGp
                ? (isMr
                    ? 'पिण्याचे पाणी, रस्ते, दिवाबत्ती, स्वच्छता, गटारे व शासकीय योजनांसंबंधी नागरिकांच्या तक्रारींची तात्काळ नोंद घ्या.'
                    : 'Immediate citizen complaint registration for water supply, streetlights, sanitation and village infrastructure.')
                : (isMr
                    ? 'ATM मधून पैसे न निघणे, CDM मशीनमध्ये कॅश अडकणे, UPI फेल होणे अथवा हरवलेले कार्ड ब्लॉक करणे या तक्रारींची तात्काळ नोंद घ्या.'
                    : 'Immediate assistance for ATM cash failures, CDM cash stuck, UPI transaction errors, and lost card blocking.')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isGp ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenNewForm('gp_grievance_civic')}
                  className="px-4 py-2.5 bg-white text-emerald-950 font-bold text-xs sm:text-sm rounded-xl shadow hover:bg-emerald-50 transition cursor-pointer flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-4 h-4 text-emerald-600" />
                  <span>{isMr ? 'नागरी तक्रार दाखल करा' : 'Register Civic Complaint'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewForm('gp_water_connection')}
                  className="px-4 py-2.5 bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs sm:text-sm rounded-xl shadow transition cursor-pointer flex items-center gap-1.5 border border-teal-500/50"
                >
                  <Droplets className="w-4 h-4" />
                  <span>{isMr ? 'पाणी / नळ जोडणी अर्ज' : 'Water Issue'}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenNewForm('atm_complaint')}
                  className="px-4 py-2.5 bg-white text-rose-950 font-bold text-xs sm:text-sm rounded-xl shadow hover:bg-rose-50 transition cursor-pointer flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>{isMr ? 'ATM तक्रार दाखल करा' : 'ATM Failure Grievance'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewForm('digital_fraud_complaint')}
                  className="px-4 py-2.5 bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs sm:text-sm rounded-xl shadow transition cursor-pointer flex items-center gap-1.5 border border-rose-500/50"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>{isMr ? 'UPI / डिजिटल तक्रार' : 'UPI Complaint'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Grievance Quick Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        
        {/* ATM Complaint Shortcut */}
        <div 
          onClick={() => onOpenNewForm('atm_complaint')}
          className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-rose-400 hover:shadow-md transition cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3 group-hover:bg-rose-600 group-hover:text-white transition">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-sm mb-1 group-hover:text-rose-700 transition">
            {isMr ? 'ATM मधून पैसे न निघणे तक्रार' : 'ATM Cash Not Dispensed'}
          </h3>
          <p className="text-xs text-slate-500 line-clamp-2">
            {isMr ? 'खात्यातून रक्कम कापली गेली पण ATM मशीनमधून पैसे बाहेर पडले नाहीत.' : 'Amount debited but cash not dispensed from ATM.'}
          </p>
          <div className="mt-3 text-xs font-bold text-rose-600 flex items-center gap-1">
            <span>{isMr ? 'तक्रार अर्ज भरा →' : 'File Complaint →'}</span>
          </div>
        </div>

        {/* CDM Deposit Not Credited */}
        <div 
          onClick={() => onOpenNewForm('deposit_not_credited')}
          className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-amber-400 hover:shadow-md transition cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3 group-hover:bg-amber-600 group-hover:text-white transition">
            <DollarSign className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-sm mb-1 group-hover:text-amber-800 transition">
            {isMr ? 'CDM कॅश मशीनमध्ये पैसे अडकणे' : 'CDM Deposit Stuck in Machine'}
          </h3>
          <p className="text-xs text-slate-500 line-clamp-2">
            {isMr ? 'मशीनमध्ये रोख रक्कम टाकल्यानंतर तांत्रिक बिघाडामुळे खात्यात जमा न होणे.' : 'Cash deposited into CDM but not credited to account.'}
          </p>
          <div className="mt-3 text-xs font-bold text-amber-700 flex items-center gap-1">
            <span>{isMr ? 'तक्रार अर्ज भरा →' : 'File Complaint →'}</span>
          </div>
        </div>

        {/* Failed UPI / Wrong Transfer */}
        <div 
          onClick={() => onOpenNewForm('digital_fraud_complaint')}
          className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-blue-400 hover:shadow-md transition cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3 group-hover:bg-blue-600 group-hover:text-white transition">
            <Smartphone className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-sm mb-1 group-hover:text-blue-800 transition">
            {isMr ? 'UPI पैसे कट तक्रार (Chargeback)' : 'UPI Failed / Chargeback'}
          </h3>
          <p className="text-xs text-slate-500 line-clamp-2">
            {isMr ? 'GPay/PhonePe वरून पैसे कट झाले परंतु लाभार्थ्याला मिळाले नाहीत.' : 'UPI transaction debited from account but beneficiary not credited.'}
          </p>
          <div className="mt-3 text-xs font-bold text-blue-700 flex items-center gap-1">
            <span>{isMr ? 'तक्रार अर्ज भरा →' : 'File Complaint →'}</span>
          </div>
        </div>

      </div>

      {/* Grievances List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex items-center justify-between border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>{isMr ? 'दाखल झालेल्या तक्रारींची सद्यस्थिती' : 'Active Grievance Redressal Status'}</span>
            </h2>
            <p className="text-xs text-slate-500">
              {isMr ? 'सर्व तातडीच्या तक्रारी व निराकरण पाठपुरावा' : 'Track complaints and resolution actions'}
            </p>
          </div>

          <span className="text-xs font-bold px-3 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-full">
            {grievanceApps.length} {isMr ? 'तक्रारी नोंद' : 'total'}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {grievanceApps.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              {isMr ? 'सध्या कोणतीही प्रलंबित तक्रार नाही.' : 'No active grievances recorded.'}
            </div>
          ) : (
            grievanceApps.map(app => {
              const badge = getStatusBadgeInfo(app.status, isMr);
              return (
                <div 
                  key={app.id} 
                  className="p-4 hover:bg-slate-50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-rose-950 text-xs">
                        {app.id}
                      </span>
                      <span className={`px-2 py-0.2 rounded-full font-bold text-[10px] border ${badge.bg}`}>
                        {badge.label}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {app.formattedDateMr}
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-slate-900">
                      {app.serviceTitleMr} - <span className="font-medium text-slate-700">{app.applicantName}</span>
                    </h3>

                    <p className="text-xs text-slate-600">
                      {app.reason}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 font-mono">
                      <span>खाते क्र: <strong className="text-slate-900">{app.accountNumber}</strong></span>
                      <span>मोबाईल: {app.mobileNumber}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onOpenPrint(app)}
                      className="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white rounded-lg text-xs font-bold transition flex items-center gap-1 border border-blue-200"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isMr ? 'A4 पावती' : 'Print'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectApplication(app)}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition"
                    >
                      {isMr ? 'तपशील व स्थिती बदला' : 'Manage'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

    </div>
  );
};
