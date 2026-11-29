import React, { useState, useMemo } from 'react';
import { BankingApplication, ApplicationStatus, ServiceCategory, ServiceSector } from '../types/banking';
import { BANKING_SERVICES, GRAMPANCHAYAT_SERVICES } from '../data/services';
import { getStatusBadgeInfo, maskAccountNumber, exportApplicationsToCSV } from '../utils/bankingUtils';
import { 
  Search, Filter, Printer, Download, Eye, EyeOff, 
  ChevronDown, CheckCircle, Clock, AlertTriangle, RefreshCw, PlusCircle, Receipt, Upload,
  Landmark, Building2
} from 'lucide-react';

interface ApplicationsTableViewProps {
  applications: BankingApplication[];
  initialStatusFilter?: ApplicationStatus | 'all';
  onSelectApplication: (app: BankingApplication) => void;
  onOpenPrint: (app: BankingApplication, mode?: 'letter' | 'receipt' | 'drd_certificate') => void;
  onOpenNewForm: () => void;
  onOpenExcelUpload?: () => void;
  lang?: 'mr' | 'en';
  activeSector?: ServiceSector;
}

export const ApplicationsTableView: React.FC<ApplicationsTableViewProps> = ({
  applications,
  initialStatusFilter = 'all',
  onSelectApplication,
  onOpenPrint,
  onOpenNewForm,
  onOpenExcelUpload,
  lang = 'mr',
  activeSector = 'bank'
}) => {
  const isMr = lang === 'mr';
  const isGp = activeSector === 'grampanchayat';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all'>(initialStatusFilter);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showFullAccount, setShowFullAccount] = useState(false);

  // Filter applications by active sector first
  const sectorApps = useMemo(() => {
    return applications.filter(app => {
      if (activeSector) {
        return (app.sector || 'bank') === activeSector;
      }
      return true;
    });
  }, [applications, activeSector]);

  // Filtered List based on sectorApps
  const filteredApps = useMemo(() => {
    return sectorApps.filter(app => {
      // Status filter
      if (statusFilter !== 'all' && app.status !== statusFilter) {
        return false;
      }

      // Category filter
      if (categoryFilter !== 'all' && app.serviceCategory !== categoryFilter) {
        return false;
      }

      // Search query (App ID, applicant name, mobile, account number, service title, property, GP)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesId = app.id.toLowerCase().includes(q);
        const matchesName = app.applicantName.toLowerCase().includes(q);
        const matchesMobile = app.mobileNumber.includes(q);
        const matchesAcc = app.accountNumber.includes(q);
        const matchesGp = (app.gramPanchayatName || '').toLowerCase().includes(q);
        const matchesProp = (app.propertyNumber || '').toLowerCase().includes(q);
        const matchesWard = (app.wardNumber || '').toLowerCase().includes(q);
        const matchesService = app.serviceTitleMr.toLowerCase().includes(q) || app.serviceTitleEn.toLowerCase().includes(q);
        return matchesId || matchesName || matchesMobile || matchesAcc || matchesGp || matchesProp || matchesWard || matchesService;
      }

      return true;
    });
  }, [sectorApps, statusFilter, categoryFilter, searchQuery]);

  // Counts for tabs
  const pendingCount = sectorApps.filter(a => a.status === 'pending').length;
  const underReviewCount = sectorApps.filter(a => a.status === 'under_review').length;
  const approvedCount = sectorApps.filter(a => a.status === 'approved').length;
  const completedCount = sectorApps.filter(a => a.status === 'completed').length;

  const handleExportCSV = () => {
    const filename = `SBI_Tuljapur_Banking_Apps_${statusFilter}_${new Date().toISOString().slice(0, 10)}.csv`;
    exportApplicationsToCSV(filteredApps, filename);
  };

  return (
    <div className="space-y-4">
      
      {/* Top Filter & Search Card */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        
        {/* Status Tab Pills */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
          {[
            { id: 'all', labelMr: isGp ? 'सर्व दाखले व अर्ज' : 'सर्व अर्ज', labelEn: isGp ? 'All Records' : 'All Applications', count: sectorApps.length },
            { id: 'pending', labelMr: isGp ? 'प्रलंबित दाखले' : 'प्रलंबित अर्ज', labelEn: 'Pending', count: pendingCount, color: 'text-amber-700 bg-amber-50' },
            { id: 'under_review', labelMr: 'तपासणीत', labelEn: 'In Review', count: underReviewCount, color: 'text-blue-700 bg-blue-50' },
            { id: 'approved', labelMr: isGp ? 'मंजूर दाखले' : 'मंजूर अर्ज', labelEn: 'Approved', count: approvedCount, color: 'text-indigo-700 bg-indigo-50' },
            { id: 'completed', labelMr: isGp ? 'पूर्ण झालेले दाखले' : 'पूर्ण झालेले अर्ज', labelEn: 'Completed', count: completedCount, color: 'text-emerald-700 bg-emerald-50' }
          ].map(tab => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  isActive 
                    ? (isGp ? 'bg-emerald-700 text-white shadow-sm' : 'bg-blue-700 text-white shadow-sm')
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{isMr ? tab.labelMr : tab.labelEn}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search bar & Dropdowns */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isGp
                  ? (isMr ? 'दाखला क्र. (उदा. GP-2026-0001), नाव, मोबाईल, किंवा मिळकत क्र. शोधा...' : 'Search by GP ID, Name, Mobile, Property No...')
                  : (isMr ? 'अर्ज क्र. (उदा. SSBP-2026-0042), नाव, मोबाईल, किंवा खाते क्र. शोधा...' : 'Search by App ID, Name, Mobile, A/C number...')
              }
              className={`w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:bg-white ${
                isGp ? 'focus:ring-emerald-600' : 'focus:ring-blue-600'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ×
              </button>
            )}
          </div>

          {/* Category Dropdown Filter */}
          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 ${
                isGp ? 'focus:ring-emerald-600' : 'focus:ring-blue-600'
              }`}
            >
              <option value="all">{isMr ? 'सर्व वर्गवारी (All Categories)' : 'All Categories'}</option>
              {isGp ? (
                <>
                  <option value="gp_certificates">{isMr ? 'नागरी दाखले व प्रमाणपत्रे' : 'Civil Certificates'}</option>
                  <option value="gp_tax">{isMr ? 'घरफाळा व कर सेवा' : 'Property & Taxes'}</option>
                  <option value="gp_welfare">{isMr ? 'कल्याणकारी योजना' : 'Welfare Schemes'}</option>
                  <option value="gp_permissions">{isMr ? 'बांधकाम व परवानग्या' : 'Permissions & NOC'}</option>
                  <option value="gp_grievance">{isMr ? 'नागरी तक्रार निवारण' : 'Civic Grievance'}</option>
                </>
              ) : (
                <>
                  <option value="account">{isMr ? 'खातेविषयक सेवा' : 'Account Services'}</option>
                  <option value="card_cheque">{isMr ? 'कार्ड व चेक सेवा' : 'Card & Cheque'}</option>
                  <option value="digital">{isMr ? 'डिजिटल बँकिंग' : 'Digital Banking'}</option>
                  <option value="grievance">{isMr ? 'तक्रार निवारण' : 'Grievance'}</option>
                </>
              )}
            </select>

            {/* Export CSV / Excel */}
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              title="Excel (CSV) डाउनलोड करा"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel</span>
            </button>

            {/* Excel Upload / Bulk Customer Import */}
            {onOpenExcelUpload && (
              <button
                type="button"
                onClick={onOpenExcelUpload}
                className="px-3 py-2 bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                title="एक्सेल फाईल अपलोड करून ग्राहक माहिती गोळा / आयात करा"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isMr ? 'एक्सेल आयात' : 'Import Excel'}</span>
              </button>
            )}

            {/* New Application Button */}
            <button
              type="button"
              onClick={onOpenNewForm}
              className={`px-3.5 py-2 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition cursor-pointer ${
                isGp ? 'bg-emerald-700 hover:bg-emerald-600' : 'bg-blue-700 hover:bg-blue-600'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{isGp ? (isMr ? 'नवीन दाखला' : 'New Certificate') : (isMr ? 'नवीन अर्ज' : 'New Form')}</span>
            </button>
          </div>

        </div>

      </div>

      {/* Applications Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className={`text-white font-bold ${isGp ? 'bg-[#064e3b]' : 'bg-[#002a54]'}`}>
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">{isMr ? (isGp ? 'दाखला / अर्ज क्र.' : 'अर्ज क्रमांक') : 'App ID'}</th>
                <th className="px-4 py-3.5">{isMr ? 'अर्जदाराचे नाव व पत्ता' : 'Applicant Name & Address'}</th>
                <th className="px-4 py-3.5">{isMr ? (isGp ? 'दाखल्याचा प्रकार' : 'बँकिंग सेवा व प्रकार') : 'Service Type'}</th>
                <th className="px-4 py-3.5">{isMr ? (isGp ? 'ग्रामपंचायत व मिळकत क्र.' : 'खाते क्रमांक') : (isGp ? 'GP / Property' : 'Account Number')}</th>
                <th className="px-4 py-3.5 whitespace-nowrap">{isMr ? 'तारीख' : 'Date'}</th>
                <th className="px-4 py-3.5">{isMr ? 'सध्याची स्थिती' : 'Status'}</th>
                <th className="px-4 py-3.5 text-right whitespace-nowrap">{isMr ? 'कृती / A4 प्रिंट' : 'Actions / Print'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {filteredApps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <div className="max-w-sm mx-auto space-y-2">
                      <div className="p-3 bg-slate-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto text-slate-400">
                        <Search className="w-6 h-6" />
                      </div>
                      <p className="font-bold text-slate-700">
                        {isMr ? 'कोणतेही अर्ज सापडले नाहीत.' : 'No applications found.'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {isMr ? 'शोध शब्द तपासा किंवा नवीन अर्ज दाखल करा.' : 'Try a different filter or create a new application.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredApps.map(app => {
                  const badge = getStatusBadgeInfo(app.status, isMr);
                  const isUrgent = app.priority === 'urgent';
                  return (
                    <tr 
                      key={app.id} 
                      className={`hover:bg-blue-50/50 transition cursor-pointer ${isUrgent ? 'bg-rose-50/20' : ''}`}
                    >
                      {/* App ID */}
                      <td 
                        onClick={() => onSelectApplication(app)}
                        className="px-4 py-3.5 font-mono font-bold text-blue-900 whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>{app.id}</span>
                          {isUrgent && (
                            <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" title="तातडीचा अर्ज"></span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-sans">
                          {app.operatorCode}
                        </div>
                      </td>

                      {/* Applicant Name & Address */}
                      <td 
                        onClick={() => onSelectApplication(app)}
                        className="px-4 py-3.5 max-w-xs"
                      >
                        <div className="font-bold text-slate-900">{app.applicantName}</div>
                        <div className="text-[11px] text-slate-500 truncate">{app.guardianName}</div>
                        <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                          <span>मो: {app.mobileNumber}</span>
                        </div>
                      </td>

                      {/* Service Type */}
                      <td 
                        onClick={() => onSelectApplication(app)}
                        className="px-4 py-3.5"
                      >
                        <div className="font-semibold text-slate-900">{app.serviceTitleMr}</div>
                        <span className={`inline-block text-[10px] font-medium px-1.5 py-0.2 rounded mt-0.5 ${
                          app.serviceCategory === 'account' ? 'bg-blue-100 text-blue-800' :
                          app.serviceCategory === 'card_cheque' ? 'bg-purple-100 text-purple-800' :
                          app.serviceCategory === 'digital' ? 'bg-cyan-100 text-cyan-800' :
                          app.serviceCategory === 'gp_certificates' ? 'bg-emerald-100 text-emerald-900' :
                          app.serviceCategory === 'gp_tax' ? 'bg-amber-100 text-amber-900' :
                          app.serviceCategory === 'gp_welfare' ? 'bg-teal-100 text-teal-900' :
                          app.serviceCategory === 'gp_permissions' ? 'bg-indigo-100 text-indigo-900' :
                          'bg-rose-100 text-rose-800'
                        }`}>
                          {app.categoryNameMr}
                        </span>
                      </td>

                      {/* Account Number or Gram Panchayat Details */}
                      <td 
                        onClick={() => onSelectApplication(app)}
                        className="px-4 py-3.5 text-slate-800"
                      >
                        {isGp ? (
                          <div>
                            <div className="font-bold text-emerald-950">{app.gramPanchayatName || 'तुळजापूर'}</div>
                            {app.propertyNumber && <div className="text-[11px] text-slate-700 font-mono">मिळकत क्र.: {app.propertyNumber}</div>}
                            {app.wardNumber && <div className="text-[10px] text-slate-400 font-sans">वॉर्ड क्र.: {app.wardNumber}</div>}
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-blue-900 font-mono">{app.accountNumber}</div>
                            <div className="text-[10px] text-slate-400 font-sans">तुळजापूर शाखा</div>
                          </div>
                        )}
                      </td>

                      {/* Date */}
                      <td 
                        onClick={() => onSelectApplication(app)}
                        className="px-4 py-3.5 text-slate-600 whitespace-nowrap text-[11px]"
                      >
                        {app.formattedDateMr.split(',')[0]}
                        <div className="text-[10px] text-slate-400">
                          {app.formattedDateMr.split(',')[1] || ''}
                        </div>
                      </td>

                      {/* Status & Receipt */}
                      <td 
                        onClick={() => onSelectApplication(app)}
                        className="px-4 py-3.5 whitespace-nowrap"
                      >
                        <span className={`px-2.5 py-1 rounded-full font-bold text-[11px] border ${badge.bg}`}>
                          {badge.label}
                        </span>
                        <div className="mt-1">
                          {app.receiptNumber ? (
                            <span className="text-[10px] font-mono text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-1.5 py-0.5 rounded font-bold" title="पावती शुल्क हिशोबात जमा">
                              पावती: {app.receiptNumber} (₹१०)
                            </span>
                          ) : (
                            <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-medium">
                              {isMr ? 'पावती बाकी' : 'No Receipt'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Action buttons */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1.5">
                        {(app.serviceId === 'gp_bpl_certificate' || app.certificateType?.includes('DRD')) && (
                          <button
                            type="button"
                            onClick={() => onOpenPrint(app, 'drd_certificate')}
                            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg border border-amber-600 text-xs shadow-xs transition cursor-pointer"
                            title="अधिकृत DRD दारिद्र्य रेषेखालील दाखला (PDF नमुना) प्रिंट करा"
                          >
                            <span className="flex items-center gap-1">
                              <Printer className="w-3.5 h-3.5" />
                              <span>{isMr ? '📜 DRD दाखला' : 'DRD Cert'}</span>
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenPrint(app, 'letter')}
                          className="px-2.5 py-1 bg-blue-50 text-blue-800 hover:bg-blue-600 hover:text-white rounded-lg border border-blue-200 text-xs font-semibold transition cursor-pointer"
                          title="A4 अर्ज पत्र प्रिंट व PDF डाउनलोड"
                        >
                          <span className="flex items-center gap-1">
                            <Printer className="w-3.5 h-3.5" />
                            <span>{isMr ? 'अर्ज प्रिंट' : 'Print'}</span>
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenPrint(app, 'receipt')}
                          className="px-2.5 py-1 bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white rounded-lg border border-emerald-200 text-xs font-semibold transition cursor-pointer"
                          title="ग्राहक पोच पावती प्रिंट व डाउनलोड"
                        >
                          <span className="flex items-center gap-1">
                            <Receipt className="w-3.5 h-3.5" />
                            <span>{isMr ? 'पावती' : 'Receipt'}</span>
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectApplication(app)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                        >
                          {isMr ? 'तपशील' : 'View'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Summary Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-500">
          <div>
            {isMr ? 'दाखवलेले अर्ज:' : 'Showing:'} <span className="font-bold text-slate-800">{filteredApps.length}</span> / {applications.length} एकूण
          </div>
          <div className="flex items-center gap-3">
            <span>स्टेट बँक ऑफ इंडिया तुळजापूर शाखा (00492)</span>
          </div>
        </div>

      </div>

    </div>
  );
};
