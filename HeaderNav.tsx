import React, { useState, useMemo, useRef, useEffect } from 'react';
import { BankingApplication } from '../types/banking';
import { 
  LayoutDashboard, FilePlus, Layers, Clock, CheckCircle2, 
  AlertOctagon, Printer, ShieldCheck, Languages, Menu, X, Landmark, Lock,
  Search, Phone, CreditCard, Receipt, FileText, ArrowRight, User, Upload, FileSpreadsheet,
  Building2, HardDriveDownload, Target, LogOut, TrendingUp
} from 'lucide-react';

export type MainTabType = 
  | 'dashboard' 
  | 'txn_audit_pivot'
  | 'txn_verification'
  | 'txn_targets'
  | 'mutual_fund'
  | 'new_form' 
  | 'all' 
  | 'pending' 
  | 'approved' 
  | 'completed' 
  | 'grievance' 
  | 'reports' 
  | 'security';

interface HeaderNavProps {
  currentTab: MainTabType;
  onTabChange: (tab: MainTabType) => void;
  pendingCount: number;
  grievanceCount: number;
  lang: 'mr' | 'en';
  onToggleLang: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  onOpenCashbook: () => void;
  applications: BankingApplication[];
  onSelectApplication: (app: BankingApplication) => void;
  onOpenPrint?: (app: BankingApplication, mode?: 'letter' | 'receipt') => void;
  onOpenExcelUpload?: () => void;
  activeSector?: 'bank' | 'grampanchayat';
  onSectorChange?: (sector: 'bank' | 'grampanchayat') => void;
  onOpenBackupManager?: () => void;
  isBackedUpToday?: boolean;
  onLogout?: () => void;
  authenticatedUser?: string | null;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  currentTab,
  onTabChange,
  pendingCount,
  grievanceCount,
  lang,
  onToggleLang,
  mobileMenuOpen,
  setMobileMenuOpen,
  onOpenCashbook,
  applications,
  onSelectApplication,
  onOpenPrint,
  onOpenExcelUpload,
  activeSector = 'bank',
  onSectorChange,
  onOpenBackupManager,
  isBackedUpToday = false,
  onLogout,
  authenticatedUser
}) => {
  const isMr = lang === 'mr';
  const isGp = activeSector === 'grampanchayat';

  // Counts for Bank vs Gram Panchayat
  const bankAppsCount = useMemo(() => applications.filter(a => a.sector !== 'grampanchayat').length, [applications]);
  const gpAppsCount = useMemo(() => applications.filter(a => a.sector === 'grampanchayat').length, [applications]);

  // Global Search State
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Close search dropdown on click outside or escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Filtered applications based on global search (mobile number, account number, name, app ID)
  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return applications.filter(app => {
      return (
        app.mobileNumber.includes(q) ||
        app.accountNumber.toLowerCase().includes(q) ||
        app.applicantName.toLowerCase().includes(q) ||
        app.guardianName.toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q) ||
        (app.receiptNumber && app.receiptNumber.toLowerCase().includes(q))
      );
    }).slice(0, 8); // Top 8 results
  }, [applications, globalSearch]);

  const navItems: Array<{ id: MainTabType; labelMr: string; labelEn: string; icon: any; badge?: number; badgeColor?: string }> = isGp ? [
    { id: 'dashboard', labelMr: 'ग्रामपंचायत डॅशबोर्ड', labelEn: 'GP Dashboard', icon: LayoutDashboard },
    { id: 'new_form', labelMr: 'नवीन दाखला / अर्ज', labelEn: 'New GP Form', icon: FilePlus },
    { id: 'all', labelMr: 'सर्व ग्रामपंचायत अर्ज', labelEn: 'All GP Apps', icon: Layers },
    { id: 'pending', labelMr: 'प्रलंबित दाखले', labelEn: 'Pending GP', icon: Clock, badge: pendingCount, badgeColor: 'bg-amber-500 text-slate-950' },
    { id: 'approved', labelMr: 'मंजूर दाखले', labelEn: 'Approved GP', icon: CheckCircle2 },
    { id: 'completed', labelMr: 'पूर्ण दाखले', labelEn: 'Completed', icon: CheckCircle2 },
    { id: 'grievance', labelMr: 'नागरी तक्रार निवारण', labelEn: 'GP Grievance', icon: AlertOctagon, badge: grievanceCount, badgeColor: 'bg-rose-600 text-white' },
    { id: 'reports', labelMr: 'दाखले व रिपोर्ट प्रिंट', labelEn: 'Reports & Print', icon: Printer },
    { id: 'security', labelMr: 'सुरक्षा व ऑडिट', labelEn: 'Security & Audit', icon: ShieldCheck }
  ] : [
    { id: 'dashboard', labelMr: 'बँकिंग डॅशबोर्ड', labelEn: 'Bank Dashboard', icon: LayoutDashboard },
    { id: 'txn_audit_pivot', labelMr: 'व्यवहार तपासणी (Pivot)', labelEn: 'Txn Pivot Audit', icon: FileSpreadsheet },
    { id: 'txn_verification', labelMr: 'व्यवहार पडताळणी (बरोबर/चूक)', labelEn: 'KO Txn Verify', icon: ShieldCheck },
    { id: 'txn_targets', labelMr: 'टार्गेट (Target)', labelEn: 'Targets', icon: Target },
    { id: 'mutual_fund', labelMr: 'म्युच्युअल फंड', labelEn: 'Mutual Fund', icon: TrendingUp },
    { id: 'new_form', labelMr: 'नवीन बँक अर्ज', labelEn: 'New Bank Form', icon: FilePlus },
    { id: 'all', labelMr: 'सर्व बँक अर्ज', labelEn: 'All Bank Apps', icon: Layers }
  ];

  const handleSelectResult = (app: BankingApplication) => {
    setIsSearchOpen(false);
    if (app.sector && app.sector !== activeSector && onSectorChange) {
      onSectorChange(app.sector);
    }
    onSelectApplication(app);
  };

  const handlePrintResult = (app: BankingApplication, mode: 'letter' | 'receipt', e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSearchOpen(false);
    if (onOpenPrint) {
      onOpenPrint(app, mode);
    }
  };

  return (
    <header className={`no-print text-white shadow-md sticky top-0 z-40 transition-colors duration-200 border-b ${
      isGp ? 'bg-[#064e3b] border-[#047857]' : 'bg-[#002a54] border-[#003d7a]'
    }`}>
      {/* Top Banner Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 border-b border-white/10 flex-wrap">
        
        {/* Brand & Emblem */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-xs shadow-inner border-2 ${
            isGp ? 'bg-white text-emerald-800 border-amber-400' : 'bg-white text-[#002a54] border-[#00a4e4]'
          }`}>
            {isGp ? (
              <Building2 className="w-5 h-5 text-emerald-800" />
            ) : (
              <div className="w-4 h-4 rounded-full border-2 border-[#002a54] flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-[#00a4e4]"></div>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-white">
                {isMr ? (isGp ? 'ग्रामपंचायत ई-सेवा' : 'बँकिंग सेवा केंद्र') : (isGp ? 'Gram Panchayat Portal' : 'Banking Services Portal')}
              </span>
              <span className="text-[10px] bg-amber-400 text-slate-950 font-bold px-1.5 py-0.2 rounded font-sans">
                {isMr ? (isGp ? 'नागरी सुविधा' : 'ई-प्रणाली') : (isGp ? 'Citizen' : 'CSP')}
              </span>
            </div>
            <p className="text-[11px] text-sky-200 hidden sm:block">
              {isMr 
                ? (isGp ? 'ग्रामपंचायत कार्यालय • तुळजापूर' : 'ग्राहक सेवा केंद्र • तुळजापूर शाखा') 
                : (isGp ? 'Gram Panchayat Office • Tuljapur' : 'Customer Service Point • Tuljapur Branch')}
            </p>
          </div>
        </div>

        {/* 2 MAIN SECTOR MENUS: Bank vs Gram Panchayat */}
        <div className="flex items-center bg-black/30 p-1 rounded-xl border border-white/20 shadow-inner flex-shrink-0 order-3 sm:order-2">
          <button
            type="button"
            onClick={() => onSectorChange?.('bank')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              !isGp
                ? 'bg-blue-600 text-white shadow-md border border-blue-300'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
            title="बँक सेवा विभागात जा"
          >
            <Landmark className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
            <span>{isMr ? 'बँक सेवा' : 'Bank'}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
              !isGp ? 'bg-white/25 text-white' : 'bg-white/10 text-sky-200'
            }`}>
              {bankAppsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSectorChange?.('grampanchayat')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              isGp
                ? 'bg-emerald-600 text-white shadow-md border border-emerald-300'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
            title="ग्रामपंचायत सेवा विभागात जा"
          >
            <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
            <span>{isMr ? 'ग्रामपंचायत' : 'Gram Panchayat'}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
              isGp ? 'bg-white/25 text-white' : 'bg-white/10 text-emerald-200'
            }`}>
              {gpAppsCount}
            </span>
          </button>
        </div>

        {/* Global Search Bar (Center / Desktop & Tablet) */}
        <div ref={searchContainerRef} className="relative flex-1 min-w-[200px] max-w-md mx-2 sm:mx-3 order-2 sm:order-3">
          <div className="relative">
            <Search className="w-4 h-4 text-sky-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearch}
              onFocus={() => setIsSearchOpen(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setIsSearchOpen(true);
              }}
              placeholder={isMr ? 'मोबाईल नंबर, खाते क्र., नाव किंवा अर्ज क्र. शोधा...' : 'Search mobile number, account, name, ID...'}
              className="w-full pl-9 pr-8 py-1.5 sm:py-2 bg-white/15 hover:bg-white/20 focus:bg-white text-white focus:text-slate-900 placeholder-sky-200 focus:placeholder-slate-400 rounded-xl text-xs font-medium border border-white/20 focus:border-white focus:outline-none transition shadow-inner"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => {
                  setGlobalSearch('');
                  setIsSearchOpen(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sky-300 hover:text-white p-0.5 text-xs cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Global Search Results Dropdown Popover */}
          {isSearchOpen && globalSearch.trim().length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2">
              {/* Header inside dropdown */}
              <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-blue-700" />
                  <span>
                    {isMr ? `शोध निकाल (${searchResults.length} अर्ज सापडले)` : `Search Results (${searchResults.length} found)`}
                  </span>
                </span>
                <span className="text-[10px] text-slate-500">
                  {isMr ? 'तपशील पाहण्यासाठी क्लिक करा' : 'Click to view details'}
                </span>
              </div>

              {/* List of matching applications */}
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {searchResults.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 space-y-2">
                    <p className="font-semibold text-slate-700">
                      {isMr ? `"${globalSearch}" साठी कोणताही अर्ज आढळला नाही.` : `No application found for "${globalSearch}".`}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {isMr ? 'कृपया मोबाईल नंबर किंवा खाते क्रमांक तपासून पुन्हा प्रयत्न करा.' : 'Please verify mobile number or account number.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSearchOpen(false);
                        onTabChange('new_form');
                      }}
                      className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white font-bold rounded-lg text-xs transition cursor-pointer"
                    >
                      <FilePlus className="w-3.5 h-3.5" />
                      <span>{isMr ? '+ या नंबरसाठी नवीन अर्ज भरा' : '+ Create New Form'}</span>
                    </button>
                  </div>
                ) : (
                  searchResults.map(app => (
                    <div
                      key={app.id}
                      onClick={() => handleSelectResult(app)}
                      className="p-3 hover:bg-blue-50/70 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs sm:text-sm">
                            {app.applicantName}
                          </span>
                          <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold font-sans ${
                            app.sector === 'grampanchayat' 
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' 
                              : 'bg-blue-100 text-blue-900 border border-blue-300'
                          }`}>
                            {app.sector === 'grampanchayat' ? '🏛️ ग्रामपंचायत' : '🏦 बँक'}
                          </span>
                          <span className="font-mono text-[10px] bg-slate-100 text-slate-800 font-bold px-1.5 py-0.2 rounded border border-slate-300">
                            {app.id}
                          </span>
                          <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                            app.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                            app.status === 'approved' ? 'bg-indigo-100 text-indigo-800' :
                            app.status === 'under_review' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {app.status === 'completed' ? 'पूर्ण' : app.status === 'approved' ? 'मंजूर' : app.status === 'under_review' ? 'तपासणीत' : 'प्रलंबित'}
                          </span>
                        </div>

                        {/* Customer details badges */}
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                          {/* Mobile Number Highlighted */}
                          <span className="flex items-center gap-1 text-slate-900 bg-amber-100/80 px-2 py-0.5 rounded font-mono font-bold border border-amber-300">
                            <Phone className="w-3 h-3 text-amber-700" />
                            <span>{app.mobileNumber}</span>
                          </span>

                          {/* Bank Account */}
                          <span className="flex items-center gap-1 text-slate-800 bg-slate-100 px-2 py-0.5 rounded font-mono font-semibold">
                            <CreditCard className="w-3 h-3 text-blue-700" />
                            <span>{app.accountNumber}</span>
                          </span>

                          {/* Service Title */}
                          <span className="text-slate-700 font-medium truncate max-w-[180px]">
                            {app.serviceTitleMr}
                          </span>

                          {/* Receipt Badge */}
                          {app.receiptNumber && (
                            <span className="font-mono text-[10px] bg-emerald-100 text-emerald-900 px-1.5 py-0.2 rounded font-bold">
                              पावती: {app.receiptNumber}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quick action buttons on result card */}
                      <div className="flex items-center gap-1.5 self-end sm:self-center flex-shrink-0">
                        {onOpenPrint && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => handlePrintResult(app, 'letter', e)}
                              className="px-2 py-1 bg-blue-100 hover:bg-blue-700 hover:text-white text-blue-900 text-[11px] font-bold rounded transition"
                              title="अर्ज पत्र प्रिंट"
                            >
                              🖨️ अर्ज
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handlePrintResult(app, 'receipt', e)}
                              className="px-2 py-1 bg-emerald-100 hover:bg-emerald-700 hover:text-white text-emerald-900 text-[11px] font-bold rounded transition"
                              title="पावती प्रिंट"
                            >
                              🧾 पावती
                            </button>
                          </>
                        )}
                        <span className="p-1 text-slate-400 hover:text-blue-700">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer row inside dropdown */}
              {searchResults.length > 0 && (
                <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSearchOpen(false);
                      onTabChange('all');
                    }}
                    className="text-xs text-blue-700 hover:text-blue-900 font-bold inline-flex items-center gap-1"
                  >
                    <span>{isMr ? 'सर्व अर्ज यादीमध्ये पहा' : 'View in Applications list'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Tools: Language Toggle & User Status */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <div className="hidden xl:flex items-center gap-1.5 text-xs text-sky-200 bg-white/5 px-2.5 py-1 rounded-lg border border-white/10">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>संचालक: गणेश हळकुडे</span>
          </div>

          {/* Excel Bulk Upload Button */}
          {onOpenExcelUpload && (
            <button
              type="button"
              onClick={onOpenExcelUpload}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs shadow-xs transition cursor-pointer whitespace-nowrap"
              title="एक्सेल फाईल अपलोड करून ग्राहक माहिती गोळा / आयात करा"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isMr ? '📤 एक्सेल आयात' : 'Excel Import'}</span>
              <span className="sm:hidden">एक्सेल</span>
            </button>
          )}

          {/* Daily JSON Backup Status Button */}
          {onOpenBackupManager && (
            <button
              type="button"
              onClick={onOpenBackupManager}
              className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold shadow-xs transition cursor-pointer whitespace-nowrap border ${
                isBackedUpToday
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-400/40'
                  : 'bg-white/15 hover:bg-white/25 text-white border-amber-300/60'
              }`}
              title={isMr ? 'दैनिक JSON बॅकअप व स्वयंचलित सूचना सेटिंग्ज' : 'Daily JSON Backup & Reminder Settings'}
            >
              <HardDriveDownload className={`w-3.5 h-3.5 ${isBackedUpToday ? 'text-emerald-300' : 'text-amber-300'}`} />
              <span className="hidden md:inline">{isMr ? 'बॅकअप' : 'Backup'}</span>
              {!isBackedUpToday && (
                <span className="w-2 h-2 rounded-full bg-amber-400" aria-hidden="true" />
              )}
            </button>
          )}

          {/* Secret Private Cashbook Button */}
          <button
            type="button"
            onClick={onOpenCashbook}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 bg-amber-400 text-slate-950 hover:bg-amber-300 font-bold rounded-lg text-xs shadow-xs transition cursor-pointer whitespace-nowrap"
            title="संचालक गुप्त हिशोब वही (पिन ने लॉक)"
          >
            <Lock className="w-3.5 h-3.5 text-slate-950" />
            <span className="hidden sm:inline">{isMr ? '🔒 संचालक हिशोब' : '🔒 Cashbook'}</span>
            <span className="sm:hidden">₹</span>
          </button>

          {/* Language Switcher */}
          <button
            type="button"
            onClick={onToggleLang}
            className="flex items-center gap-1 px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold border border-white/20 transition cursor-pointer"
            title="भाषा बदला / Switch Language"
          >
            <Languages className="w-3.5 h-3.5 text-amber-300" />
            <span>{isMr ? 'मराठी' : 'EN'}</span>
          </button>

          {/* Portal Lock / Logout Button */}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-rose-600/90 hover:bg-rose-500 text-white rounded-lg text-xs font-bold border border-rose-400/50 transition cursor-pointer whitespace-nowrap"
              title={
                authenticatedUser
                  ? `${isMr ? 'लॉक / लॉगआउट करा' : 'Lock / Logout'} (${authenticatedUser})`
                  : isMr ? 'लॉक / लॉगआउट करा' : 'Lock / Logout'
              }
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isMr ? 'लॉक करा' : 'Lock'}</span>
            </button>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

      </div>

      {/* Desktop Main Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 hidden lg:flex items-center space-x-1 overflow-x-auto py-1">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                isActive 
                  ? 'bg-amber-400 text-slate-950 shadow-sm' 
                  : 'text-sky-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{isMr ? item.labelMr : item.labelEn}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${item.badgeColor || 'bg-white/20 text-white'}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className={`lg:hidden border-t border-white/10 px-4 py-3 space-y-2 ${isGp ? 'bg-[#043327]' : 'bg-[#001f3f]'}`}>
          {/* Mobile 2 Main Menus (Bank vs Gram Panchayat) */}
          <div className="grid grid-cols-2 gap-2 bg-black/40 p-1.5 rounded-xl border border-white/20 mb-2">
            <button
              type="button"
              onClick={() => {
                onSectorChange?.('bank');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                !isGp ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Landmark className="w-3.5 h-3.5 text-amber-300" />
              <span>बँक सेवा ({bankAppsCount})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSectorChange?.('grampanchayat');
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                isGp ? 'bg-emerald-600 text-white shadow' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-amber-300" />
              <span>ग्रामपंचायत ({gpAppsCount})</span>
            </button>
          </div>

          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-bold transition ${
                  isActive 
                    ? 'bg-amber-400 text-slate-950' 
                    : 'text-sky-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{isMr ? item.labelMr : item.labelEn}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.badgeColor || 'bg-white/20 text-white'}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-2 border-t border-white/10 mt-2 space-y-2">
            {onOpenExcelUpload && (
              <button
                type="button"
                onClick={() => {
                  onOpenExcelUpload();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-bold bg-emerald-600 text-white transition"
              >
                <div className="flex items-center gap-2">
                  <Upload className="w-4 h-4 text-white" />
                  <span>{isMr ? '📤 एक्सेल फाईल अपलोड (ग्राहक आयात)' : '📤 Import Excel Customers'}</span>
                </div>
                <span className="text-[10px] bg-emerald-800 text-emerald-100 px-1.5 py-0.5 rounded font-mono">
                  XLSX
                </span>
              </button>
            )}

            {onOpenBackupManager && (
              <button
                type="button"
                onClick={() => {
                  onOpenBackupManager();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-bold bg-sky-700 text-white transition"
              >
                <div className="flex items-center gap-2">
                  <HardDriveDownload className="w-4 h-4 text-amber-300" />
                  <span>{isMr ? '💾 दैनिक JSON बॅकअप व्यवस्थापक' : '💾 Daily JSON Backup Manager'}</span>
                </div>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${isBackedUpToday ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-slate-950'}`}>
                  {isBackedUpToday ? 'OK' : 'DUE'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onOpenCashbook();
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition"
            >
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-950" />
                <span>{isMr ? '🔒 संचालक गुप्त हिशोब (₹)' : '🔒 Private Cashbook'}</span>
              </div>
              <span className="text-[10px] bg-slate-900 text-amber-300 px-1.5 py-0.5 rounded font-mono">
                PIN
              </span>
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <LogOut className="w-4 h-4 text-white" />
                  <span>{isMr ? 'बँकिंग सेवा लॉक / लॉगआउट करा' : 'Lock / Sign Out'}</span>
                </div>
                {authenticatedUser && (
                  <span className="text-[10px] font-mono bg-black/25 px-1.5 py-0.5 rounded">
                    {authenticatedUser}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
