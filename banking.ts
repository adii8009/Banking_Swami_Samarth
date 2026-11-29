export type ServiceSector = 'bank' | 'grampanchayat';

export type ServiceCategory = 
  // Banking Categories
  | 'account' 
  | 'card_cheque' 
  | 'digital' 
  | 'grievance'
  // Gram Panchayat Categories
  | 'gp_certificates'
  | 'gp_tax'
  | 'gp_welfare'
  | 'gp_permissions'
  | 'gp_grievance';

export type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'completed' | 'rejected';

export interface SpecialFieldConfig {
  id: string;
  labelMr: string;
  labelEn: string;
  type: 'text' | 'number' | 'date' | 'select' | 'textarea';
  placeholderMr?: string;
  options?: { value: string; labelMr: string; labelEn: string }[];
  required?: boolean;
}

export interface ServiceDefinition {
  id: string;
  sector?: ServiceSector; // 'bank' | 'grampanchayat'
  category: ServiceCategory;
  categoryNameMr: string;
  categoryNameEn: string;
  titleMr: string;
  titleEn: string;
  descriptionMr: string;
  iconName: string;
  requiredDocsMr: string[];
  formalSubjectMr: string;
  formalLetterBodyMr: string;
  specialFields: SpecialFieldConfig[];
  priority?: 'normal' | 'urgent' | 'high';
  departmentMr?: string;
  authorityRecipientMr?: string;
}

export interface ApplicationHistoryEntry {
  timestamp: string;
  status: ApplicationStatus;
  note: string;
  updatedBy: string;
}

export interface BankingApplication {
  id: string; // e.g. SSBP-2026-0842 or GP-2026-0101
  sector?: ServiceSector; // 'bank' | 'grampanchayat' (default: 'bank')
  serviceId: string;
  serviceTitleMr: string;
  serviceTitleEn: string;
  serviceCategory: ServiceCategory;
  categoryNameMr: string;
  
  // Applicant details
  applicantName: string;
  guardianName: string; // वडिलांचे / पतीचे नाव
  address: string;
  mobileNumber: string;
  email?: string;
  
  // Bank details (बँकिंग तपशील)
  bankName: string; // स्टेट बँक ऑफ इंडिया तुळजापूर
  branchName: string; // तुळजापूर
  ifscCode: string; // SBIN0003674
  accountNumber: string; // Safe, unmasked when authorized
  cifNumber?: string;

  // Gram Panchayat details (ग्रामपंचायत तपशील)
  gramPanchayatName?: string; // उदा. तुळजापूर / रायखेल / मंगरूळ
  wardNumber?: string; // वॉर्ड / प्रभाग / गट क्र.
  propertyNumber?: string; // मिळकत / घर क्र. / नमुना ८ मालमत्ता क्र.
  certificateType?: string; // दाखल्याचा प्रकार (उदा. DRD दाखला, जन्म दाखला, मृत्यू दाखला, रहिवासी)

  // DRD (दारिद्र्य रेषेखालील दाखला / Below Poverty Line) तपशील
  applicantNameEn?: string; // e.g. TUKARAM MATHURAM JADHAV
  villageName?: string; // e.g. RAIKHEL
  talukaName?: string; // e.g. TULJAPUR
  districtName?: string; // e.g. OSMANABAD
  bplYear?: string; // e.g. 2007
  bplListNo?: string; // e.g. 12
  dispatchNo?: string; // e.g. MH-BPL/2026/00024
  verificationToken?: string; // e.g. 22726610XSm747
  
  // Application details
  applicationDate: string; // ISO
  formattedDateMr: string;
  status: ApplicationStatus;
  priority: 'normal' | 'urgent' | 'high';
  reason: string;
  documentsSubmitted: string[];
  customFieldsData: Record<string, string>;
  
  // Fee & Payment Details (रु. १०/- प्रति अर्ज)
  serviceFee?: number;
  paymentMode?: 'cash' | 'online';
  paymentStatus?: 'paid' | 'waived';

  // Receipt details (पावती तपशील)
  receiptNumber?: string; // e.g. REC-2026-0041
  receiptGeneratedAt?: string; // ISO
  receiptAmount?: number; // 10
  receiptStatus?: 'issued' | 'cancelled' | 'pending';

  // System metadata
  operatorName: string;
  operatorCode: string;
  signatureConfirmed: boolean;
  history: ApplicationHistoryEntry[];
}

export type CashbookCategory = 
  | 'app_fee' 
  | 'xerox_print' 
  | 'other_income' 
  | 'staff_salary'
  | 'loan_emi'
  | 'pigmy'
  | 'utility_bills'
  | 'paper_rim' 
  | 'printer_ink' 
  | 'internet_bill' 
  | 'tea_refreshment' 
  | 'stationery' 
  | 'other_expense';

export interface CashbookEntry {
  id: string;
  timestamp: string; // ISO
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense';
  amount: number;
  title: string;
  category: CashbookCategory;
  categoryNameMr: string;
  paymentMode: 'cash' | 'online';
  applicationId?: string;
  receiptId?: string; // e.g. REC-2026-0041
  notes?: string;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  actionMr: string;
  detailsMr: string;
  user: string;
  role: string;
  applicationId?: string;
}

export interface FilterOptions {
  searchQuery: string;
  category: ServiceCategory | 'all';
  status: ApplicationStatus | 'all';
  startDate?: string;
  endDate?: string;
}

// ===================== SBI KIOSK Banking KO Transaction Register =====================
export type KioskTransactionType = 
  | 'AEPS Withdrawal' 
  | 'Money Transfer' 
  | 'Cash Deposit' 
  | 'Mini Statement' 
  | 'Balance Enquiry'
  | 'Card Withdrawal'
  | 'Other';

export type KioskTransactionStatus = 'Success' | 'Failure' | 'Pending';

export interface KioskTransaction {
  id: string; // e.g. "TXN-001"
  srNo: number;
  dateTime: string; // e.g. "10-11-2026 08:45:57 AM"
  referenceNumber: string; // e.g. "63140845144500024222"
  typeOfTransaction: KioskTransactionType | string;
  customerName: string; // e.g. "Mr. ANIL KASHINATH THAVARE"
  fromAccount: string; // e.g. "XXXXXX43591"
  toAccount: string; // e.g. "XXXXXX59469"
  amount: number; // e.g. 4000
  customerCharge: number; // 0
  journalNumber?: string; // e.g. "926600351"
  status: KioskTransactionStatus;
  reversalStatus?: string; // e.g. "null"
  settlementAccount: string; // e.g. "BC"
  koHolding: number; // e.g. -237529
  koHoldingMissing?: boolean; // true when PDF/CSV cell literally says NA / null / empty
  cspId: string; // e.g. "1A69B773"
  remarks?: string;
  // Financial & Audit impact fields (पैसे वाढले की कमी झाले)
  cashImpact?: 'increase' | 'decrease' | 'none'; // वाढ (+), कमी (-), किंवा बदल नाही (₹०)
  cashImpactNoteMr?: string; // उदा. 'गल्ल्यातील रोख कमी: -₹४,००० (बँकेत जमा)', 'रोख वाढ: +₹१०,०००'
  bankAccountImpact?: 'increase' | 'decrease' | 'none'; // ऑपरेटर बँक सेटलमेंट खात्यातील बदल
  isVerified?: boolean; // व्यवहार बरोबर पडताळणी झाली
  dateKey?: string; // e.g. '10-11-2026'
  // AI categorization metadata
  rawTypeOfTransaction?: string; // Original type string from PDF before AI normalization
  aiCategorized?: boolean;
  aiCategoryConfidence?: 'high' | 'medium' | 'low';
  aiCategoryReasonMr?: string;
}

export interface KioskDailySummary {
  date: string; // e.g. "10-11-2026"
  dateFormattedMr: string;
  koId: string;
  totalTxns: number;
  successTxns: number;
  failureTxns: number;
  totalCredits: number; // Cash received / Money Transfer
  totalDebits: number; // Cash disbursed / AEPS Withdrawal
  netBalance: number; // Net cash position (Credits - Debits)
  bankCredit: number; // Bank settlement account credited (AEPS)
  bankDebit: number; // Bank settlement account debited (Transfer)
  netBankBalance: number; // Net Bank position
  totalAmount: number;
}

export interface SavedKioskReportMeta {
  dateKey: string; // e.g. "10-11-2026"
  koId: string;
  fileName: string;
  uploadedAt: string; // ISO
  totalCount: number;
  successCount: number;
  failureCount: number;
  netCashChange: number;
  netBankChange: number;
}


