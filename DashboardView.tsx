import React, { useState, useMemo } from 'react';
import { BankingApplication, ServiceSector, KioskTransaction } from '../types/banking';
import { BANKING_SERVICES, GRAMPANCHAYAT_SERVICES } from '../data/services';
import { MonthlyKioskComparisonWidget } from './MonthlyKioskComparisonWidget';
import { DashboardLiveFeedView } from './DashboardLiveFeedView';
import { KioskInvestigationFlag } from '../utils/kioskTransactionAuditor';
import { 
  AlertOctagon, PlusCircle, 
  ArrowUpRight, ChevronRight,
  Printer, Activity, Zap, FileSpreadsheet
} from 'lucide-react';

interface DashboardViewProps {
  applications: BankingApplication[];
  kioskTransactions?: KioskTransaction[];
  onOpenNewForm: (serviceId?: string) => void;
  onSelectApplication: (app: BankingApplication) => void;
  onNavigateToTab: (tabId: string) => void;
  investigationFlags?: Record<string, KioskInvestigationFlag>;
  onToggleInvestigationFlag?: (txn: KioskTransaction, customNote?: string) => void;
  lang?: 'mr' | 'en';
  activeSector?: ServiceSector;
  onSectorChange?: (sector: ServiceSector) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  applications,
  kioskTransactions,
  onOpenNewForm,
  onSelectApplication,
  onNavigateToTab,
  investigationFlags = {},
  onToggleInvestigationFlag,
  lang = 'mr',
  activeSector = 'bank'
}) => {
  const isMr = lang === 'mr';
  const isGp = activeSector === 'grampanchayat';

  // Filter applications by active sector
  const sectorApps = useMemo(() => {
    return applications.filter(a => activeSector ? (a.sector || 'bank') === activeSector : true);
  }, [applications, activeSector]);

  const grievanceApps = sectorApps.filter(a => a.serviceCategory === 'grievance' || a.serviceCategory === 'gp_grievance').length;

  // Dashboard Operational Overview Toggle: 'quick_actions' card layout vs 'live_feed'
  const [overviewMode, setOverviewMode] = useState<'quick_actions' | 'live_feed'>(() => {
    try {
      const saved = localStorage.getItem('swami_samarth_dashboard_overview_mode_v1');
      if (saved === 'quick_actions' || saved === 'live_feed') return saved;
    } catch {
      // ignore storage errors
    }
    return 'quick_actions';
  });

  const handleChangeOverviewMode = (mode: 'quick_actions' | 'live_feed') => {
    setOverviewMode(mode);
    try {
      localStorage.setItem('swami_samarth_dashboard_overview_mode_v1', mode);
    } catch {
      // ignore storage errors
    }
  };

  // Popular / Frequently Requested Services
  const popularServices = useMemo(() => {
    if (isGp) {
      const gpIds = [
        'gp_bpl_certificate', // DRD दाखला
        'gp_birth_certificate',
        'gp_namuna_8_tax',
        'gp_residence_certificate',
        'gp_death_certificate',
        'gp_marriage_certificate',
        'gp_toilet_subsidy',
        'gp_water_connection'
      ];
      return GRAMPANCHAYAT_SERVICES.filter(s => gpIds.includes(s.id))
        .sort((a, b) => gpIds.indexOf(a.id) - gpIds.indexOf(b.id));
    }
    const popularServiceIds = [
      'kyc_update',
      'aadhaar_linking',
      'new_atm_card',
      'atm_card_block',
      'stop_cheque_payment',
      'mobile_update',
      'qr_code_services',
      'atm_complaint'
    ];
    return BANKING_SERVICES.filter(s => popularServiceIds.includes(s.id));
  }, [isGp]);

  return (
    <div className="space-y-6">

      {/* Compact Monthly Comparison Graph (Previous vs Current Month across all saved menus) */}
      {!isGp && (
        <MonthlyKioskComparisonWidget
          transactions={kioskTransactions || []}
          onNavigateToPivot={() => onNavigateToTab('txn_audit_pivot')}
          lang={lang}
        />
      )}

      {/* ==================== DASHBOARD VIEW TOGGLE: QUICK ACTIONS vs LIVE TRANSACTION FEED ==================== */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`p-2 rounded-xl border ${
              overviewMode === 'live_feed'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-blue-50 text-blue-700 border-blue-200'
            }`}
          >
            {overviewMode === 'live_feed' ? <Activity className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
          </span>
          <div>
            <h2 className="text-sm font-black text-slate-900">
              {overviewMode === 'live_feed'
                ? isMr ? 'डॅशबोर्ड दृश्य: लाइव्ह व्यवहार फीड' : 'Operational Overview: Live Transaction Feed'
                : isMr ? 'डॅशबोर्ड दृश्य: त्वरित कृती व सेवा कार्ड्स' : 'Operational Overview: Quick Actions'}
            </h2>
            <p className="text-[11px] text-slate-500">
              {isMr
                ? 'त्वरित कृती कार्ड्स (Quick Actions) किंवा थेट व्यवहार फीड (Live Feed) यामध्ये स्विच करा'
                : 'Switch between Quick Actions card shortcuts and the Live Transaction Feed'}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Dashboard Overview Layout Toggle"
          className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto"
        >
          <button
            type="button"
            aria-pressed={overviewMode === 'quick_actions'}
            onClick={() => handleChangeOverviewMode('quick_actions')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              overviewMode === 'quick_actions'
                ? isGp
                  ? 'bg-[#064e3b] text-white shadow-xs'
                  : 'bg-[#002a54] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isMr ? 'त्वरित कृती (Quick Actions)' : 'Quick Actions'}</span>
          </button>

          <button
            type="button"
            aria-pressed={overviewMode === 'live_feed'}
            onClick={() => handleChangeOverviewMode('live_feed')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              overviewMode === 'live_feed'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{isMr ? 'लाइव्ह व्यवहार फीड (Live Feed)' : 'Live Transaction Feed'}</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                overviewMode === 'live_feed'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {(kioskTransactions || []).length}
            </span>
          </button>
        </div>
      </div>

      {/* Conditional Active Workspace: Quick Actions Card Layout OR Live Transaction Feed */}
      {overviewMode === 'live_feed' ? (
        <DashboardLiveFeedView
          kioskTransactions={kioskTransactions || []}
          applications={applications}
          activeSector={activeSector}
          onSelectApplication={onSelectApplication}
          onNavigateToTab={onNavigateToTab}
          investigationFlags={investigationFlags}
          onToggleInvestigationFlag={onToggleInvestigationFlag}
          lang={lang}
        />
      ) : (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5 animate-in fade-in">
          {/* Quick Command Action Cards (4 Instant Shortcuts) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onOpenNewForm()}
              className={`p-3.5 rounded-xl border text-left transition hover:shadow-md cursor-pointer flex items-center gap-3 ${
                isGp
                  ? 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-400'
                  : 'bg-blue-50/70 border-blue-200 hover:border-blue-400'
              }`}
            >
              <span className={`p-2.5 rounded-xl text-white ${isGp ? 'bg-emerald-700' : 'bg-[#002a54]'}`}>
                <PlusCircle className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  {isGp ? (isMr ? 'नवीन दाखला भरा' : 'New Certificate') : (isMr ? 'नवीन अर्ज भरा' : 'New Application')}
                </div>
                <div className="text-[10px] text-slate-500">
                  {isMr ? 'पावती क्र. सह अर्ज तयार करा' : 'Create & issue receipt'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateToTab('txn_audit_pivot')}
              className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/60 hover:border-indigo-400 text-left transition hover:shadow-md cursor-pointer flex items-center gap-3"
            >
              <span className="p-2.5 rounded-xl bg-indigo-700 text-white">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  {isMr ? 'व्यवहार तपासणी (Pivot)' : 'Txn Pivot Audit'}
                </div>
                <div className="text-[10px] text-slate-500">
                  {isMr ? 'PDF अपलोड व Excel सारांश' : 'PDF upload & Excel pivot'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateToTab('reports')}
              className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 hover:border-amber-400 text-left transition hover:shadow-md cursor-pointer flex items-center gap-3"
            >
              <span className="p-2.5 rounded-xl bg-amber-600 text-white">
                <Printer className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  {isMr ? 'दैनिक / मासिक अहवाल' : 'Daily & Monthly Reports'}
                </div>
                <div className="text-[10px] text-slate-500">
                  {isMr ? 'A4 प्रिंट व Excel निर्यात' : 'A4 print & CSV export'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateToTab('grievance')}
              className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/60 hover:border-rose-400 text-left transition hover:shadow-md cursor-pointer flex items-center gap-3"
            >
              <span className="p-2.5 rounded-xl bg-rose-600 text-white">
                <AlertOctagon className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  {isMr ? 'तक्रार निवारण कक्ष' : 'Grievance Desk'}
                </div>
                <div className="text-[10px] text-slate-500">
                  {isMr ? `${grievanceApps} नोंदवलेल्या तक्रारी` : `${grievanceApps} recorded complaints`}
                </div>
              </div>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-b border-slate-100 py-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className={`w-2 h-4 rounded-xs inline-block ${isGp ? 'bg-[#064e3b]' : 'bg-[#002a54]'}`}></span>
                {isGp
                  ? (isMr ? 'वारंवार लागणारे ग्रामपंचायत दाखले व सेवा (Quick GP Services)' : 'Quick Gram Panchayat Services')
                  : (isMr ? 'वारंवार वापरल्या जाणाऱ्या बँकिंग सेवा (Quick Services)' : 'Quick Banking Services')}
              </h2>
              <p className="text-xs text-slate-500">
                {isGp
                  ? (isMr ? 'जन्म, मृत्यू, नमुना ८, रहिवासी दाखला, पाणीपट्टी, योजना एका क्लिकवर' : 'Click to launch specific Gram Panchayat application')
                  : (isMr ? 'एका क्लिकवर संबंधित सेवेचा अधिकृत मराठी अर्ज उघडा' : 'Click to launch specific application form')}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenNewForm()}
              className={`text-xs font-bold flex items-center gap-1 cursor-pointer ${isGp ? 'text-emerald-700 hover:text-emerald-800' : 'text-blue-700 hover:text-blue-800'}`}
            >
              <span>{isGp ? (isMr ? 'सर्व १० ग्रामपंचायत सेवा पहा' : 'View all 10 services') : (isMr ? 'सर्व २९ सेवा पहा' : 'View all 29 services')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {popularServices.map(service => {
              const isUrgent = service.priority === 'urgent';
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => onOpenNewForm(service.id)}
                  className={`p-3.5 rounded-xl border text-left transition hover:shadow-md cursor-pointer group flex flex-col justify-between ${
                    isUrgent
                      ? 'border-rose-200 bg-rose-50/30 hover:border-rose-400'
                      : isGp
                        ? 'border-emerald-200 bg-emerald-50/30 hover:border-emerald-400 hover:bg-emerald-50/60'
                        : 'border-slate-200 bg-slate-50/40 hover:border-blue-300 hover:bg-blue-50/30'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        service.category === 'account' ? 'bg-blue-100 text-blue-800' :
                        service.category === 'card_cheque' ? 'bg-purple-100 text-purple-800' :
                        service.category === 'digital' ? 'bg-cyan-100 text-cyan-800' :
                        service.category === 'gp_certificates' ? 'bg-emerald-100 text-emerald-900' :
                        service.category === 'gp_tax' ? 'bg-amber-100 text-amber-900' :
                        service.category === 'gp_welfare' ? 'bg-teal-100 text-teal-900' :
                        service.category === 'gp_permissions' ? 'bg-indigo-100 text-indigo-900' :
                        'bg-rose-100 text-rose-800'
                      }`}>
                        {service.categoryNameMr}
                      </span>
                      <ArrowUpRight className={`w-3.5 h-3.5 text-slate-400 transition ${isGp ? 'group-hover:text-emerald-700' : 'group-hover:text-blue-600'}`} />
                    </div>
                    <h3 className={`font-bold text-xs sm:text-sm text-slate-900 transition ${isGp ? 'group-hover:text-emerald-800' : 'group-hover:text-blue-700'}`}>
                      {service.titleMr}
                    </h3>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">
                      {service.descriptionMr}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px] text-slate-500">
                    <span>{service.requiredDocsMr.length} कागदपत्रे</span>
                    <span className={`font-semibold group-hover:underline ${isGp ? 'text-emerald-700' : 'text-blue-600'}`}>
                      {isGp ? 'दाखला अर्ज →' : 'अर्ज उघडा →'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
};
