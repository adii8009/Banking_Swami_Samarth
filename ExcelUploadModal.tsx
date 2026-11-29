import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { BankingApplication, CashbookEntry } from '../types/banking';
import { BANKING_SERVICES } from '../data/services';
import { formatDateTimeMarathi } from '../utils/bankingUtils';
import { 
  Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, 
  X, Check, Trash2, ArrowRight, ShieldCheck, FileText, AlertCircle, Sparkles
} from 'lucide-react';

interface ParsedCustomerRow {
  index: number;
  applicantName: string;
  guardianName: string;
  mobileNumber: string;
  accountNumber: string;
  address: string;
  serviceTitle: string;
  serviceId: string;
  cifNumber?: string;
  reason?: string;
  isValid: boolean;
  validationError?: string;
  selected: boolean;
}

interface ExcelUploadModalProps {
  existingApps: BankingApplication[];
  onImportApplications: (newApps: BankingApplication[], feeEntries: CashbookEntry[]) => void;
  onClose: () => void;
  lang?: 'mr' | 'en';
}

export const ExcelUploadModal: React.FC<ExcelUploadModalProps> = ({
  existingApps,
  onImportApplications,
  onClose,
  lang = 'mr'
}) => {
  const isMr = lang === 'mr';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedCustomerRow[]>([]);
  const [generateReceipts, setGenerateReceipts] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  // Helper: Download Sample Excel Template
  const handleDownloadSampleTemplate = () => {
    const sampleData = [
      {
        'अर्जदाराचे नाव': 'गणेश मारुती सावंत',
        'वडिलांचे किंवा पतीचे नाव': 'मारुती तुकाराम सावंत',
        'मोबाईल क्रमांक': '9822112233',
        'बँक खाते क्रमांक': '32104598712',
        'संपूर्ण पत्ता': 'मेन रोड, तुळजापूर, जि. धाराशिव - ४१३६०१',
        'बँकिंग सेवेचे नाव': 'केवायसी अद्ययावत करणे (KYC Update)',
        'CIF क्रमांक': '87654321098',
        'अर्जाचे कारण किंवा शेरा': 'नियमित बँक व्यवहारासाठी खाते सक्रिय करणे'
      },
      {
        'अर्जदाराचे नाव': 'अनिता सुरेश जाधव',
        'वडिलांचे किंवा पतीचे नाव': 'सुरेश विष्णू जाधव',
        'मोबाईल क्रमांक': '9421556677',
        'बँक खाते क्रमांक': '40213890123',
        'संपूर्ण पत्ता': 'भवानी चौक, तुळजापूर, जि. धाराशिव - ४१३६०१',
        'बँकिंग सेवेचे नाव': 'नवीन एटीएम / डेबिट कार्ड अर्ज',
        'CIF क्रमांक': '91234567890',
        'अर्जाचे कारण किंवा शेरा': 'जुने एटीएम कार्ड गहाळ झाले'
      },
      {
        'अर्जदाराचे नाव': 'सचिन बाबुराव कुलकर्णी',
        'वडिलांचे किंवा पतीचे नाव': 'बाबुराव श्रीपाद कुलकर्णी',
        'मोबाईल क्रमांक': '9970889900',
        'बँक खाते क्रमांक': '20456789012',
        'संपूर्ण पत्ता': 'स्टेशन रोड, तुळजापूर, जि. धाराशिव - ४१३६०१',
        'बँकिंग सेवेचे नाव': 'मोबाईल नंबर नोंदणी / बदल',
        'CIF क्रमांक': '78901234567',
        'अर्जाचे कारण किंवा शेरा': 'नवीन मोबाईल नंबर बँक खात्याशी जोडणे'
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'ग्राहक_यादी');
    
    // Set widths
    worksheet['!cols'] = [
      { wch: 25 }, // नाव
      { wch: 25 }, // वडील नाव
      { wch: 16 }, // मोबाईल
      { wch: 20 }, // खाते क्र.
      { wch: 38 }, // पत्ता
      { wch: 35 }, // सेवा
      { wch: 16 }, // CIF
      { wch: 35 }, // शेरा
    ];

    XLSX.writeFile(workbook, 'SBI_Tuljapur_Customer_Import_Template.xlsx');
  };

  // Process uploaded Excel / CSV File
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setParseError(null);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet);

        if (!rawJson || rawJson.length === 0) {
          setParseError(isMr ? 'निवडलेल्या एक्सेल फाईलमध्ये कोणताही डेटा आढळला नाही.' : 'No data rows found in selected file.');
          setParsedRows([]);
          setIsProcessing(false);
          return;
        }

        // Map columns flexibly
        const rows: ParsedCustomerRow[] = rawJson.map((row, idx) => {
          // Flexible key search
          const findVal = (patterns: string[]) => {
            for (const key of Object.keys(row)) {
              const lowerKey = key.toLowerCase().trim();
              if (patterns.some(p => lowerKey.includes(p.toLowerCase()))) {
                return String(row[key] ?? '').trim();
              }
            }
            return '';
          };

          const applicantName = findVal(['नाव', 'applicant', 'customer', 'name']) || '';
          const guardianName = findVal(['वडील', 'पती', 'guardian', 'father', 'husband']) || 'लागू नाही';
          const mobileNumber = findVal(['मोबाईल', 'mobile', 'phone', 'contact']).replace(/\D/g, '');
          const accountNumber = findVal(['खाते', 'account', 'acc', 'a/c']).replace(/\s+/g, '');
          const address = findVal(['पत्ता', 'address', 'गाव', 'शहर']) || 'तुळजापूर, जि. धाराशिव - ४१३६०१';
          const serviceInput = findVal(['सेवा', 'service', 'प्रकार', 'category', 'type']) || '';
          const cifNumber = findVal(['cif', 'सीआयएफ', 'customer id']).replace(/\D/g, '') || undefined;
          const reason = findVal(['कारण', 'शेरा', 'reason', 'remarks']) || 'बँक कामकाज नियमित करणे';

          // Match service or default to kyc_update
          let matchedService = BANKING_SERVICES.find(s => 
            s.titleMr.toLowerCase().includes(serviceInput.toLowerCase()) ||
            s.titleEn.toLowerCase().includes(serviceInput.toLowerCase()) ||
            s.id.toLowerCase() === serviceInput.toLowerCase()
          );
          if (!matchedService) {
            matchedService = BANKING_SERVICES[0]; // KYC update
          }

          // Validation
          let isValid = true;
          let validationError = '';

          if (!applicantName) {
            isValid = false;
            validationError = isMr ? 'अर्जदाराचे नाव नाही' : 'Missing Name';
          } else if (!accountNumber || accountNumber.length < 9) {
            isValid = false;
            validationError = isMr ? 'अवैध खाते क्रमांक (किमान ९ अंक)' : 'Invalid Account Number';
          } else if (!mobileNumber || mobileNumber.length !== 10) {
            isValid = false;
            validationError = isMr ? 'अवैध मोबाईल क्रमांक (१० अंक आवश्यक)' : 'Invalid Mobile Number';
          }

          return {
            index: idx + 1,
            applicantName,
            guardianName,
            mobileNumber,
            accountNumber,
            address,
            serviceTitle: matchedService.titleMr,
            serviceId: matchedService.id,
            cifNumber,
            reason,
            isValid,
            validationError,
            selected: isValid
          };
        });

        setParsedRows(rows);
      } catch (err: any) {
        console.error('Excel parse error:', err);
        setParseError(isMr ? 'एक्सेल फाईल वाचताना त्रुटी आली. कृपया नमुना टेम्पलेट तपासा.' : 'Failed to parse Excel file. Please use sample template.');
      } finally {
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setParseError(isMr ? 'फाईल वाचता आली नाही.' : 'Failed to read file.');
      setIsProcessing(false);
    };

    reader.readAsBinaryString(file);
  };

  const toggleSelectRow = (index: number) => {
    setParsedRows(prev => prev.map(r => r.index === index ? { ...r, selected: !r.selected } : r));
  };

  const toggleSelectAll = (select: boolean) => {
    setParsedRows(prev => prev.map(r => r.isValid ? { ...r, selected: select } : r));
  };

  const selectedCount = parsedRows.filter(r => r.selected && r.isValid).length;
  const validTotal = parsedRows.filter(r => r.isValid).length;
  const invalidTotal = parsedRows.filter(r => !r.isValid).length;

  // Confirm and Import to System
  const handleConfirmImport = () => {
    const selectedRows = parsedRows.filter(r => r.selected && r.isValid);
    if (selectedRows.length === 0) return;

    const currentYear = new Date().getFullYear();
    const nowIso = new Date().toISOString();
    const formattedDate = formatDateTimeMarathi();

    // Determine starting sequence
    let maxSeq = 47;
    for (const app of existingApps) {
      const parts = app.id.split('-');
      if (parts.length === 3) {
        const seq = parseInt(parts[2], 10);
        if (!isNaN(seq) && seq > maxSeq) {
          maxSeq = seq;
        }
      }
    }

    const newApps: BankingApplication[] = [];
    const feeEntries: CashbookEntry[] = [];

    selectedRows.forEach((row, i) => {
      const nextSeq = maxSeq + 1 + i;
      const paddedSeq = nextSeq.toString().padStart(4, '0');
      const appId = `SSBP-${currentYear}-${paddedSeq}`;
      const receiptNo = generateReceipts ? `REC-2026-${paddedSeq}` : undefined;

      const serviceDef = BANKING_SERVICES.find(s => s.id === row.serviceId) || BANKING_SERVICES[0];

      const newApp: BankingApplication = {
        id: appId,
        serviceId: serviceDef.id,
        serviceTitleMr: serviceDef.titleMr,
        serviceTitleEn: serviceDef.titleEn,
        serviceCategory: serviceDef.category,
        categoryNameMr: serviceDef.categoryNameMr,
        applicantName: row.applicantName,
        guardianName: row.guardianName,
        address: row.address,
        mobileNumber: row.mobileNumber,
        bankName: 'स्टेट बँक ऑफ इंडिया तुळजापूर',
        branchName: 'तुळजापूर (शाखा कोड: 00492)',
        ifscCode: 'SBIN0003674',
        accountNumber: row.accountNumber,
        cifNumber: row.cifNumber,
        applicationDate: nowIso,
        formattedDateMr: formattedDate,
        status: 'pending',
        priority: 'normal',
        reason: row.reason || serviceDef.titleMr + ' साठी अधिकृत अर्ज',
        documentsSubmitted: serviceDef.requiredDocsMr || ['आधार कार्ड प्रत', 'बँक पासबुक झेरॉक्स'],
        customFieldsData: {},
        serviceFee: 10,
        paymentMode: 'cash',
        paymentStatus: 'paid',
        operatorName: 'गणेश हळकुडे',
        operatorCode: 'TLP-SBI-492',
        signatureConfirmed: true,
        receiptNumber: receiptNo,
        receiptGeneratedAt: generateReceipts ? nowIso : undefined,
        receiptAmount: generateReceipts ? 10 : undefined,
        receiptStatus: generateReceipts ? 'issued' : undefined,
        history: [
          {
            timestamp: nowIso,
            status: 'pending',
            note: `एक्सेल फाईलद्वारे (${fileName || 'Bulk Excel'}) अर्ज क्र. ${appId} आयात केला.` + (receiptNo ? ` पावती क्र. ${receiptNo} सेव्ह केली व रु. १०/- हिशोबात जमा.` : ''),
            updatedBy: 'गणेश हळकुडे (ऑपरेटर)'
          }
        ]
      };

      newApps.push(newApp);

      if (generateReceipts && receiptNo) {
        feeEntries.push({
          id: `CB-${Date.now().toString().slice(-4)}-${i}`,
          timestamp: nowIso,
          date: nowIso.slice(0, 10),
          type: 'income',
          amount: 10,
          title: `पावती क्र. ${receiptNo}: अर्ज सेवा शुल्क - ${row.applicantName}`,
          category: 'app_fee',
          categoryNameMr: 'अर्ज सेवा शुल्क (₹१०)',
          paymentMode: 'cash',
          applicationId: appId,
          receiptId: receiptNo,
          notes: `एक्सेल बल्क आयात: पावती क्र. ${receiptNo} सेव्ह केली. रोख रु. १०/- जमा.`
        });
      }
    });

    onImportApplications(newApps, feeEntries);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-3 sm:p-5 overflow-y-auto backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-[#002a54] to-[#0a4275] text-white px-6 py-4 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold shadow-md">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold">
                  {isMr ? 'एक्सेल फाईलद्वारे ग्राहक माहिती गोळा / अपलोड करा' : 'Bulk Customer Import via Excel'}
                </h2>
                <span className="text-[10px] bg-emerald-400 text-slate-950 font-extrabold px-2 py-0.5 rounded font-mono">
                  EXCEL / CSV
                </span>
              </div>
              <p className="text-xs text-sky-200">
                {isMr ? 'एकाच वेळी अनेक ग्राहकांची माहिती आयात करून अर्ज व पोच पावती तयार करा' : 'Bulk import customer data to auto-create applications and receipts'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-slate-50">
          
          {/* Top Instruction & Sample Template Download Card */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>{isMr ? 'नमुना एक्सेल टेम्पलेट उपलब्ध' : 'Sample Template Available'}</span>
              </span>
              <p className="text-xs text-slate-600">
                {isMr 
                  ? 'ग्राहकांची माहिती अचूक भरण्यासाठी खालील नमुना एक्सेल फाईल डाऊनलोड करा व त्यामध्ये ग्राहकांची माहिती भरा.' 
                  : 'Download our pre-formatted template with Marathi & English columns.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadSampleTemplate}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl shadow-xs transition flex-shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isMr ? '📥 नमुना एक्सेल डाऊनलोड करा' : 'Download Sample Excel'}</span>
            </button>
          </div>

          {/* Upload Drop Area */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-blue-300 hover:border-blue-600 bg-blue-50/50 hover:bg-blue-50/80 rounded-2xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2"
          >
            <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shadow-xs">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                {fileName ? (
                  <span className="text-emerald-700 font-mono">✓ {fileName}</span>
                ) : (
                  isMr ? 'एक्सेल फाईल निवडा किंवा येथे ड्रॅग करून टाका' : 'Choose Excel file or drag & drop here'
                )}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {isMr ? '.xlsx, .xls किंवा .csv फाईल सपोर्टेड (सर्व मराठी युनिकोड अक्षरे समर्थित)' : 'Supports .xlsx, .xls, .csv with Marathi UTF-8'}
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {parseError && (
            <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Parsed Rows Preview */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              
              {/* Summary Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-bold text-slate-800">
                    {isMr ? 'वाचलेला डेटा:' : 'Parsed Records:'}
                  </span>
                  <span className="bg-slate-100 text-slate-800 font-bold px-2.5 py-0.5 rounded-full font-mono">
                    एकूण: {parsedRows.length}
                  </span>
                  <span className="bg-emerald-100 text-emerald-900 font-bold px-2.5 py-0.5 rounded-full font-mono">
                    वैध: {validTotal}
                  </span>
                  {invalidTotal > 0 && (
                    <span className="bg-rose-100 text-rose-900 font-bold px-2.5 py-0.5 rounded-full font-mono">
                      त्रुटी: {invalidTotal}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleSelectAll(true)}
                    className="text-blue-700 hover:underline font-semibold"
                  >
                    {isMr ? 'सर्व निवडा' : 'Select All'}
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => toggleSelectAll(false)}
                    className="text-slate-500 hover:underline"
                  >
                    {isMr ? 'सर्व काढा' : 'Deselect All'}
                  </button>
                </div>
              </div>

              {/* Table of Parsed Rows */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 border-b border-slate-200 z-10">
                      <tr>
                        <th className="px-3 py-2 w-10 text-center">निवड</th>
                        <th className="px-3 py-2">अ.क्र.</th>
                        <th className="px-3 py-2">अर्जदाराचे नाव</th>
                        <th className="px-3 py-2">मोबाईल नंबर</th>
                        <th className="px-3 py-2">बँक खाते क्रमांक</th>
                        <th className="px-3 py-2">सेवेचे नाव</th>
                        <th className="px-3 py-2">स्थिती</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800">
                      {parsedRows.map((row) => (
                        <tr 
                          key={row.index} 
                          className={`hover:bg-slate-50 transition ${!row.isValid ? 'bg-rose-50/30' : row.selected ? 'bg-blue-50/20' : ''}`}
                        >
                          <td className="px-3 py-2 text-center">
                            <input
                              type="checkbox"
                              disabled={!row.isValid}
                              checked={row.selected}
                              onChange={() => toggleSelectRow(row.index)}
                              className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-500">{row.index}</td>
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {row.applicantName || <span className="text-rose-500 italic">रिकामे</span>}
                            <div className="text-[10px] text-slate-500">वडिल: {row.guardianName}</div>
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-800">
                            {row.mobileNumber || <span className="text-rose-500 italic">अवैध</span>}
                          </td>
                          <td className="px-3 py-2 font-mono font-bold text-blue-950">
                            {row.accountNumber || <span className="text-rose-500 italic">अवैध</span>}
                          </td>
                          <td className="px-3 py-2 text-slate-800">{row.serviceTitle}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {row.isValid ? (
                              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded">
                                ✓ योग्य
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-rose-800 bg-rose-100 border border-rose-300 px-2 py-0.5 rounded" title={row.validationError}>
                                ⚠️ {row.validationError}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Import Options (Receipts + Fees) */}
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-emerald-950">
                  <input
                    type="checkbox"
                    checked={generateReceipts}
                    onChange={(e) => setGenerateReceipts(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                  />
                  <span>
                    {isMr 
                      ? 'प्रत्येक आयात केलेल्या अर्जासाठी अधिकृत पोच पावती (REC-2026-XXXX) तयार करा व रु. १०/- हिशोब वहीत जमा करा' 
                      : 'Generate official receipt (REC-2026-XXXX) and record ₹10 fee in cashbook for each customer'}
                  </span>
                </label>
                <p className="text-[11px] text-emerald-800 ml-6">
                  {isMr 
                    ? `निवडलेले ${selectedCount} अर्ज प्रणालीत दाखल होतील` + (generateReceipts ? ` आणि रु. ${selectedCount * 10}/- संचालक हिशोबात जमा होतील.` : '.')
                    : `${selectedCount} applications will be created.`}
                </p>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-white px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer"
          >
            {isMr ? 'रद्द करा' : 'Cancel'}
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={selectedCount === 0 || isProcessing}
              onClick={handleConfirmImport}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 disabled:from-slate-400 disabled:to-slate-400 text-white text-sm font-bold rounded-xl shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>
                {isMr 
                  ? `✓ ${selectedCount} ग्राहकांची माहिती आयात करा (Import Now)` 
                  : `Import ${selectedCount} Customers`}
              </span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
