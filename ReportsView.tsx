import React, { useState, useMemo, useRef } from 'react';
import { BankingApplication, ServiceSector } from '../types/banking';
import { BANKING_SERVICES } from '../data/services';
import { exportApplicationsToCSV } from '../utils/bankingUtils';
import { 
  FileSpreadsheet, Printer, Calendar, Filter, 
  TrendingUp, CheckCircle, Clock, AlertTriangle, Download, FileText, ChevronRight,
  Search, Receipt, Sparkles, Loader2, CheckCircle2, Upload, Landmark, Building2
} from 'lucide-react';
import { exportElementToA4Pdf, tryNativePrintDialog } from '../utils/printHelper';

interface ReportsViewProps {
  applications: BankingApplication[];
  onOpenPrint: (app: BankingApplication, mode?: 'letter' | 'receipt') => void;
  onOpenExcelUpload?: () => void;
  lang?: 'mr' | 'en';
  activeSector?: ServiceSector;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  applications,
  onOpenPrint,
  onOpenExcelUpload,
  lang = 'mr',
  activeSector = 'bank'
}) => {
  const isMr = lang === 'mr';
  const isGp = activeSector === 'grampanchayat';

  // Sector filtered applications
  const sectorApps = useMemo(() => {
    return applications.filter(app => {
      if (activeSector) {
        return (app.sector || 'bank') === activeSector;
      }
      return true;
    });
  }, [applications, activeSector]);

  // Sub-tabs: Print Center vs Official Reports
  const [activeTab, setActiveTab] = useState<'print_center' | 'reports'>('print_center');

  // Search & Filter state for Print Center
  const [searchQuery, setSearchQuery] = useState('');
  const [filterReceiptStatus, setFilterReceiptStatus] = useState<'all' | 'with_receipt' | 'no_receipt'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Report Date/Month Filter state
  const [reportType, setReportType] = useState<'daily' | 'monthly' | 'custom'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [selectedMonth, setSelectedMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));

  // Report Print / PDF generation state
  const reportRef = useRef<HTMLDivElement>(null);
  const [isExportingReportPDF, setIsExportingReportPDF] = useState(false);
  const [printFeedback, setPrintFeedback] = useState<string | null>(null);

  // Filtered applications for Print Center
  const printCenterApplications = useMemo(() => {
    return sectorApps.filter(app => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        app.id.toLowerCase().includes(q) ||
        app.applicantName.toLowerCase().includes(q) ||
        app.guardianName.toLowerCase().includes(q) ||
        app.accountNumber.includes(q) ||
        app.mobileNumber.includes(q) ||
        (app.gramPanchayatName && app.gramPanchayatName.toLowerCase().includes(q)) ||
        (app.propertyNumber && app.propertyNumber.toLowerCase().includes(q)) ||
        app.serviceTitleMr.toLowerCase().includes(q) ||
        (app.receiptNumber && app.receiptNumber.toLowerCase().includes(q));

      const matchesReceipt = 
        filterReceiptStatus === 'all' ? true :
        filterReceiptStatus === 'with_receipt' ? !!app.receiptNumber :
        !app.receiptNumber;

      const matchesCat = filterCategory === 'all' ? true : app.serviceCategory === filterCategory;

      return matchesSearch && matchesReceipt && matchesCat;
    });
  }, [sectorApps, searchQuery, filterReceiptStatus, filterCategory]);

  // Filtered applications for Period Report
  const reportApplications = useMemo(() => {
    return sectorApps.filter(app => {
      const appDateStr = app.applicationDate;
      if (reportType === 'daily') {
        return appDateStr.startsWith(selectedDate);
      } else if (reportType === 'monthly') {
        return appDateStr.startsWith(selectedMonth);
      }
      return true;
    });
  }, [sectorApps, reportType, selectedDate, selectedMonth]);

  // Aggregate stats
  const totalInPeriod = reportApplications.length;
  const pendingCount = reportApplications.filter(a => a.status === 'pending').length;
  const approvedCount = reportApplications.filter(a => a.status === 'approved').length;
  const completedCount = reportApplications.filter(a => a.status === 'completed').length;
  const grievanceCount = reportApplications.filter(a => a.serviceCategory === 'grievance' || a.serviceCategory === 'gp_grievance').length;
  const receiptsIssuedCount = reportApplications.filter(a => !!a.receiptNumber).length;
  const totalFeeCollected = receiptsIssuedCount * 10;

  // Breakdown by Service Category
  const categoryBreakdown = useMemo(() => {
    const cats: Record<string, { count: number; nameMr: string }> = isGp ? {
      gp_certificates: { count: 0, nameMr: 'नागरी दाखले' },
      gp_tax: { count: 0, nameMr: 'घरफाळा व कर' },
      gp_welfare: { count: 0, nameMr: 'कल्याणकारी योजना' },
      gp_permissions: { count: 0, nameMr: 'बांधकाम व परवानग्या' },
      gp_grievance: { count: 0, nameMr: 'नागरी तक्रार' }
    } : {
      account: { count: 0, nameMr: 'खातेविषयक सेवा' },
      card_cheque: { count: 0, nameMr: 'कार्ड व चेक सेवा' },
      digital: { count: 0, nameMr: 'डिजिटल बँकिंग सेवा' },
      grievance: { count: 0, nameMr: 'तक्रार निवारण' }
    };

    reportApplications.forEach(a => {
      if (cats[a.serviceCategory]) {
        cats[a.serviceCategory].count += 1;
      }
    });

    return cats;
  }, [reportApplications, isGp]);

  const handleDownloadExcel = () => {
    const label = reportType === 'daily' ? `Dainik_${selectedDate}` : `Masik_${selectedMonth}`;
    const filename = `SBI_Tuljapur_Banking_Report_${label}.csv`;
    exportApplicationsToCSV(reportApplications, filename);
  };

  const handlePrintOrDownloadReport = async () => {
    // 1. Try native print dialog when not blocked by iframe
    tryNativePrintDialog();

    // 2. Generate and download clean A4 Report PDF
    if (!reportRef.current) return;
    setIsExportingReportPDF(true);
    try {
      const filename = `SBI_Tuljapur_Ahwal_${reportType === 'daily' ? selectedDate : selectedMonth}.pdf`;
      await exportElementToA4Pdf(reportRef.current, filename, { multiPage: true });
      setPrintFeedback(isMr ? '✓ अहवाल PDF यशस्वीरित्या डाऊनलोड झाला!' : 'Report PDF downloaded!');
      setTimeout(() => setPrintFeedback(null), 3500);
    } catch (err) {
      console.error('Report PDF generation error:', err);
    } finally {
      setIsExportingReportPDF(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header & Sub-Tab Switcher */}
      <div className="no-print bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <Printer className="w-5 h-5 text-blue-700" />
              <span>{isMr ? 'रिपोर्ट व प्रिंट केंद्र (Reports & Print Center)' : 'Reports & Print Center'}</span>
            </h2>
            <p className="text-xs text-slate-500">
              {isMr 
                ? 'येथून सर्व अर्ज पत्र, ग्राहक पोच पावत्या थेट A4 प्रिंट करा किंवा अहवाल डाऊनलोड करा' 
                : 'Print applications, receipts and generate period reports'}
            </p>
          </div>

          {/* Quick Sub-tab Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('print_center')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer ${
                activeTab === 'print_center' 
                  ? 'bg-blue-700 text-white shadow-xs' 
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Printer className="w-4 h-4" />
              <span>{isMr ? '🖨️ अर्ज व पावती प्रिंट' : 'Print Applications'}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${activeTab === 'print_center' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                {applications.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer ${
                activeTab === 'reports' 
                  ? 'bg-blue-700 text-white shadow-xs' 
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isMr ? '📊 दैनिक/मासिक अहवाल' : 'Period Reports'}</span>
            </button>
          </div>
        </div>

        {/* Action feedback toast */}
        {printFeedback && (
          <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{printFeedback}</span>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 1: 🖨️ अर्ज व पावती प्रिंट केंद्र (Print Applications & Receipts) */}
      {/* ========================================================================= */}
      {activeTab === 'print_center' && (
        <div className="space-y-4">
          
          {/* Search & Filters */}
          <div className="no-print bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isMr ? 'नाव, खाते क्र., मोबाईल किंवा पावती क्र. ने शोधा...' : 'Search by name, account, mobile, receipt...'}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Quick Filters */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto text-xs">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setFilterReceiptStatus('all')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${filterReceiptStatus === 'all' ? 'bg-white text-slate-900 font-bold shadow-xs' : 'text-slate-600'}`}
                >
                  {isMr ? 'सर्व अर्ज' : 'All'}
                </button>
                <button
                  type="button"
                  onClick={() => setFilterReceiptStatus('with_receipt')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${filterReceiptStatus === 'with_receipt' ? 'bg-emerald-600 text-white font-bold shadow-xs' : 'text-slate-600'}`}
                >
                  {isMr ? 'पावती तयार (₹१०)' : 'With Receipt'}
                </button>
                <button
                  type="button"
                  onClick={() => setFilterReceiptStatus('no_receipt')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${filterReceiptStatus === 'no_receipt' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'text-slate-600'}`}
                >
                  {isMr ? 'पावती प्रलंबित' : 'Pending Receipt'}
                </button>
              </div>

              {/* Service Category dropdown */}
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">{isMr ? 'सर्व सेवा प्रकार' : 'All Categories'}</option>
                <option value="account">{isMr ? 'खातेविषयक सेवा' : 'Account'}</option>
                <option value="card_cheque">{isMr ? 'कार्ड व चेक सेवा' : 'Cards/Cheques'}</option>
                <option value="digital">{isMr ? 'डिजिटल बँकिंग' : 'Digital'}</option>
                <option value="grievance">{isMr ? 'तक्रार निवारण' : 'Grievance'}</option>
              </select>

              {/* Excel Bulk Upload Button */}
              {onOpenExcelUpload && (
                <button
                  type="button"
                  onClick={onOpenExcelUpload}
                  className="flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
                  title="एक्सेल फाईल अपलोड करून ग्राहक माहिती गोळा / आयात करा"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isMr ? 'एक्सेल अपलोड' : 'Upload Excel'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Applications Print Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-blue-700" />
                <span className="text-xs font-bold text-slate-800">
                  {isMr ? 'अर्ज व पावती छपाई यादी' : 'Applications & Receipts Print Queue'}
                </span>
                <span className="text-[10px] bg-blue-100 text-blue-900 font-bold px-2 py-0.5 rounded-full font-mono">
                  {printCenterApplications.length} {isMr ? 'नोंदी' : 'items'}
                </span>
              </div>
              <span className="text-[11px] text-slate-500">
                {isMr ? 'थेट प्रिंट करण्यासाठी समोरील बटनावर क्लिक करा' : 'Click buttons to print letter or receipt'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-3 py-3">अर्ज क्र.</th>
                    <th className="px-3 py-3">अर्जदाराचे नाव</th>
                    <th className="px-3 py-3">बँक खाते क्रमांक</th>
                    <th className="px-3 py-3">बँकिंग सेवा</th>
                    <th className="px-3 py-3">पावती क्रमांक</th>
                    <th className="px-3 py-3 text-right">छपाई पर्याय (Print Actions)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {printCenterApplications.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                        <p className="font-semibold text-sm">{isMr ? 'कोणतेही अर्ज आढळले नाहीत' : 'No applications found'}</p>
                        <p className="text-xs text-slate-400 mt-1">{isMr ? 'शोध निकष बदलून पुन्हा तपासा.' : 'Try adjusting search or filters.'}</p>
                      </td>
                    </tr>
                  ) : (
                    printCenterApplications.map((app) => (
                      <tr key={app.id} className="hover:bg-blue-50/40 transition">
                        {/* Application ID */}
                        <td className="px-3 py-3 font-mono font-bold text-blue-900 whitespace-nowrap">
                          {app.id}
                          <div className="text-[10px] text-slate-400 font-sans font-normal">
                            {app.formattedDateMr.split(',')[0]}
                          </div>
                        </td>

                        {/* Applicant Name & Guardian */}
                        <td className="px-3 py-3">
                          <div className="font-bold text-slate-900">{app.applicantName}</div>
                          <div className="text-[11px] text-slate-500">वडील/पती: {app.guardianName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">मो: {app.mobileNumber}</div>
                        </td>

                        {/* Full Bank Account Number */}
                        <td className="px-3 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {app.accountNumber}
                          <div className="text-[10px] text-slate-500 font-sans font-normal">
                            {app.branchName.split('(')[0]}
                          </div>
                        </td>

                        {/* Banking Service */}
                        <td className="px-3 py-3">
                          <div className="font-semibold text-slate-900">{app.serviceTitleMr}</div>
                          <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold mt-0.5 ${
                            app.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                            app.status === 'approved' ? 'bg-indigo-100 text-indigo-800' :
                            app.status === 'under_review' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {app.status === 'completed' ? 'पूर्ण' : app.status === 'approved' ? 'मंजूर' : app.status === 'under_review' ? 'तपासणीत' : 'प्रलंबित'}
                          </span>
                        </td>

                        {/* Receipt Details */}
                        <td className="px-3 py-3 whitespace-nowrap">
                          {app.receiptNumber ? (
                            <div>
                              <span className="font-mono font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded text-[11px] block w-fit">
                                {app.receiptNumber}
                              </span>
                              <span className="text-[10px] text-emerald-700 font-semibold block mt-0.5">
                                ✓ रु. १०/- रोख जमा
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded inline-block font-medium">
                              ⚠️ पावती प्रलंबित
                            </span>
                          )}
                        </td>

                        {/* Direct Print Actions */}
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Print Application Letter */}
                            <button
                              type="button"
                              onClick={() => onOpenPrint(app, 'letter')}
                              className="flex items-center gap-1 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white font-bold rounded-lg shadow-xs transition cursor-pointer text-xs"
                              title="A4 अर्ज पत्र प्रिंट व डाउनलोड"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>{isMr ? '🖨️ अर्ज प्रिंट' : 'Print Letter'}</span>
                            </button>

                            {/* Print Customer Receipt */}
                            <button
                              type="button"
                              onClick={() => onOpenPrint(app, 'receipt')}
                              className="flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg shadow-xs transition cursor-pointer text-xs"
                              title="ग्राहक पोच पावती प्रिंट व डाउनलोड"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>{isMr ? '🧾 पावती प्रिंट' : 'Print Receipt'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: 📊 दैनिक व मासिक बँकिंग अहवाल (Daily & Monthly Reports & Excel) */}
      {/* ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          
          {/* Controls Card for Reports */}
          <div className="no-print bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  <span>{isMr ? 'बँकिंग कामकाज अहवाल कालावधी निवडा' : 'Select Report Period'}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {isMr ? 'दैनिक व मासिक अहवाल Excel (CSV) डाऊनलोड किंवा A4 अहवाल प्रिंट करा' : 'Download CSV or print official A4 report'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onOpenExcelUpload && (
                  <button
                    type="button"
                    onClick={onOpenExcelUpload}
                    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
                    title="एक्सेल फाईल अपलोड करून ग्राहक माहिती आयात करा"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{isMr ? 'एक्सेल अपलोड (आयात)' : 'Upload Excel'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{isMr ? 'Excel डाऊनलोड (CSV)' : 'Download Excel'}</span>
                </button>

                <button
                  type="button"
                  disabled={isExportingReportPDF}
                  onClick={handlePrintOrDownloadReport}
                  className="flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-600 disabled:bg-blue-900 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
                >
                  {isExportingReportPDF ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isMr ? 'PDF तयार होत आहे...' : 'Generating...'}</span>
                    </>
                  ) : (
                    <>
                      <Printer className="w-4 h-4" />
                      <span>{isMr ? 'अहवाल प्रिंट / PDF' : 'Print / PDF Report'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Date Selector Row */}
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setReportType('daily')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${reportType === 'daily' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  {isMr ? 'दैनिक अहवाल (Daily)' : 'Daily Report'}
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('monthly')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${reportType === 'monthly' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  {isMr ? 'मासिक अहवाल (Monthly)' : 'Monthly Report'}
                </button>
              </div>

              {reportType === 'daily' && (
                <div className="flex items-center gap-2">
                  <label className="font-semibold text-slate-600">{isMr ? 'दिनांक निवडा:' : 'Select Date:'}</label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}

              {reportType === 'monthly' && (
                <div className="flex items-center gap-2">
                  <label className="font-semibold text-slate-600">{isMr ? 'महिना निवडा:' : 'Select Month:'}</label>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Printable Report Document Card */}
          <div 
            ref={reportRef}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
          >
            {/* Report Official Header */}
            <div className="border-b-2 border-[#002a54] pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#002a54] text-white flex items-center justify-center font-bold text-xs border-2 border-[#00a4e4]">
                  SBI
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-[#002a54]">
                    {isMr ? 'स्टेट बँक ऑफ इंडिया - तुळजापूर शाखा (00492)' : 'State Bank of India - Tuljapur Branch'}
                  </h1>
                  <p className="text-xs font-bold text-slate-600">
                    {isMr ? 'स्वामी समर्थ बँकिंग पॉईंट • अधिकृत बँकिंग सेवा व अर्ज अहवाल' : 'Swami Samarth Banking Point • Official Banking Report'}
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right text-xs">
                <div className="inline-block bg-blue-50 border border-blue-200 px-3 py-1 rounded font-bold text-blue-900">
                  {reportType === 'daily' 
                    ? (isMr ? `दैनिक अहवाल: ${selectedDate}` : `Daily Report: ${selectedDate}`)
                    : (isMr ? `मासिक अहवाल: ${selectedMonth}` : `Monthly Report: ${selectedMonth}`)}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">अहवाल तयार वेळ: {new Date().toLocaleString('mr-IN')}</p>
              </div>
            </div>

            {/* Summary Metrics for Report */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-500">{isMr ? 'एकूण अर्ज' : 'Total Apps'}</span>
                <div className="text-xl font-bold text-slate-900 mt-0.5">{totalInPeriod}</div>
              </div>
              <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-200">
                <span className="text-[11px] font-semibold text-amber-800">{isMr ? 'प्रलंबित अर्ज' : 'Pending'}</span>
                <div className="text-xl font-bold text-amber-900 mt-0.5">{pendingCount}</div>
              </div>
              <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-200">
                <span className="text-[11px] font-semibold text-blue-800">{isMr ? 'मंजूर अर्ज' : 'Approved'}</span>
                <div className="text-xl font-bold text-blue-900 mt-0.5">{approvedCount}</div>
              </div>
              <div className="bg-emerald-50/50 p-3 rounded-xl border border-emerald-200">
                <span className="text-[11px] font-semibold text-emerald-800">{isMr ? 'पूर्ण झालेले' : 'Completed'}</span>
                <div className="text-xl font-bold text-emerald-900 mt-0.5">{completedCount}</div>
              </div>
              <div className="bg-rose-50/50 p-3 rounded-xl border border-rose-200">
                <span className="text-[11px] font-semibold text-rose-800">{isMr ? 'तक्रारी नोंद' : 'Grievances'}</span>
                <div className="text-xl font-bold text-rose-900 mt-0.5">{grievanceCount}</div>
              </div>
              <div className="bg-teal-50/70 p-3 rounded-xl border border-teal-300">
                <span className="text-[11px] font-semibold text-teal-800">{isMr ? 'पावती शुल्क (₹१०)' : 'Fee Collected'}</span>
                <div className="text-xl font-extrabold text-teal-950 mt-0.5">₹{totalFeeCollected}</div>
              </div>
            </div>

            {/* Category Breakdown Table */}
            <div>
              <h3 className="text-xs font-bold text-slate-800 mb-2">
                {isMr ? '१. बँकिंग सेवा प्रकारानुसार वर्गीकरण:' : '1. Category-wise Distribution:'}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(categoryBreakdown).map(([catKey, data]) => (
                  <div key={catKey} className="p-3 rounded-lg border border-slate-200 bg-white">
                    <span className="text-[11px] font-medium text-slate-500">{data.nameMr}</span>
                    <div className="text-lg font-bold text-[#002a54] mt-0.5">{data.count} {isMr ? 'अर्ज' : 'apps'}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Detailed Application List in Report */}
            <div>
              <h3 className="text-xs font-bold text-slate-800 mb-2">
                {isMr ? '२. दाखल अर्जांची सविस्तर यादी व पावती क्रमांक:' : '2. Detailed List of Applications & Receipts:'}
              </h3>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">अ.क्र.</th>
                      <th className="px-3 py-2">अर्ज क्रमांक</th>
                      <th className="px-3 py-2">अर्जदाराचे नाव</th>
                      <th className="px-3 py-2">बँकिंग सेवेचे नाव</th>
                      <th className="px-3 py-2">खाते क्रमांक</th>
                      <th className="px-3 py-2">पावती क्र.</th>
                      <th className="px-3 py-2">सध्याची स्थिती</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {reportApplications.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                          {isMr ? 'या कालावधीत कोणतेही अर्ज दाखल नाहीत.' : 'No applications found in this period.'}
                        </td>
                      </tr>
                    ) : (
                      reportApplications.map((app, idx) => (
                        <tr key={app.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2 font-mono font-bold text-blue-900">{app.id}</td>
                          <td className="px-3 py-2 font-semibold text-slate-900">{app.applicantName}</td>
                          <td className="px-3 py-2 text-slate-800">{app.serviceTitleMr}</td>
                          <td className="px-3 py-2 font-mono font-semibold text-slate-900">{app.accountNumber}</td>
                          <td className="px-3 py-2 font-mono text-emerald-800 font-bold">
                            {app.receiptNumber ? app.receiptNumber : '-'}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              app.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                              app.status === 'approved' ? 'bg-indigo-100 text-indigo-800' :
                              app.status === 'under_review' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {app.status === 'completed' ? 'पूर्ण' : app.status === 'approved' ? 'मंजूर' : app.status === 'under_review' ? 'तपासणीत' : 'प्रलंबित'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Report Footer / Signature Line */}
            <div className="pt-6 border-t border-slate-200 grid grid-cols-2 text-xs">
              <div>
                <p className="font-bold text-slate-800">केंद्र संचालक: गणेश हळकुडे</p>
                <p className="text-slate-500 text-[11px]">स्वामी समर्थ बँकिंग पॉईंट, तुळजापूर</p>
                <p className="text-slate-400 text-[10px]">अधिकृत सीएसपी कोड: TLP-SBI-492</p>
              </div>

              <div className="text-right">
                <p className="font-bold text-slate-800">शाखा व्यवस्थापक / प्रतिनिधी</p>
                <p className="text-slate-500 text-[11px]">स्टेट बँक ऑफ इंडिया तुळजापूर शाखा</p>
                <p className="text-slate-400 text-[10px]">तपासणी शिक्का व तारीख</p>
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
};
