export type BachatGatTxnType =
  | 'share_deposit'      // मासिक शेअर्स जमा (₹2,000)
  | 'loan_disbursed'     // नवीन कर्ज वाटप
  | 'loan_repayment'     // कर्ज मुद्दल + १% मासिक व्याज परतफेड
  | 'fd_deposit'         // नवीन FD गुंतवणूक (१०% वार्षिक)
  | 'fd_withdrawal'      // FD परिपक्व / बंद परतफेड
  | 'dividend_payout'    // वार्षिक लाभांश / डिविडंट वाटप
  | 'bank_interest'      // बँक खाते व्याज जमा
  | 'other_expense';     // इतर खर्च (मीटिंग, स्टेशनरी, बँक चार्जेस इ.)

export type BachatGatEntrySource = 'director_direct' | 'member_verified';

export interface BachatGatMember {
  id: string;            // e.g. "BG-01" .. "BG-50"
  memberNo: number;      // 1 .. 50
  accountNumber: string; // e.g. "BG-1001" .. "BG-1050"
  name: string;          // e.g. "सभासद १" (editable)
  mobile?: string;
  active: boolean;
}

export interface BachatGatLoan {
  id: string;
  memberId: string;
  principal: number;           // मूळ कर्ज रक्कम
  outstandingPrincipal: number;// शिल्लक मुद्दल
  monthlyRatePct: number;      // 1 (%)
  interestPaidTotal: number;   // आत्तापर्यंत मिळालेले व्याज
  startDate: string;           // YYYY-MM-DD
  status: 'active' | 'closed';
  disbursementMode?: 'cash' | 'bank';
  chequeNumber?: string;       // बँक वाटपासाठी अनिवार्य चेक नंबर
  witnessMemberIds?: string[]; // रोख वाटपासाठी इतर दोन साक्षीदार सभासद
  witnessSummary?: string;     // दोन सभासद समोर व्यवहार झाल्याची नोंद
  notes?: string;
}

export interface BachatGatFd {
  id: string;
  memberId: string;            // Member ID or 'GROUP_FD' for collective group FD
  holderLabel?: string;        // Cached label
  principal: number;           // FD रक्कम
  annualRatePct: number;       // 10 (%)
  tenureMonths: number;        // e.g. 12
  startDate: string;           // YYYY-MM-DD
  status: 'active' | 'closed';
  closedDate?: string;
  settledInterest?: number;
  notes?: string;
}

export interface BachatGatTransaction {
  id: string;
  date: string;                // YYYY-MM-DD
  monthKey: string;            // YYYY-MM (for monthly share tracking)
  memberId: string;            // Member ID or 'GROUP_FD' or 'GROUP_ACCOUNT'
  type: BachatGatTxnType;
  amount: number;              // Total amount of the entry
  principalPart?: number;      // For loan_repayment or fd_withdrawal
  interestPart?: number;       // For loan_repayment (1%) or fd_withdrawal (10% p.a.)
  loanId?: string;
  fdId?: string;
  paymentMode: 'cash' | 'bank';
  chequeNumber?: string;       // बँक चेक नंबर
  witnessMemberIds?: string[]; // साक्षीदार सभासद IDs
  witnessSummary?: string;     // इतर दोन सभासद समोर रोख व्यवहार नोंद
  notes?: string;
  entrySource?: BachatGatEntrySource; // 'director_direct' (संचालक नोंद) किंवा 'member_verified' (सभासद नोंद · संचालक प्रमाणित)
  verifiedFromClaimId?: string;       // सभासद हप्ता नोंदीवरून मंजूर केलेला ID
  createdAt: string;           // ISO timestamp
}

export interface BachatGatConfig {
  groupName: string;
  bankAccountNumber?: string;
  ifscCode?: string;
  bankNameBranch?: string;
  totalMembersTarget: number;          // 50
  monthlyShareAmount: number;          // 2000
  loanMonthlyInterestRatePct: number;  // 1 (% per month)
  fdAnnualInterestRatePct: number;     // 10 (% per year)
}

export interface BachatGatState {
  config: BachatGatConfig;
  members: BachatGatMember[];
  loans: BachatGatLoan[];
  fds: BachatGatFd[];
  transactions: BachatGatTransaction[];
}

export interface MemberFinancialSummary {
  member: BachatGatMember;
  totalSharesDeposited: number;
  shareMonthsCount: number;
  paidSelectedMonth: boolean;
  selectedMonthShareAmount: number;
  selectedMonthEntrySource?: BachatGatEntrySource;
  activeLoanPrincipal: number;
  totalLoanDisbursed: number;
  totalLoanPrincipalRepaid: number;
  totalLoanInterestPaid: number;
  monthlyLoanInterestDue: number; // activeLoanPrincipal * (rate / 100)
  activeFdPrincipal: number;
  annualFdInterestExpected: number; // activeFdPrincipal * (rate / 100)
  accruedFdInterestToDate: number;
  totalDividendReceived: number;
  txnCount: number;
}

export interface ConsolidatedBachatGatSummary {
  totalMembersCount: number;
  activeMembersCount: number;
  selectedMonthPaidCount: number;
  selectedMonthCollectedAmount: number;
  selectedMonthExpectedAmount: number;
  selectedMonthPendingAmount: number;
  totalSharesAllTime: number;
  totalLoansDisbursed: number;
  totalLoanOutstanding: number;
  totalMonthlyLoanInterestExpected: number;
  totalLoanInterestCollected: number;
  activeFdCount: number;
  totalActiveFdPrincipal: number;
  totalAnnualFdInterestExpected: number;
  totalAccruedFdInterest: number;
  totalFdInterestSettled: number;
  totalDividendPaid: number;
  totalBankInterestEarned: number;
  totalOtherExpenses: number;
  netCashBalanceInHand: number;
}
