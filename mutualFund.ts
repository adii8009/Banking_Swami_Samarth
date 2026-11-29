export type MfAssetClass = 'equity' | 'debt' | 'others';

export type MfRiskProfile = 'conservative' | 'moderate' | 'aggressive';

export type MfKycStatus = 'verified' | 'pending' | 'in_progress';

export type MfInvestmentType = 'sip' | 'lumpsum';

export type MfInvestmentStatus = 'active' | 'paused' | 'stopped';

export type MfActiveModuleId =
  | 'onboarding'
  | 'sip_tracking'
  | 'commission'
  | 'portfolio_review'
  | 'goal_planning'
  | 'fund_research'
  | 'client_crm'
  | 'compliance'
  | 'reports'
  | 'calculators'
  | 'client_education'
  | 'quotation';

export interface MfClient {
  id: string;
  name: string;
  mobile: string;
  email: string;
  pan: string;
  aadhaarLast4: string;
  city: string;
  bankName: string;
  accountLast4: string;
  ifsc: string;
  nomineeName: string;
  nomineeRelation: string;
  riskProfile: MfRiskProfile;
  kycStatus: MfKycStatus;
  onboardedAt: string; // YYYY-MM-DD
}

export interface MfInvestment {
  id: string;
  clientId: string;
  folioNumber: string;
  amcName: string;
  schemeName: string;
  categoryLabel: string;
  assetClass: MfAssetClass;
  investmentType: MfInvestmentType;
  monthlySipAmount: number; // 0 for lumpsum
  sipDay: number; // 1..28
  installmentsPaid: number;
  investedAmount: number;
  currentValue: number;
  status: MfInvestmentStatus;
  startDate: string; // YYYY-MM-DD
  isElssTaxSaver?: boolean;
}

export interface MfCommissionEntry {
  id: string;
  amcName: string;
  schemeName: string;
  clientName: string;
  commissionType: 'trail' | 'upfront';
  aumBase: number;
  ratePercent: number;
  amount: number;
  payoutMonth: string; // YYYY-MM
  status: 'received' | 'pending';
}

export interface MfFinancialGoal {
  id: string;
  clientId: string;
  goalName: string;
  goalCategory: 'retirement' | 'education' | 'home' | 'marriage' | 'wealth';
  targetAmountToday: number;
  targetYear: number;
  inflationPercent: number;
  expectedReturnPercent: number;
  currentSaved: number;
  linkedMonthlySip: number;
}

export interface MfCrmTask {
  id: string;
  clientId: string;
  clientName: string;
  stage: 'prospect' | 'active' | 'review_due' | 'completed';
  priority: 'high' | 'medium' | 'low';
  dueDate: string; // YYYY-MM-DD
  title: string;
  notes: string;
}

export interface MfComplianceRecord {
  clientId: string;
  panAadhaarLinked: boolean;
  ckycValidated: boolean;
  fatcaDeclared: boolean;
  nomineeRegistered: boolean;
  riskProfileValid: boolean;
  bankMandateActive: boolean;
  lastAuditedDate: string;
}

export interface MfAdvisorConfig {
  advisorName: string;
  arnCode: string;
  euinCode: string;
  branchName: string;
}

export interface MfResearchScheme {
  id: string;
  amcName: string;
  schemeName: string;
  assetClass: MfAssetClass;
  subCategory: string;
  nav: number;
  aumCrores: number;
  cagr1Y: number;
  cagr3Y: number;
  cagr5Y: number;
  expenseRatio: number;
  riskometer: 'Low' | 'Moderate' | 'Moderately High' | 'High' | 'Very High';
  minSip: number;
  rating: 3 | 4 | 5;
  isElss?: boolean;
  isEtf?: boolean;
  etfSymbol?: string;
}

export interface MfQuotationItem {
  id: string;
  schemeName: string;
  amcName: string;
  assetClass: MfAssetClass;
  investmentType: MfInvestmentType;
  amount: number; // monthly SIP amount or lumpsum amount
  expectedReturnPct: number;
  tenureYears: number;
  projectedInvested: number;
  projectedValue: number;
  isEtf?: boolean;
  etfSymbol?: string;
}

export type MfQuotationStatus = 'draft' | 'sent' | 'accepted';

export interface MfQuotation {
  id: string;
  quoteNumber: string;
  createdAt: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD
  clientId?: string;
  clientName: string;
  clientMobile: string;
  clientCity: string;
  title: string;
  notes: string;
  items: MfQuotationItem[];
  totalMonthlySip: number;
  totalLumpsum: number;
  totalProjectedInvested: number;
  totalProjectedMaturity: number;
  status: MfQuotationStatus;
}

export interface MfToolkitState {
  clients: MfClient[];
  investments: MfInvestment[];
  commissions: MfCommissionEntry[];
  goals: MfFinancialGoal[];
  crmTasks: MfCrmTask[];
  compliance: Record<string, MfComplianceRecord>;
  advisorConfig: MfAdvisorConfig;
  quotations: MfQuotation[];
}
