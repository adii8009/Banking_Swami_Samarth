import React, { useState, useEffect } from 'react';
import { BankingApplication, ServiceDefinition, ServiceSector } from '../types/banking';
import { BANKING_SERVICES, GRAMPANCHAYAT_SERVICES, ALL_SERVICES } from '../data/services';
import { generateApplicationId, formatDateTimeMarathi } from '../utils/bankingUtils';
import { X, CheckCircle2, ShieldCheck, FileText, ArrowRight, Printer, AlertTriangle, Info, Download, Search, Sparkles, Building2, Landmark } from 'lucide-react';

interface ApplicationFormModalProps {
  initialServiceId?: string;
  existingApps: BankingApplication[];
  onSave: (app: BankingApplication, printImmediately: boolean) => void;
  onClose: () => void;
  lang?: 'mr' | 'en';
  activeSector?: ServiceSector;
}

export const ApplicationFormModal: React.FC<ApplicationFormModalProps> = ({
  initialServiceId,
  existingApps,
  onSave,
  onClose,
  lang = 'mr',
  activeSector = 'bank'
}) => {
  const isMr = lang === 'mr';

  // Determine initial sector from initialServiceId or activeSector prop
  const [sector, setSector] = useState<ServiceSector>(() => {
    if (initialServiceId) {
      const isGp = GRAMPANCHAYAT_SERVICES.some(s => s.id === initialServiceId);
      if (isGp) return 'grampanchayat';
    }
    return activeSector;
  });

  const availableServices = sector === 'grampanchayat' ? GRAMPANCHAYAT_SERVICES : BANKING_SERVICES;

  // Default to initialServiceId or first service of current sector
  const [selectedServiceId, setSelectedServiceId] = useState<string>(() => {
    if (initialServiceId) {
      const existsInAll = ALL_SERVICES.some(s => s.id === initialServiceId);
      if (existsInAll) return initialServiceId;
    }
    return sector === 'grampanchayat' ? GRAMPANCHAYAT_SERVICES[0].id : BANKING_SERVICES[0].id;
  });

  const selectedService = ALL_SERVICES.find(s => s.id === selectedServiceId) || availableServices[0];

  // Auto generated application ID based on sector
  const [applicationId, setApplicationId] = useState<string>(() => generateApplicationId(existingApps, sector));

  // Handler for sector change inside modal
  const handleSectorChange = (newSector: ServiceSector) => {
    setSector(newSector);
    const newServiceList = newSector === 'grampanchayat' ? GRAMPANCHAYAT_SERVICES : BANKING_SERVICES;
    setSelectedServiceId(newServiceList[0].id);
    setApplicationId(generateApplicationId(existingApps, newSector));
    setErrors({});
  };

  // Gram Panchayat specific fields
  const [gramPanchayatName, setGramPanchayatName] = useState('ग्रामपंचायत तुळजापूर');
  const [wardNumber, setWardNumber] = useState('');
  const [propertyNumber, setPropertyNumber] = useState('');

  // Form Fields
  const [applicantName, setApplicantName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [address, setAddress] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  
  // Bank Details (Defaults for SBI Tuljapur)
  const [bankName] = useState('स्टेट बँक ऑफ इंडिया तुळजापूर');
  const [branchName] = useState('तुळजापूर (शाखा कोड: 00492)');
  const [ifscCode] = useState('SBIN0003674');
  const [accountNumber, setAccountNumber] = useState('');
  const [cifNumber, setCifNumber] = useState('');

  // Auto-fill from previous customer record state
  const [autoFilledRecord, setAutoFilledRecord] = useState<{
    appId: string;
    applicantName: string;
    guardianName: string;
    mobileNumber: string;
    address: string;
    cifNumber?: string;
    lastService: string;
    totalAppsCount: number;
  } | null>(null);

  // Check existing records for account number and auto-fill customer information
  const checkAndAutofillFromAccount = (accInput: string) => {
    const cleanAcc = accInput.replace(/\s+/g, '');
    setAccountNumber(cleanAcc);

    if (cleanAcc.length >= 6) {
      const matchingApps = existingApps.filter(a => a.accountNumber === cleanAcc);
      if (matchingApps.length > 0) {
        const latest = matchingApps[0];
        setApplicantName(latest.applicantName);
        setGuardianName(latest.guardianName);
        setMobileNumber(latest.mobileNumber);
        setAddress(latest.address);
        if (latest.cifNumber) setCifNumber(latest.cifNumber);
        if (latest.email) setEmail(latest.email);

        setAutoFilledRecord({
          appId: latest.id,
          applicantName: latest.applicantName,
          guardianName: latest.guardianName,
          mobileNumber: latest.mobileNumber,
          address: latest.address,
          cifNumber: latest.cifNumber,
          lastService: latest.serviceTitleMr,
          totalAppsCount: matchingApps.length
        });
        return;
      }
    }
    setAutoFilledRecord(null);
  };
  
  // Custom Dynamic Fields
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  
  // Reason / Remarks
  const [reason, setReason] = useState('');
  
  // Documents Checklist
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  
  // Signature & Declarations
  const [signatureConfirmed, setSignatureConfirmed] = useState(true);
  const [priority, setPriority] = useState<'normal' | 'urgent' | 'high'>(
    selectedService.priority || 'normal'
  );

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset or initialize custom fields & checklist when service changes
  useEffect(() => {
    // initialize all required docs as checked by default for convenience
    setSelectedDocs(selectedService.requiredDocsMr || []);
    if (selectedService.priority) {
      setPriority(selectedService.priority);
    }
    if (selectedServiceId === 'gp_bpl_certificate') {
      setCustomFields(prev => ({
        villageName: prev.villageName || 'RAIKHEL',
        talukaName: prev.talukaName || 'TULJAPUR',
        districtName: prev.districtName || 'OSMANABAD',
        bplYear: prev.bplYear || '2007',
        bplListNo: prev.bplListNo || '12',
        bplDispatchNo: prev.bplDispatchNo || `MH-BPL/2026/00024`,
        verificationToken: prev.verificationToken || '22726610XSm747',
        purpose: prev.purpose || 'शासकीय योजना / प्रतिज्ञापत्र व स्थानिक चौकशीनुसार',
        applicantNameEn: prev.applicantNameEn || (applicantName ? applicantName.toUpperCase() : 'TUKARAM MATHURAM JADHAV'),
        ...prev
      }));
      if (!gramPanchayatName || gramPanchayatName === 'ग्रामपंचायत तुळजापूर') {
        setGramPanchayatName('RAIKHEL');
      }
    }
  }, [selectedServiceId]);

  // Receipt Confirmation Step state ("पावती सेव केल्या नंतर अर्ज तयार व्हावा")
  const [isReceiptStep, setIsReceiptStep] = useState(false);
  const [pendingPrintImmediately, setPendingPrintImmediately] = useState(false);
  const generatedReceiptNumber = `REC-2026-${applicationId.slice(-4)}`;

  const handleCustomFieldChange = (fieldId: string, value: string) => {
    setCustomFields(prev => ({
      ...prev,
      [fieldId]: value
    }));
  };

  const toggleDoc = (doc: string) => {
    setSelectedDocs(prev => 
      prev.includes(doc) ? prev.filter(d => d !== doc) : [...prev, doc]
    );
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!applicantName.trim()) {
      errs.applicantName = isMr ? 'अर्जदाराचे पूर्ण नाव आवश्यक आहे.' : 'Applicant name is required.';
    }
    if (!guardianName.trim()) {
      errs.guardianName = isMr ? 'वडिलांचे किंवा पतीचे नाव आवश्यक आहे.' : 'Guardian name is required.';
    }
    if (!mobileNumber.trim() || !/^\d{10}$/.test(mobileNumber.trim())) {
      errs.mobileNumber = isMr ? 'वैध १० अंकी मोबाईल क्रमांक आवश्यक आहे.' : 'Valid 10-digit mobile number required.';
    }
    if (sector === 'bank') {
      if (!accountNumber.trim() || accountNumber.trim().length < 9) {
        errs.accountNumber = isMr ? 'वैध बँक खाते क्रमांक आवश्यक आहे (किमान ९ ते ११ अंक).' : 'Valid bank account number required.';
      }
    }
    if (!address.trim()) {
      errs.address = isMr ? 'संपूर्ण पत्ता आवश्यक आहे.' : 'Full address is required.';
    }

    // Validate required custom fields
    selectedService.specialFields.forEach(f => {
      if (f.required && !customFields[f.id]) {
        errs[f.id] = isMr ? `${f.labelMr} माहिती आवश्यक आहे.` : `${f.labelEn} is required.`;
      }
    });

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Step 1 -> Step 2: Validate form and show receipt confirmation
  const handleProceedToReceipt = (printImmediately: boolean) => {
    if (!validate()) {
      const firstKey = Object.keys(errors)[0];
      const el = document.getElementById(`field-${firstKey}`);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    setPendingPrintImmediately(printImmediately);
    setIsReceiptStep(true);
  };

  // Step 2: Confirm saving receipt, then officially create application with ₹10 fee recorded
  const handleConfirmAndSaveApp = (printImmediately = pendingPrintImmediately) => {
    const nowIso = new Date().toISOString();
    const isGp = sector === 'grampanchayat';
    const isDrd = selectedService.id === 'gp_bpl_certificate';

    const finalVillage = customFields.villageName || (gramPanchayatName.replace('ग्रामपंचायत', '').trim() || 'RAIKHEL');
    const finalTaluka = customFields.talukaName || 'TULJAPUR';
    const finalDistrict = customFields.districtName || 'OSMANABAD';
    const finalBplYear = customFields.bplYear || '2007';
    const finalBplListNo = customFields.bplListNo || '12';
    const finalDispatchNo = customFields.bplDispatchNo || `MH-BPL/2026/${applicationId.slice(-5) || '00024'}`;
    const finalVerificationToken = customFields.verificationToken || '22726610XSm747';
    const finalApplicantNameEn = customFields.applicantNameEn || applicantName.trim().toUpperCase() || 'TUKARAM MATHURAM JADHAV';

    const newApp: BankingApplication = {
      id: applicationId,
      sector,
      gramPanchayatName: isGp ? (finalVillage || gramPanchayatName.trim() || 'RAIKHEL') : undefined,
      wardNumber: isGp && wardNumber.trim() ? wardNumber.trim() : undefined,
      propertyNumber: isGp && propertyNumber.trim() ? propertyNumber.trim() : undefined,
      serviceId: selectedService.id,
      serviceTitleMr: selectedService.titleMr,
      serviceTitleEn: selectedService.titleEn,
      serviceCategory: selectedService.category,
      categoryNameMr: selectedService.categoryNameMr,
      applicantName: applicantName.trim(),
      guardianName: guardianName.trim(),
      address: address.trim(),
      mobileNumber: mobileNumber.trim(),
      email: email.trim() || undefined,
      bankName: isGp ? (isDrd ? `ग्रामपंचायत कार्यालय ${finalVillage}` : 'ग्रामपंचायत कार्यालय तुळजापूर') : bankName,
      branchName: isGp ? (isDrd ? `${finalTaluka} (${finalDistrict})` : 'तुळजापूर नागरी सुविधा केंद्र') : branchName,
      ifscCode: isGp ? 'GP-TLP-2026' : ifscCode,
      accountNumber: isDrd ? finalDispatchNo : (accountNumber.trim() || 'लागू नाही (GP)'),
      cifNumber: cifNumber.trim() || undefined,

      // DRD Specific BPL Certificate fields
      applicantNameEn: isDrd ? finalApplicantNameEn : undefined,
      villageName: isDrd ? finalVillage : undefined,
      talukaName: isDrd ? finalTaluka : undefined,
      districtName: isDrd ? finalDistrict : undefined,
      bplYear: isDrd ? finalBplYear : undefined,
      bplListNo: isDrd ? finalBplListNo : undefined,
      dispatchNo: isDrd ? finalDispatchNo : undefined,
      verificationToken: isDrd ? finalVerificationToken : undefined,
      certificateType: isDrd ? 'DRD दारिद्र्य रेषेखालील दाखला' : (isGp ? selectedService.titleMr : undefined),

      applicationDate: nowIso,
      formattedDateMr: formatDateTimeMarathi(),
      status: 'pending',
      priority,
      reason: reason.trim() || (isDrd ? 'सदरचे प्रमाणपत्र अर्जदाराच्या मागणीनुसार व प्रतिज्ञापत्र घेऊन तसेच स्थानिक चौकशीनुसार देण्यात येत आहे.' : (isGp ? `${selectedService.titleMr} मिळणेबाबत अधिकृत अर्ज` : `${selectedService.titleMr} साठी अधिकृत अर्ज`)),
      documentsSubmitted: selectedDocs,
      customFieldsData: {
        ...customFields,
        ...(isDrd ? {
          applicantNameEn: finalApplicantNameEn,
          villageName: finalVillage,
          talukaName: finalTaluka,
          districtName: finalDistrict,
          bplYear: finalBplYear,
          bplListNo: finalBplListNo,
          bplDispatchNo: finalDispatchNo,
          verificationToken: finalVerificationToken,
          purpose: customFields.purpose || 'शासकीय योजना / प्रतिज्ञापत्र व स्थानिक चौकशीनुसार'
        } : {})
      },
      serviceFee: 10,
      paymentMode: 'cash',
      paymentStatus: 'paid',
      operatorName: 'गणेश हळकुडे',
      operatorCode: isGp ? 'GP-TLP-OPERATOR' : 'TLP-SBI-492',
      signatureConfirmed,
      receiptNumber: generatedReceiptNumber,
      receiptGeneratedAt: nowIso,
      receiptAmount: 10,
      receiptStatus: 'issued',
      history: [
        {
          timestamp: nowIso,
          status: 'pending',
          note: `पावती क्र. ${generatedReceiptNumber} सेव्ह केली व ${isGp ? 'ग्रामपंचायत दाखला / अर्ज' : 'बँक अर्ज'} क्र. ${applicationId} यशस्वीरित्या तयार झाला. सेवा शुल्क रु. १०/- रोख जमा.`,
          updatedBy: 'गणेश हळकुडे (ऑपरेटर)'
        }
      ]
    };

    onSave(newApp, printImmediately);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] border border-slate-200">
        
        {/* Modal Header */}
        <div className={`text-white px-6 py-4 flex items-center justify-between shadow-md ${
          sector === 'grampanchayat'
            ? 'bg-gradient-to-r from-[#064e3b] via-[#065f46] to-[#047857]'
            : 'bg-gradient-to-r from-[#002a54] to-[#0f3876]'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              {sector === 'grampanchayat' ? (
                <Landmark className="w-5 h-5 text-emerald-300" />
              ) : (
                <Building2 className="w-5 h-5 text-sky-300" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">
                  {sector === 'grampanchayat'
                    ? (isMr ? 'नवीन ग्रामपंचायत दाखला / अर्ज' : 'New Gram Panchayat Application')
                    : (isMr ? 'नवीन बँकिंग सेवा अर्ज फॉर्म' : 'New Banking Service Application')}
                </h2>
                <span className={`text-xs font-bold px-2 py-0.5 rounded font-mono shadow-xs ${
                  sector === 'grampanchayat' ? 'bg-amber-400 text-slate-950' : 'bg-amber-400 text-slate-950'
                }`}>
                  {applicationId}
                </span>
              </div>
              <p className="text-xs text-slate-200">
                {sector === 'grampanchayat'
                  ? (isMr ? 'ग्रामपंचायत कार्यालय तुळजापूर • नागरी सेवा केंद्र' : 'Gram Panchayat Office Tuljapur • Citizen E-Services')
                  : (isMr ? 'स्टेट बँक ऑफ इंडिया तुळजापूर शाखा • स्वामी समर्थ बँकिंग पॉईंट' : 'SBI Tuljapur Branch • Swami Samarth Banking Point')}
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

        {/* Form Body - Scrollable */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-slate-50">
          
          {/* Sector Switcher Selector Tabs (बँक vs ग्रामपंचायत) */}
          <div className="flex bg-slate-200/90 p-1.5 rounded-xl border border-slate-300 gap-1.5 shadow-xs">
            <button
              type="button"
              onClick={() => handleSectorChange('bank')}
              className={`flex-1 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                sector === 'bank'
                  ? 'bg-[#002a54] text-white shadow-md'
                  : 'text-slate-700 hover:bg-white/80'
              }`}
            >
              <Building2 className="w-4 h-4 text-sky-300" />
              <span>🏦 बँक सेवा अर्ज (SBI)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSectorChange('grampanchayat')}
              className={`flex-1 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                sector === 'grampanchayat'
                  ? 'bg-[#064e3b] text-white shadow-md'
                  : 'text-slate-700 hover:bg-white/80'
              }`}
            >
              <Landmark className="w-4 h-4 text-emerald-300" />
              <span>🏛️ ग्रामपंचायत दाखला / अर्ज</span>
            </button>
          </div>

          {isReceiptStep ? (
            // ==================== STEP 2: पावती सेव्ह करा व अर्ज तयार करा ====================
            <div className="space-y-5 animate-in fade-in duration-200">
              
              {/* Step indicator banner */}
              <div className="bg-emerald-50 border-2 border-emerald-500 rounded-xl p-4 flex items-start gap-3 shadow-sm">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-emerald-950 text-sm sm:text-base">
                    {isMr ? 'पायरी २: अधिकृत ग्राहक पावती पुष्टीकरण व नोंदणी' : 'Step 2: Official Customer Receipt Confirmation'}
                  </h3>
                  <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                    {isMr 
                      ? 'नियम: पावती सेव्ह केल्या नंतरच अर्ज प्रणालीमध्ये अधिकृतपणे तयार होईल. या पावतीचे अधिकृत सेवा शुल्क रु. १०/- तुमच्या संचालक हिशोब वहीत आपोआप जमा केले जातील.'
                      : 'Rule: The application is officially created only after saving this receipt. The official ₹10 fee will be credited to your cashbook.'}
                  </p>
                </div>
              </div>

              {/* Receipt Preview Certificate Card */}
              <div className="bg-white rounded-2xl border-2 border-slate-300 shadow-md p-6 space-y-4">
                
                {/* Official Receipt Header */}
                <div className="border-b-2 border-slate-800 pb-3 flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      {sector === 'grampanchayat' ? 'ग्रामपंचायत कार्यालय • तुळजापूर' : 'ग्राहक सेवा केंद्र • तुळजापूर'}
                    </span>
                    <h4 className="text-lg font-extrabold text-slate-900">
                      {isMr 
                        ? (sector === 'grampanchayat' ? 'ग्रामपंचायत नागरी सेवा पावती' : 'अधिकृत ग्राहक सेवा पावती')
                        : 'Official Customer Service Receipt'}
                    </h4>
                    <p className="text-xs text-slate-600">
                      {isMr 
                        ? (sector === 'grampanchayat' ? 'ग्रामपंचायत दाखला / सेवा नोंदणी पावती' : 'बँकिंग सेवा अर्ज नोंदणी पावती')
                        : 'Service Application Receipt'}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="inline-block bg-emerald-100 border border-emerald-400 text-emerald-950 font-mono font-extrabold text-sm px-3 py-1 rounded-lg shadow-xs">
                      {generatedReceiptNumber}
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">पावती क्रमांक</p>
                  </div>
                </div>

                {/* Receipt Key-Value Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium">{isMr ? 'अर्जाचा प्रकार / सेवा:' : 'Service Type:'}</span>
                    <p className="font-bold text-slate-900 text-sm mt-0.5">{selectedService.titleMr}</p>
                    <p className="text-[10px] text-slate-500">({selectedService.titleEn})</p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium">{isMr ? 'स्वयंचलित अर्ज क्रमांक:' : 'Application ID:'}</span>
                    <p className="font-mono font-bold text-blue-900 text-sm mt-0.5">{applicationId}</p>
                    <p className="text-[10px] text-slate-500">तारीख: {formatDateTimeMarathi()}</p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium">{isMr ? 'खातेदाराचे / अर्जदाराचे नाव:' : 'Applicant Name:'}</span>
                    <p className="font-bold text-slate-900 text-sm mt-0.5">{applicantName}</p>
                    <p className="text-[11px] text-slate-600">वडिलांचे/पतीचे नाव: {guardianName}</p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    {sector === 'grampanchayat' ? (
                      <>
                        <span className="text-[11px] text-slate-500 font-medium">{isMr ? 'ग्रामपंचायत व मिळकत माहिती:' : 'GP & Property Info:'}</span>
                        <p className="font-bold text-emerald-950 text-sm mt-0.5">{gramPanchayatName || 'तुळजापूर'}</p>
                        <p className="text-[11px] text-slate-600">
                          {propertyNumber ? `मिळकत क्र.: ${propertyNumber}` : ''} {wardNumber ? `| वॉर्ड क्र.: ${wardNumber}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-600 font-mono">मोबाईल: {mobileNumber}</p>
                      </>
                    ) : (
                      <>
                        <span className="text-[11px] text-slate-500 font-medium">{isMr ? 'बँक खाते क्रमांक (पूर्ण):' : 'Bank Account Number:'}</span>
                        <p className="font-mono font-extrabold text-blue-950 text-base mt-0.5">{accountNumber}</p>
                        <p className="text-[11px] text-slate-600 font-mono">मोबाईल: {mobileNumber}</p>
                      </>
                    )}
                  </div>
                </div>

                {/* Rs. 10 Fee Highlight Banner */}
                <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
                  <div>
                    <span className="text-xs uppercase font-bold text-emerald-200 tracking-wide">
                      {isMr ? 'अधिकृत सेवा शुल्क (Service Fee)' : 'Official Service Fee'}
                    </span>
                    <div className="text-2xl font-black mt-0.5">
                      रु. १०/- <span className="text-xs font-normal text-emerald-100">(अक्षरी रु. दहा फक्त)</span>
                    </div>
                    <p className="text-[11px] text-emerald-100 mt-0.5">
                      {isMr ? 'शुल्क पद्धत: रोख (Cash) • पावती सेव्ह करताच हिशोबात आपोआप जमा' : 'Cash • Auto-credited to cashbook upon save'}
                    </p>
                  </div>

                  <div className="bg-white/20 backdrop-blur-xs border border-white/30 rounded-lg px-3 py-1.5 text-center">
                    <span className="text-xs font-bold text-white block">✓ रोख प्राप्त (PAID)</span>
                    <span className="text-[10px] text-emerald-100">ऑपरेटर: गणेश हळकुडे</span>
                  </div>
                </div>

                <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 text-xs text-amber-900">
                  <span className="font-bold">⚠️ सूचना: </span>
                  {isMr 
                    ? 'ही पावती सेव्ह केल्यानंतर ग्राहकाचा अर्ज अंतिम केला जाईल. नंतर हवी असल्यास ही पावती डिलिट करून हिशोबातून रु. १० कमी करण्याची सुविधा उपलब्ध आहे.'
                    : 'Saving this receipt will finalize the application. You can delete the receipt later to deduct the ₹10 if needed.'}
                </div>

              </div>

            </div>
          ) : (
            // ==================== STEP 1: अर्ज फॉर्म तपशील ====================
            <>
              {/* Step 1: Service Selection */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <label className="block text-sm font-bold text-slate-800 mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className={`w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold ${
                      sector === 'grampanchayat' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-700'
                    }`}>१</span>
                    {sector === 'grampanchayat'
                      ? (isMr ? 'ग्रामपंचायत सेवेचा / दाखल्याचा प्रकार निवडा:' : 'Select Gram Panchayat Service:')
                      : (isMr ? 'बँकिंग सेवेचा प्रकार निवडा:' : 'Select Banking Service Type:')}
                  </span>
                  <span className="text-xs text-slate-500 font-normal">
                    {sector === 'grampanchayat'
                      ? (isMr ? '१० अधिकृत ग्रामपंचायत सेवा व दाखले' : '10 Gram Panchayat services')
                      : (isMr ? 'एकूण २९ अधिकृत बँकिंग सेवा उपलब्ध' : '29 official services available')}
                  </span>
                </label>

                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-lg border bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 text-sm ${
                    sector === 'grampanchayat'
                      ? 'border-emerald-300 focus:ring-emerald-600'
                      : 'border-slate-300 focus:ring-blue-600'
                  }`}
                >
                  {sector === 'grampanchayat' ? (
                    <>
                      <optgroup label="A. नागरी दाखले व प्रमाणपत्रे (Civil Certificates)">
                        {GRAMPANCHAYAT_SERVICES.filter(s => s.category === 'gp_certificates').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                      <optgroup label="B. घरफाळा व कर सेवा (Property & Taxes)">
                        {GRAMPANCHAYAT_SERVICES.filter(s => s.category === 'gp_tax').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                      <optgroup label="C. कल्याणकारी व शासकीय योजना (Welfare Schemes)">
                        {GRAMPANCHAYAT_SERVICES.filter(s => s.category === 'gp_welfare').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                      <optgroup label="D. बांधकाम व इतर परवानग्या (Permissions & NOC)">
                        {GRAMPANCHAYAT_SERVICES.filter(s => s.category === 'gp_permissions').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                      <optgroup label="E. नागरी तक्रार निवारण (Civic Grievances)">
                        {GRAMPANCHAYAT_SERVICES.filter(s => s.category === 'gp_grievance').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                    </>
                  ) : (
                    <>
                      <optgroup label="A. खातेविषयक सेवा (Account Services)">
                        {BANKING_SERVICES.filter(s => s.category === 'account').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                      <optgroup label="B. कार्ड व चेक सेवा (Card & Cheque Services)">
                        {BANKING_SERVICES.filter(s => s.category === 'card_cheque').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                      <optgroup label="C. डिजिटल बँकिंग सेवा (Digital Banking)">
                        {BANKING_SERVICES.filter(s => s.category === 'digital').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                      <optgroup label="D. तक्रार निवारण सेवा (Grievance / Complaints)">
                        {BANKING_SERVICES.filter(s => s.category === 'grievance').map(s => (
                          <option key={s.id} value={s.id}>{s.titleMr} ({s.titleEn})</option>
                        ))}
                      </optgroup>
                    </>
                  )}
                </select>

                <div className={`mt-2.5 flex items-start gap-2 p-2.5 rounded-lg border text-xs ${
                  sector === 'grampanchayat'
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                    : 'bg-blue-50/70 border-blue-100 text-blue-900'
                }`}>
                  <Info className={`w-4 h-4 flex-shrink-0 mt-0.5 ${sector === 'grampanchayat' ? 'text-emerald-700' : 'text-blue-600'}`} />
                  <div>
                    <span className="font-semibold">{selectedService.titleMr}: </span>
                    <span>{selectedService.descriptionMr}</span>
                  </div>
                </div>
              </div>

              {/* Gram Panchayat Specific Details (Only when sector is grampanchayat) */}
              {sector === 'grampanchayat' && (
                <div className="bg-emerald-50/60 p-5 rounded-xl border border-emerald-200 shadow-xs space-y-3">
                  <div className="border-b border-emerald-200/60 pb-2 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                      <Landmark className="w-4 h-4 text-emerald-700" />
                      <span>{isMr ? 'ग्रामपंचायत व मिळकत तपशील' : 'Gram Panchayat & Property Details'}</span>
                    </h3>
                    <span className="text-[11px] text-emerald-800 font-medium">तुळजापूर नागरी सुविधा कक्ष</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isMr ? 'ग्रामपंचायतीचे नाव' : 'Gram Panchayat Name'} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={gramPanchayatName}
                        onChange={(e) => setGramPanchayatName(e.target.value)}
                        placeholder="उदा. ग्रामपंचायत तुळजापूर"
                        className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isMr ? 'वॉर्ड / प्रभाग क्रमांक' : 'Ward / Prabhag No.'}
                      </label>
                      <input
                        type="text"
                        value={wardNumber}
                        onChange={(e) => setWardNumber(e.target.value)}
                        placeholder="उदा. वॉर्ड क्र. ०३"
                        className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isMr ? 'घर / मिळकत क्रमांक' : 'Property / House No.'}
                      </label>
                      <input
                        type="text"
                        value={propertyNumber}
                        onChange={(e) => setPropertyNumber(e.target.value)}
                        placeholder="उदा. मिळकत क्र. १२४/अ"
                        className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Applicant & Bank Details with Account-First Auto-fill */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                <div className="border-b border-slate-100 pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs flex items-center justify-center font-bold">२</span>
                      <span>{isMr ? 'बँक खाते क्रमांक व ग्राहक माहिती तपासणी' : 'Account Number & Customer Lookup'}</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {isMr 
                        ? 'प्रथम बँक खाते क्रमांक टाका; जुने रेकॉर्ड उपलब्ध असल्यास उर्वरित माहिती आपोआप भरली जाईल.' 
                        : 'Enter bank account number first; if customer records exist, details will auto-fill.'}
                    </p>
                  </div>
                  <span className="text-[11px] text-rose-600 font-normal self-start sm:self-auto">* चिन्हांकित माहिती अनिवार्य आहे</span>
                </div>

                {/* Primary Bank Account Number Input Box with Auto-fill check */}
                <div className="bg-blue-50/70 p-4 rounded-xl border-2 border-blue-200 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <label className="text-xs font-bold text-blue-950 flex items-center gap-1.5">
                      <Search className="w-4 h-4 text-blue-700" />
                      <span>
                        {sector === 'grampanchayat'
                          ? (isMr ? 'बँक खाते क्रमांक (ऐच्छिक - योजना/अनुदान लाभासाठी असल्यास):' : 'Bank Account (Optional for subsidies):')
                          : (isMr ? 'बँक खाते क्रमांक (Account Number) टाका:' : 'Bank Account Number:')}
                      </span>
                      {sector === 'bank' && <span className="text-rose-500">*</span>}
                    </label>
                    <span className="text-[11px] text-blue-800 font-semibold">
                      {isMr ? 'पूर्ण खाते क्रमांक दिसेल (नो स्टार/मास्किंग)' : 'Full number without masking'}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={accountNumber}
                        onChange={(e) => checkAndAutofillFromAccount(e.target.value)}
                        placeholder={isMr ? 'उदा. ३२१०४५९८७१२ (९ ते ११ अंकी बँक खाते क्र.)' : 'Enter 9-11 digit bank account number'}
                        className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono font-bold tracking-wide focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white ${
                          errors.accountNumber ? 'border-rose-400 bg-rose-50/50' : 'border-blue-300'
                        }`}
                      />
                      {accountNumber && (
                        <button
                          type="button"
                          onClick={() => checkAndAutofillFromAccount('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 text-xs cursor-pointer"
                          title="खाते क्रमांक क्लिअर करा"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => checkAndAutofillFromAccount(accountNumber)}
                      className="px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold rounded-lg shadow-xs transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{isMr ? 'रेकॉर्ड शोधा' : 'Search Record'}</span>
                    </button>
                  </div>

                  {errors.accountNumber && (
                    <p className="text-[11px] text-rose-600 font-semibold">{errors.accountNumber}</p>
                  )}

                  {/* Auto-fill notification alert */}
                  {autoFilledRecord ? (
                    <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-3 text-xs text-emerald-950 flex items-start gap-2.5 animate-in fade-in duration-150">
                      <Sparkles className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-bold text-emerald-900">
                            {isMr ? '✓ जुने ग्राहक रेकॉर्ड सापडले! माहिती आपोआप भरली गेली आहे:' : '✓ Customer record found! Details auto-filled:'}
                          </span>
                          <span className="text-[10px] bg-emerald-200 text-emerald-950 px-2 py-0.5 rounded font-mono font-bold">
                            {isMr ? `मागील ${autoFilledRecord.totalAppsCount} अर्ज रेकॉर्ड` : `${autoFilledRecord.totalAppsCount} prior records`}
                          </span>
                        </div>
                        <p className="text-[11px] text-emerald-800 mt-1">
                          खातेदार: <strong className="text-emerald-950">{autoFilledRecord.applicantName}</strong> | मोबाईल: <strong className="font-mono">{autoFilledRecord.mobileNumber}</strong> | मागील सेवा: <span className="text-emerald-900 font-medium">{autoFilledRecord.lastService} ({autoFilledRecord.appId})</span>
                        </p>
                        <p className="text-[10px] text-emerald-700 mt-0.5">
                          (टीप: माहिती अचूक आहे की नाही तपासा, हवी असल्यास तुम्ही खाली दुरुस्ती करू शकता.)
                        </p>
                      </div>
                    </div>
                  ) : accountNumber.length >= 9 ? (
                    <div className="bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-[11px] text-slate-600 flex items-center justify-between">
                      <span>ℹ️ {isMr ? 'या खाते क्रमांकाचे जुने रेकॉर्ड आढळले नाही. कृपया खाली नवीन माहिती भरा.' : 'No prior record for this account. Please enter details below.'}</span>
                      <span className="text-[10px] bg-slate-200 text-slate-800 font-bold px-2 py-0.5 rounded">नवीन ग्राहक</span>
                    </div>
                  ) : (
                    <p className="text-[10px] text-blue-800">
                      {isMr ? '💡 खाते क्रमांक टाकल्यावर ग्राहक प्रणालीत असल्यास नाव, वडील/पतीचे नाव, मोबाईल व पत्ता आपोआप भरला जातो.' : '💡 Entering the account number automatically fetches customer details if registered previously.'}
                    </p>
                  )}
                </div>

                {/* Customer Details Grid (Auto-populated from account record, editable) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>{isMr ? 'अर्जदाराचे / खातेदाराचे पूर्ण नाव' : 'Applicant Full Name'} <span className="text-rose-500">*</span></span>
                      {autoFilledRecord && <span className="text-[10px] text-emerald-700 font-semibold">✓ ऑटो-फिल झाले</span>}
                    </label>
                    <input
                      type="text"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder={isMr ? 'उदा. गणेश रामराव पाटील' : 'e.g. Ganesh Ramrao Patil'}
                      className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${errors.applicantName ? 'border-rose-400 bg-rose-50/50' : autoFilledRecord ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-300'}`}
                    />
                    {errors.applicantName && <p className="text-[11px] text-rose-600 mt-0.5">{errors.applicantName}</p>}
                  </div>

                  {/* Father/Husband Name */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>{isMr ? 'वडिलांचे / पतीचे नाव' : "Father's / Husband's Name"} <span className="text-rose-500">*</span></span>
                      {autoFilledRecord && <span className="text-[10px] text-emerald-700 font-semibold">✓ ऑटो-फिल झाले</span>}
                    </label>
                    <input
                      type="text"
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder={isMr ? 'उदा. रामराव मारुती पाटील' : "Father's name"}
                      className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${errors.guardianName ? 'border-rose-400 bg-rose-50/50' : autoFilledRecord ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-300'}`}
                    />
                    {errors.guardianName && <p className="text-[11px] text-rose-600 mt-0.5">{errors.guardianName}</p>}
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>{isMr ? 'मोबाईल क्रमांक (१० अंक)' : 'Mobile Number'} <span className="text-rose-500">*</span></span>
                      {autoFilledRecord && <span className="text-[10px] text-emerald-700 font-semibold">✓ ऑटो-फिल झाले</span>}
                    </label>
                    <input
                      type="tel"
                      maxLength={10}
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ''))}
                      placeholder="९८२२XXXXXX"
                      className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600 ${errors.mobileNumber ? 'border-rose-400 bg-rose-50/50' : autoFilledRecord ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-300'}`}
                    />
                    {errors.mobileNumber && <p className="text-[11px] text-rose-600 mt-0.5">{errors.mobileNumber}</p>}
                  </div>

                  {/* CIF Number (Optional) */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>{isMr ? 'CIF क्रमांक / Customer ID (ऐच्छिक)' : 'CIF Number (Optional)'}</span>
                      {autoFilledRecord?.cifNumber && <span className="text-[10px] text-emerald-700 font-semibold">✓ ऑटो-फिल झाले</span>}
                    </label>
                    <input
                      type="text"
                      value={cifNumber}
                      onChange={(e) => setCifNumber(e.target.value)}
                      placeholder={isMr ? 'पासबुकवरील ११ अंकी CIF क्र.' : 'CIF number'}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  {/* Pre-filled Bank Name & Branch */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isMr ? 'बँकेचे नाव व शाखा (तुळजापूर)' : 'Bank Name & Branch'}
                    </label>
                    <input
                      type="text"
                      readOnly
                      value="स्टेट बँक ऑफ इंडिया, शाखा: तुळजापूर (SBIN0003674)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-700 text-xs font-medium cursor-not-allowed"
                    />
                  </div>

                  {/* Full Address */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>{isMr ? 'अर्जदाराचा संपूर्ण पत्ता' : 'Applicant Full Address'} <span className="text-rose-500">*</span></span>
                      {autoFilledRecord && <span className="text-[10px] text-emerald-700 font-semibold">✓ ऑटो-फिल झाले</span>}
                    </label>
                    <textarea
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={isMr ? 'घर क्र., गल्ली/रस्ता, गाव/शहर, तुळजापूर, जि. धाराशिव - ४१३६०१' : 'Address with PIN code'}
                      className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${errors.address ? 'border-rose-400 bg-rose-50/50' : autoFilledRecord ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-300'}`}
                    />
                    {errors.address && <p className="text-[11px] text-rose-600 mt-0.5">{errors.address}</p>}
                  </div>
                </div>
              </div>

              {/* Step 3: Dynamic Special Fields for Selected Service */}
              {selectedService.specialFields.length > 0 && (
                <div className="bg-white p-5 rounded-xl border border-blue-200 shadow-xs space-y-4">
                  <h3 className="text-sm font-bold text-blue-900 border-b border-blue-100 pb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center font-bold">३</span>
                      <span>{selectedService.titleMr} - {isMr ? 'विशेष आवश्यक माहिती' : 'Service Specific Fields'}</span>
                    </span>
                    <span className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-medium">
                      {isMr ? 'अर्जासाठीचे विशिष्ट तपशील' : 'Tailored fields'}
                    </span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {selectedService.specialFields.map(field => (
                      <div key={field.id} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isMr ? field.labelMr : field.labelEn}
                          {field.required && <span className="text-rose-500"> *</span>}
                        </label>

                        {field.type === 'select' ? (
                          <select
                            value={customFields[field.id] || ''}
                            onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
                            className={`w-full px-3 py-2 rounded-lg border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 ${errors[field.id] ? 'border-rose-400 bg-rose-50' : 'border-slate-300'}`}
                          >
                            <option value="">{isMr ? '-- निवडा --' : '-- Select --'}</option>
                            {field.options?.map(opt => (
                              <option key={opt.value} value={opt.value}>
                                {isMr ? opt.labelMr : opt.labelEn}
                              </option>
                            ))}
                          </select>
                        ) : field.type === 'textarea' ? (
                          <textarea
                            rows={2}
                            value={customFields[field.id] || ''}
                            onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
                            placeholder={field.placeholderMr}
                            className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${errors[field.id] ? 'border-rose-400 bg-rose-50' : 'border-slate-300'}`}
                          />
                        ) : (
                          <input
                            type={field.type}
                            value={customFields[field.id] || ''}
                            onChange={(e) => handleCustomFieldChange(field.id, e.target.value)}
                            placeholder={field.placeholderMr}
                            className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${errors[field.id] ? 'border-rose-400 bg-rose-50' : 'border-slate-300'}`}
                          />
                        )}

                        {errors[field.id] && (
                          <p className="text-[11px] text-rose-600 mt-0.5">{errors[field.id]}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 4: Documents Checklist & Reason */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs flex items-center justify-center font-bold">४</span>
                  {isMr ? 'आवश्यक कागदपत्रे व अर्जाचे कारण' : 'Required Documents & Reason'}
                </h3>

                {/* Documents Checklist */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    {isMr ? 'सोबत जोडलेली कागदपत्रे (चेकबॉक्स निवडा):' : 'Submitted Documents Checklist:'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedService.requiredDocsMr.map((doc, idx) => {
                      const isChecked = selectedDocs.includes(doc);
                      return (
                        <label
                          key={idx}
                          onClick={() => toggleDoc(doc)}
                          className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer transition text-xs ${isChecked ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950 font-medium' : 'bg-slate-50 border-slate-200 text-slate-700'}`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}} // handled by parent label onClick
                            className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                          />
                          <span>{doc}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Additional Remarks / Reason */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isMr ? 'अतिरिक्त माहिती / कारण (शेरा)' : 'Additional Remarks / Reason'}
                  </label>
                  <textarea
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={isMr ? 'उदा. खाते नियमित व्यवहारासाठी सुरू करणे / त्वरित मदत हवी आहे' : 'Remarks'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {/* Priority and Declaration */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-700">{isMr ? 'प्राधान्य:' : 'Priority:'}</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPriority('normal')}
                        className={`px-2.5 py-1 text-xs rounded font-medium border ${priority === 'normal' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300'}`}
                      >
                        {isMr ? 'सामान्य' : 'Normal'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPriority('urgent')}
                        className={`px-2.5 py-1 text-xs rounded font-medium border ${priority === 'urgent' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-700 border-slate-300'}`}
                      >
                        {isMr ? 'तातडीचे (Urgent)' : 'Urgent'}
                      </button>
                    </div>
                  </div>

                  {/* Digital Consent */}
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={signatureConfirmed}
                      onChange={(e) => setSignatureConfirmed(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>{isMr ? 'खातेदाराने अर्जास प्रत्यक्ष स्वाक्षरी / संमती दिली आहे.' : 'Applicant signed / consented'}</span>
                  </label>
                </div>
              </div>

              {/* Security Banner as requested by prompt */}
              <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{isMr ? 'सुरक्षा व गोपनीयता सूचना:' : 'Security & Privacy Notice:'}</p>
                  <p className="text-[11px] text-amber-800">
                    {isMr
                      ? 'या प्रणालीत OTP, ATM PIN, CVV किंवा बँक पासवर्ड कधीही विचारले किंवा साठवले जात नाहीत. सर्व प्रत्यक्ष आर्थिक व्यवहार केवळ अधिकृत SBI प्रणालीद्वारेच केले जातात.'
                      : 'We never ask or store OTP, ATM PIN, CVV or NetBanking password. Financial transactions are conducted through official bank CBS only.'}
                  </p>
                </div>
              </div>
            </>
          )}

        </div>

        {/* Modal Footer Actions */}
        <div className="bg-white px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          {isReceiptStep ? (
            // Buttons for Step 2: Confirm Receipt and save
            <>
              <button
                type="button"
                onClick={() => setIsReceiptStep(false)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
              >
                {isMr ? '← मागे जा (अर्जातील माहिती बदला)' : '← Back to Form'}
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleConfirmAndSaveApp(false)}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer"
                >
                  {isMr ? '✓ पावती सेव्ह करा व अर्ज तयार करा (हिशोबात ₹१० जमा)' : 'Save Receipt & Create App'}
                </button>

                <button
                  type="button"
                  onClick={() => handleConfirmAndSaveApp(true)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold rounded-xl shadow-md hover:shadow-lg transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{isMr ? '✓ पावती सेव्ह करा व लगेच प्रिंट / PDF' : 'Save & Print A4'}</span>
                </button>
              </div>
            </>
          ) : (
            // Buttons for Step 1: Proceed to Receipt
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
              >
                {isMr ? 'रद्द करा' : 'Cancel'}
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleProceedToReceipt(false)}
                  className="px-5 py-2.5 bg-blue-700 hover:bg-blue-600 text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer"
                >
                  {isMr ? '🧾 पावती सेव्ह करा व अर्ज तयार करा (शुल्क ₹१०)' : 'Proceed to Receipt & Save (₹10)'}
                </button>

                <button
                  type="button"
                  onClick={() => handleProceedToReceipt(true)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold rounded-xl shadow-md hover:shadow-lg transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{isMr ? '🧾 पावती सेव्ह व थेट प्रिंट / PDF (शुल्क ₹१०)' : 'Proceed & Print'}</span>
                </button>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
};
