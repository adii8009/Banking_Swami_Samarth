import {
  MfToolkitState,
  MfClient,
  MfInvestment,
  MfCommissionEntry,
  MfFinancialGoal,
  MfCrmTask,
  MfComplianceRecord,
  MfResearchScheme,
  MfAssetClass,
  MfQuotation,
  MfQuotationItem
} from '../types/mutualFund';

export const MF_STORAGE_KEY = 'swami_samarth_mutual_fund_v1';

export const MF_RESEARCH_SCHEMES: MfResearchScheme[] = [
  // --- EQUITY: LARGE CAP ---
  {
    id: 'SCH-01',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Bluechip Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Large Cap',
    nav: 89.45,
    aumCrores: 51420,
    cagr1Y: 16.8,
    cagr3Y: 15.4,
    cagr5Y: 17.6,
    expenseRatio: 1.48,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-02',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'ICICI Pru Bluechip Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Large Cap',
    nav: 106.8,
    aumCrores: 64850,
    cagr1Y: 19.2,
    cagr3Y: 18.4,
    cagr5Y: 20.1,
    expenseRatio: 1.44,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-03',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Top 100 Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Large Cap',
    nav: 1124.6,
    aumCrores: 36910,
    cagr1Y: 18.5,
    cagr3Y: 17.9,
    cagr5Y: 19.3,
    expenseRatio: 1.56,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-04',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India Large Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Large Cap',
    nav: 88.95,
    aumCrores: 34780,
    cagr1Y: 20.1,
    cagr3Y: 20.4,
    cagr5Y: 21.8,
    expenseRatio: 1.58,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-05',
    amcName: 'Mirae Asset Mutual Fund',
    schemeName: 'Mirae Asset Large Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Large Cap',
    nav: 109.4,
    aumCrores: 40120,
    cagr1Y: 15.6,
    cagr3Y: 13.8,
    cagr5Y: 16.4,
    expenseRatio: 1.51,
    riskometer: 'Very High',
    minSip: 500,
    rating: 4
  },
  {
    id: 'SCH-06',
    amcName: 'Canara Robeco Mutual Fund',
    schemeName: 'Canara Robeco Bluechip Equity Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Large Cap',
    nav: 61.75,
    aumCrores: 14950,
    cagr1Y: 17.9,
    cagr3Y: 15.8,
    cagr5Y: 18.7,
    expenseRatio: 1.62,
    riskometer: 'Very High',
    minSip: 1000,
    rating: 5
  },

  // --- EQUITY: FLEXI CAP & MULTI CAP ---
  {
    id: 'SCH-07',
    amcName: 'Parag Parikh Mutual Fund',
    schemeName: 'Parag Parikh Flexi Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Flexi Cap',
    nav: 84.12,
    aumCrores: 88210,
    cagr1Y: 21.4,
    cagr3Y: 19.6,
    cagr5Y: 23.1,
    expenseRatio: 1.32,
    riskometer: 'Very High',
    minSip: 1000,
    rating: 5
  },
  {
    id: 'SCH-08',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Flexi Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Flexi Cap',
    nav: 1912.35,
    aumCrores: 67400,
    cagr1Y: 23.2,
    cagr3Y: 23.8,
    cagr5Y: 25.4,
    expenseRatio: 1.42,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-09',
    amcName: 'Kotak Mutual Fund',
    schemeName: 'Kotak Flexicap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Flexi Cap',
    nav: 82.6,
    aumCrores: 51920,
    cagr1Y: 18.4,
    cagr3Y: 16.7,
    cagr5Y: 18.9,
    expenseRatio: 1.46,
    riskometer: 'Very High',
    minSip: 100,
    rating: 4
  },
  {
    id: 'SCH-10',
    amcName: 'Quant Mutual Fund',
    schemeName: 'Quant Flexi Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Flexi Cap',
    nav: 102.45,
    aumCrores: 7320,
    cagr1Y: 19.8,
    cagr3Y: 21.6,
    cagr5Y: 29.8,
    expenseRatio: 1.72,
    riskometer: 'Very High',
    minSip: 1000,
    rating: 4
  },
  {
    id: 'SCH-11',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India Multi Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Multi Cap',
    nav: 292.1,
    aumCrores: 39400,
    cagr1Y: 24.1,
    cagr3Y: 25.2,
    cagr5Y: 26.8,
    expenseRatio: 1.54,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-12',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Multicap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Multi Cap',
    nav: 16.45,
    aumCrores: 18650,
    cagr1Y: 19.5,
    cagr3Y: 18.1,
    cagr5Y: 19.4,
    expenseRatio: 1.66,
    riskometer: 'Very High',
    minSip: 500,
    rating: 4
  },

  // --- EQUITY: MID CAP ---
  {
    id: 'SCH-13',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Mid-Cap Opportunities Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Mid Cap',
    nav: 182.34,
    aumCrores: 74900,
    cagr1Y: 24.6,
    cagr3Y: 26.8,
    cagr5Y: 27.4,
    expenseRatio: 1.42,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-14',
    amcName: 'Kotak Mutual Fund',
    schemeName: 'Kotak Emerging Equity Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Mid Cap',
    nav: 132.7,
    aumCrores: 51200,
    cagr1Y: 25.2,
    cagr3Y: 24.3,
    cagr5Y: 26.9,
    expenseRatio: 1.45,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-15',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Magnum Midcap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Mid Cap',
    nav: 234.15,
    aumCrores: 21480,
    cagr1Y: 21.8,
    cagr3Y: 22.1,
    cagr5Y: 26.2,
    expenseRatio: 1.64,
    riskometer: 'Very High',
    minSip: 500,
    rating: 4
  },
  {
    id: 'SCH-16',
    amcName: 'Motilal Oswal Mutual Fund',
    schemeName: 'Motilal Oswal Midcap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Mid Cap',
    nav: 104.9,
    aumCrores: 24600,
    cagr1Y: 31.4,
    cagr3Y: 31.8,
    cagr5Y: 31.2,
    expenseRatio: 1.58,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-17',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India Growth Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Mid Cap',
    nav: 4125.8,
    aumCrores: 34900,
    cagr1Y: 26.4,
    cagr3Y: 27.1,
    cagr5Y: 28.5,
    expenseRatio: 1.56,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-18',
    amcName: 'Axis Mutual Fund',
    schemeName: 'Axis Midcap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Mid Cap',
    nav: 109.25,
    aumCrores: 29800,
    cagr1Y: 22.3,
    cagr3Y: 18.6,
    cagr5Y: 22.4,
    expenseRatio: 1.54,
    riskometer: 'Very High',
    minSip: 100,
    rating: 4
  },

  // --- EQUITY: SMALL CAP ---
  {
    id: 'SCH-19',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India Small Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Small Cap',
    nav: 168.9,
    aumCrores: 60120,
    cagr1Y: 22.9,
    cagr3Y: 25.4,
    cagr5Y: 31.2,
    expenseRatio: 1.46,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-20',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Small Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Small Cap',
    nav: 179.6,
    aumCrores: 33400,
    cagr1Y: 20.5,
    cagr3Y: 21.7,
    cagr5Y: 26.8,
    expenseRatio: 1.57,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-21',
    amcName: 'Quant Mutual Fund',
    schemeName: 'Quant Small Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Small Cap',
    nav: 258.4,
    aumCrores: 28900,
    cagr1Y: 23.8,
    cagr3Y: 26.4,
    cagr5Y: 38.6,
    expenseRatio: 1.59,
    riskometer: 'Very High',
    minSip: 1000,
    rating: 5
  },
  {
    id: 'SCH-22',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Small Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Small Cap',
    nav: 141.3,
    aumCrores: 33800,
    cagr1Y: 21.2,
    cagr3Y: 23.9,
    cagr5Y: 27.9,
    expenseRatio: 1.56,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-23',
    amcName: 'Tata Mutual Fund',
    schemeName: 'Tata Small Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Small Cap',
    nav: 41.85,
    aumCrores: 9650,
    cagr1Y: 24.4,
    cagr3Y: 24.8,
    cagr5Y: 29.4,
    expenseRatio: 1.68,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-24',
    amcName: 'Axis Mutual Fund',
    schemeName: 'Axis Small Cap Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Small Cap',
    nav: 103.65,
    aumCrores: 23900,
    cagr1Y: 20.1,
    cagr3Y: 20.9,
    cagr5Y: 26.1,
    expenseRatio: 1.58,
    riskometer: 'Very High',
    minSip: 100,
    rating: 4
  },

  // --- EQUITY: ELSS TAX SAVER (80C) ---
  {
    id: 'SCH-25',
    amcName: 'Mirae Asset Mutual Fund',
    schemeName: 'Mirae Asset ELSS Tax Saver Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'ELSS Tax Saver',
    nav: 47.25,
    aumCrores: 24800,
    cagr1Y: 18.2,
    cagr3Y: 16.9,
    cagr5Y: 20.5,
    expenseRatio: 1.56,
    riskometer: 'Very High',
    minSip: 500,
    rating: 4,
    isElss: true
  },
  {
    id: 'SCH-26',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Long Term Equity Fund (ELSS) - Regular Growth',
    assetClass: 'equity',
    subCategory: 'ELSS Tax Saver',
    nav: 421.8,
    aumCrores: 27650,
    cagr1Y: 20.4,
    cagr3Y: 22.1,
    cagr5Y: 22.8,
    expenseRatio: 1.54,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5,
    isElss: true
  },
  {
    id: 'SCH-27',
    amcName: 'Parag Parikh Mutual Fund',
    schemeName: 'Parag Parikh ELSS Tax Saver Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'ELSS Tax Saver',
    nav: 30.85,
    aumCrores: 4650,
    cagr1Y: 20.9,
    cagr3Y: 19.8,
    cagr5Y: 22.4,
    expenseRatio: 1.71,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5,
    isElss: true
  },
  {
    id: 'SCH-28',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC ELSS Tax Saver Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'ELSS Tax Saver',
    nav: 1365.4,
    aumCrores: 16200,
    cagr1Y: 22.1,
    cagr3Y: 21.9,
    cagr5Y: 22.3,
    expenseRatio: 1.67,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5,
    isElss: true
  },
  {
    id: 'SCH-29',
    amcName: 'Quant Mutual Fund',
    schemeName: 'Quant ELSS Tax Saver Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'ELSS Tax Saver',
    nav: 376.1,
    aumCrores: 10940,
    cagr1Y: 18.6,
    cagr3Y: 20.8,
    cagr5Y: 31.4,
    expenseRatio: 1.71,
    riskometer: 'Very High',
    minSip: 500,
    rating: 4,
    isElss: true
  },

  // --- EQUITY: INDEX & SECTORAL ---
  {
    id: 'SCH-30',
    amcName: 'UTI Mutual Fund',
    schemeName: 'UTI Nifty 50 Index Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Index Fund',
    nav: 164.25,
    aumCrores: 21800,
    cagr1Y: 16.1,
    cagr3Y: 14.5,
    cagr5Y: 16.9,
    expenseRatio: 0.31,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-31',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Index Fund - Nifty 50 Plan Regular',
    assetClass: 'equity',
    subCategory: 'Index Fund',
    nav: 229.8,
    aumCrores: 18400,
    cagr1Y: 15.9,
    cagr3Y: 14.4,
    cagr5Y: 16.7,
    expenseRatio: 0.40,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-32',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Nifty Next 50 Index Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Index Fund',
    nav: 18.92,
    aumCrores: 2950,
    cagr1Y: 24.5,
    cagr3Y: 19.2,
    cagr5Y: 20.4,
    expenseRatio: 0.68,
    riskometer: 'Very High',
    minSip: 500,
    rating: 4
  },
  {
    id: 'SCH-33',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'ICICI Pru Technology Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Sectoral / Thematic',
    nav: 212.4,
    aumCrores: 14200,
    cagr1Y: 26.8,
    cagr3Y: 14.2,
    cagr5Y: 25.9,
    expenseRatio: 1.72,
    riskometer: 'Very High',
    minSip: 100,
    rating: 4
  },
  {
    id: 'SCH-34',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Healthcare Opportunities Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Sectoral / Thematic',
    nav: 412.75,
    aumCrores: 3640,
    cagr1Y: 31.2,
    cagr3Y: 21.6,
    cagr5Y: 26.4,
    expenseRatio: 1.91,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-35',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI PSU Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Sectoral / Thematic',
    nav: 32.8,
    aumCrores: 4920,
    cagr1Y: 28.4,
    cagr3Y: 31.5,
    cagr5Y: 27.6,
    expenseRatio: 1.88,
    riskometer: 'Very High',
    minSip: 500,
    rating: 4
  },

  // --- DEBT: LIQUID, SHORT DURATION, CORPORATE BOND, GILT ---
  {
    id: 'SCH-36',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'ICICI Pru Short Term Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Short Duration Debt',
    nav: 58.62,
    aumCrores: 19840,
    cagr1Y: 7.9,
    cagr3Y: 7.2,
    cagr5Y: 7.5,
    expenseRatio: 0.98,
    riskometer: 'Moderate',
    minSip: 1000,
    rating: 5
  },
  {
    id: 'SCH-37',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Liquid Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Liquid Debt',
    nav: 4920.15,
    aumCrores: 64200,
    cagr1Y: 7.3,
    cagr3Y: 6.4,
    cagr5Y: 5.9,
    expenseRatio: 0.30,
    riskometer: 'Low',
    minSip: 1000,
    rating: 4
  },
  {
    id: 'SCH-38',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Liquid Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Liquid Debt',
    nav: 3945.6,
    aumCrores: 71800,
    cagr1Y: 7.2,
    cagr3Y: 6.3,
    cagr5Y: 5.8,
    expenseRatio: 0.28,
    riskometer: 'Low',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-39',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'ICICI Pru Liquid Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Liquid Debt',
    nav: 372.4,
    aumCrores: 48600,
    cagr1Y: 7.3,
    cagr3Y: 6.4,
    cagr5Y: 5.9,
    expenseRatio: 0.29,
    riskometer: 'Low',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-40',
    amcName: 'Kotak Mutual Fund',
    schemeName: 'Kotak Corporate Bond Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Corporate Bond',
    nav: 3610.45,
    aumCrores: 14120,
    cagr1Y: 8.1,
    cagr3Y: 7.0,
    cagr5Y: 7.2,
    expenseRatio: 0.65,
    riskometer: 'Moderate',
    minSip: 1000,
    rating: 4
  },
  {
    id: 'SCH-41',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Corporate Bond Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Corporate Bond',
    nav: 31.42,
    aumCrores: 32500,
    cagr1Y: 8.2,
    cagr3Y: 7.1,
    cagr5Y: 7.4,
    expenseRatio: 0.61,
    riskometer: 'Moderate',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-42',
    amcName: 'Axis Mutual Fund',
    schemeName: 'Axis Banking & PSU Debt Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Banking & PSU Debt',
    nav: 2540.9,
    aumCrores: 13800,
    cagr1Y: 7.7,
    cagr3Y: 6.7,
    cagr5Y: 6.9,
    expenseRatio: 0.63,
    riskometer: 'Moderate',
    minSip: 1000,
    rating: 4
  },
  {
    id: 'SCH-43',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Magnum Gilt Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Gilt / Govt Sec',
    nav: 64.15,
    aumCrores: 10450,
    cagr1Y: 9.2,
    cagr3Y: 7.4,
    cagr5Y: 7.6,
    expenseRatio: 0.94,
    riskometer: 'Moderate',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-44',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'ICICI Pru All Seasons Bond Fund - Regular Growth',
    assetClass: 'debt',
    subCategory: 'Dynamic Bond',
    nav: 35.8,
    aumCrores: 13400,
    cagr1Y: 8.4,
    cagr3Y: 7.3,
    cagr5Y: 7.8,
    expenseRatio: 1.18,
    riskometer: 'Moderate',
    minSip: 100,
    rating: 5
  },

  // --- OTHERS: HYBRID / BALANCED ADVANTAGE / MULTI-ASSET / GOLD & SILVER ---
  {
    id: 'SCH-45',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Equity Hybrid Fund - Regular Growth',
    assetClass: 'others',
    subCategory: 'Aggressive Hybrid',
    nav: 278.4,
    aumCrores: 71300,
    cagr1Y: 15.1,
    cagr3Y: 13.8,
    cagr5Y: 15.6,
    expenseRatio: 1.41,
    riskometer: 'High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-46',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Balanced Advantage Fund - Regular Growth',
    assetClass: 'others',
    subCategory: 'Balanced Advantage',
    nav: 512.3,
    aumCrores: 96400,
    cagr1Y: 19.6,
    cagr3Y: 20.8,
    cagr5Y: 21.9,
    expenseRatio: 1.35,
    riskometer: 'High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-47',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'ICICI Pru Balanced Advantage Fund - Regular Growth',
    assetClass: 'others',
    subCategory: 'Balanced Advantage',
    nav: 71.2,
    aumCrores: 61500,
    cagr1Y: 15.8,
    cagr3Y: 14.9,
    cagr5Y: 16.2,
    expenseRatio: 1.44,
    riskometer: 'High',
    minSip: 100,
    rating: 5
  },
  {
    id: 'SCH-48',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'ICICI Pru Multi-Asset Fund - Regular Growth',
    assetClass: 'others',
    subCategory: 'Multi-Asset (Equity+Debt+Gold)',
    nav: 712.85,
    aumCrores: 50120,
    cagr1Y: 17.6,
    cagr3Y: 18.4,
    cagr5Y: 21.1,
    expenseRatio: 1.44,
    riskometer: 'High',
    minSip: 1000,
    rating: 5
  },
  {
    id: 'SCH-49',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Gold Fund - Regular Growth',
    assetClass: 'others',
    subCategory: 'Gold / Silver FoF',
    nav: 26.8,
    aumCrores: 3150,
    cagr1Y: 22.8,
    cagr3Y: 15.9,
    cagr5Y: 13.4,
    expenseRatio: 0.42,
    riskometer: 'High',
    minSip: 500,
    rating: 4
  },
  {
    id: 'SCH-50',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India Silver ETF FoF - Regular Growth',
    assetClass: 'others',
    subCategory: 'Gold / Silver FoF',
    nav: 18.45,
    aumCrores: 1920,
    cagr1Y: 24.1,
    cagr3Y: 16.2,
    cagr5Y: 14.5,
    expenseRatio: 0.56,
    riskometer: 'Very High',
    minSip: 100,
    rating: 4
  },

  // --- ETFs (EXCHANGE TRADED FUNDS: EQUITY, SECTORAL, GLOBAL, GOLD/SILVER, LIQUID) ---
  {
    id: 'SCH-51',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India ETF Nifty 50 BeES',
    assetClass: 'equity',
    subCategory: 'Equity Index ETF',
    nav: 274.85,
    aumCrores: 38450,
    cagr1Y: 16.5,
    cagr3Y: 14.9,
    cagr5Y: 17.3,
    expenseRatio: 0.04,
    riskometer: 'Very High',
    minSip: 275,
    rating: 5,
    isEtf: true,
    etfSymbol: 'NIFTYBEES'
  },
  {
    id: 'SCH-52',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India ETF Nifty Bank BeES',
    assetClass: 'equity',
    subCategory: 'Sectoral ETF',
    nav: 534.2,
    aumCrores: 9240,
    cagr1Y: 14.8,
    cagr3Y: 13.6,
    cagr5Y: 15.2,
    expenseRatio: 0.19,
    riskometer: 'Very High',
    minSip: 535,
    rating: 5,
    isEtf: true,
    etfSymbol: 'BANKBEES'
  },
  {
    id: 'SCH-53',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India ETF Nifty Next 50 Junior BeES',
    assetClass: 'equity',
    subCategory: 'Equity Index ETF',
    nav: 742.6,
    aumCrores: 5620,
    cagr1Y: 25.4,
    cagr3Y: 20.1,
    cagr5Y: 21.3,
    expenseRatio: 0.17,
    riskometer: 'Very High',
    minSip: 745,
    rating: 5,
    isEtf: true,
    etfSymbol: 'JUNIORBEES'
  },
  {
    id: 'SCH-54',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India ETF Nifty Midcap 150',
    assetClass: 'equity',
    subCategory: 'Mid Cap ETF',
    nav: 212.4,
    aumCrores: 2450,
    cagr1Y: 24.9,
    cagr3Y: 24.5,
    cagr5Y: 27.2,
    expenseRatio: 0.21,
    riskometer: 'Very High',
    minSip: 215,
    rating: 5,
    isEtf: true,
    etfSymbol: 'MID150BEES'
  },
  {
    id: 'SCH-55',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Nifty 50 ETF',
    assetClass: 'equity',
    subCategory: 'Equity Index ETF',
    nav: 258.9,
    aumCrores: 192400,
    cagr1Y: 16.4,
    cagr3Y: 14.8,
    cagr5Y: 17.2,
    expenseRatio: 0.04,
    riskometer: 'Very High',
    minSip: 260,
    rating: 5,
    isEtf: true,
    etfSymbol: 'SETFNIF50'
  },
  {
    id: 'SCH-56',
    amcName: 'HDFC Mutual Fund',
    schemeName: 'HDFC Nifty 50 ETF',
    assetClass: 'equity',
    subCategory: 'Equity Index ETF',
    nav: 264.15,
    aumCrores: 3920,
    cagr1Y: 16.4,
    cagr3Y: 14.8,
    cagr5Y: 17.1,
    expenseRatio: 0.05,
    riskometer: 'Very High',
    minSip: 265,
    rating: 5,
    isEtf: true,
    etfSymbol: 'HDFCNIFETF'
  },
  {
    id: 'SCH-57',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'ICICI Prudential Nifty 50 ETF',
    assetClass: 'equity',
    subCategory: 'Equity Index ETF',
    nav: 268.4,
    aumCrores: 26400,
    cagr1Y: 16.5,
    cagr3Y: 14.9,
    cagr5Y: 17.3,
    expenseRatio: 0.03,
    riskometer: 'Very High',
    minSip: 270,
    rating: 5,
    isEtf: true,
    etfSymbol: 'NIFTYIETF'
  },
  {
    id: 'SCH-58',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India ETF Nifty IT',
    assetClass: 'equity',
    subCategory: 'Sectoral ETF',
    nav: 45.8,
    aumCrores: 2980,
    cagr1Y: 25.6,
    cagr3Y: 12.8,
    cagr5Y: 23.4,
    expenseRatio: 0.22,
    riskometer: 'Very High',
    minSip: 50,
    rating: 4,
    isEtf: true,
    etfSymbol: 'ITBEES'
  },
  {
    id: 'SCH-59',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India ETF Nifty PSU Bank BeES',
    assetClass: 'equity',
    subCategory: 'Sectoral ETF',
    nav: 78.25,
    aumCrores: 2640,
    cagr1Y: 27.1,
    cagr3Y: 32.4,
    cagr5Y: 26.8,
    expenseRatio: 0.49,
    riskometer: 'Very High',
    minSip: 100,
    rating: 4,
    isEtf: true,
    etfSymbol: 'PSUBNKBEES'
  },
  {
    id: 'SCH-60',
    amcName: 'Motilal Oswal Mutual Fund',
    schemeName: 'Motilal Oswal Nasdaq 100 ETF',
    assetClass: 'equity',
    subCategory: 'Global Equity ETF',
    nav: 176.5,
    aumCrores: 8890,
    cagr1Y: 31.2,
    cagr3Y: 22.8,
    cagr5Y: 24.9,
    expenseRatio: 0.58,
    riskometer: 'Very High',
    minSip: 200,
    rating: 5,
    isEtf: true,
    etfSymbol: 'MON100'
  },
  {
    id: 'SCH-61',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India ETF Gold BeES',
    assetClass: 'others',
    subCategory: 'Gold / Silver ETF',
    nav: 65.4,
    aumCrores: 14850,
    cagr1Y: 23.4,
    cagr3Y: 16.5,
    cagr5Y: 14.1,
    expenseRatio: 0.79,
    riskometer: 'High',
    minSip: 100,
    rating: 5,
    isEtf: true,
    etfSymbol: 'GOLDBEES'
  },
  {
    id: 'SCH-62',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India Silver ETF',
    assetClass: 'others',
    subCategory: 'Gold / Silver ETF',
    nav: 91.2,
    aumCrores: 5120,
    cagr1Y: 25.2,
    cagr3Y: 17.1,
    cagr5Y: 15.2,
    expenseRatio: 0.51,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5,
    isEtf: true,
    etfSymbol: 'SILVERBEES'
  },
  {
    id: 'SCH-63',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Gold ETF',
    assetClass: 'others',
    subCategory: 'Gold / Silver ETF',
    nav: 67.85,
    aumCrores: 6420,
    cagr1Y: 23.1,
    cagr3Y: 16.3,
    cagr5Y: 13.9,
    expenseRatio: 0.65,
    riskometer: 'High',
    minSip: 100,
    rating: 5,
    isEtf: true,
    etfSymbol: 'SETFGOLD'
  },
  {
    id: 'SCH-64',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'Nippon India ETF Liquid BeES',
    assetClass: 'debt',
    subCategory: 'Debt / Liquid ETF',
    nav: 1000.0,
    aumCrores: 13400,
    cagr1Y: 6.8,
    cagr3Y: 6.1,
    cagr5Y: 5.5,
    expenseRatio: 0.69,
    riskometer: 'Low',
    minSip: 1000,
    rating: 5,
    isEtf: true,
    etfSymbol: 'LIQUIDBEES'
  },
  {
    id: 'SCH-65',
    amcName: 'ICICI Prudential Mutual Fund',
    schemeName: 'Bharat 22 ETF (ICICI Prudential)',
    assetClass: 'equity',
    subCategory: 'PSU / Thematic ETF',
    nav: 112.4,
    aumCrores: 17900,
    cagr1Y: 26.8,
    cagr3Y: 29.4,
    cagr5Y: 27.1,
    expenseRatio: 0.07,
    riskometer: 'Very High',
    minSip: 150,
    rating: 5,
    isEtf: true,
    etfSymbol: 'ICICIB22'
  },
  {
    id: 'SCH-66',
    amcName: 'Nippon India Mutual Fund',
    schemeName: 'CPSE ETF (Nippon India)',
    assetClass: 'equity',
    subCategory: 'PSU / Thematic ETF',
    nav: 94.6,
    aumCrores: 41200,
    cagr1Y: 29.5,
    cagr3Y: 36.2,
    cagr5Y: 32.8,
    expenseRatio: 0.05,
    riskometer: 'Very High',
    minSip: 100,
    rating: 5,
    isEtf: true,
    etfSymbol: 'CPSEETF'
  },

  // --- ADDITIONAL SBI MUTUAL FUND SCHEMES ---
  {
    id: 'SCH-67',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Contra Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Contra / Value',
    nav: 368.4,
    aumCrores: 41800,
    cagr1Y: 24.6,
    cagr3Y: 26.8,
    cagr5Y: 31.4,
    expenseRatio: 1.54,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-68',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Nifty Index Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Index Fund',
    nav: 214.6,
    aumCrores: 9240,
    cagr1Y: 16.0,
    cagr3Y: 14.5,
    cagr5Y: 16.8,
    expenseRatio: 0.45,
    riskometer: 'Very High',
    minSip: 500,
    rating: 5
  },
  {
    id: 'SCH-69',
    amcName: 'SBI Mutual Fund',
    schemeName: 'SBI Focused Equity Fund - Regular Growth',
    assetClass: 'equity',
    subCategory: 'Focused Fund',
    nav: 342.85,
    aumCrores: 35600,
    cagr1Y: 19.4,
    cagr3Y: 16.2,
    cagr5Y: 19.8,
    expenseRatio: 1.59,
    riskometer: 'Very High',
    minSip: 500,
    rating: 4
  }
];

const INITIAL_CLIENTS: MfClient[] = [
  {
    id: 'MFC-101',
    name: 'संदीप देशमुख',
    mobile: '9823411220',
    email: 'sandeep.deshmukh@example.in',
    pan: 'ABCPD4521K',
    aadhaarLast4: '4821',
    city: 'तुळजापूर',
    bankName: 'SBI तुळजापूर',
    accountLast4: '7741',
    ifsc: 'SBIN0000493',
    nomineeName: 'प्रिया संदीप देशमुख',
    nomineeRelation: 'पत्नी',
    riskProfile: 'aggressive',
    kycStatus: 'verified',
    onboardedAt: '2024-03-14'
  },
  {
    id: 'MFC-102',
    name: 'अश्विनी कुलकर्णी',
    mobile: '9422651109',
    email: 'ashwini.k@example.in',
    pan: 'BCPPK8892M',
    aadhaarLast4: '9104',
    city: 'तुळजापूर',
    bankName: 'SBI तुळजापूर',
    accountLast4: '3092',
    ifsc: 'SBIN0000493',
    nomineeName: 'रोहन कुलकर्णी',
    nomineeRelation: 'पुत्र',
    riskProfile: 'moderate',
    kycStatus: 'verified',
    onboardedAt: '2024-05-08'
  },
  {
    id: 'MFC-103',
    name: 'प्रवीण भोसले',
    mobile: '9764123980',
    email: 'pravin.bhosale@example.in',
    pan: 'DEFPB3144R',
    aadhaarLast4: '6632',
    city: 'अणदूर',
    bankName: 'बँक ऑफ महाराष्ट्र',
    accountLast4: '1185',
    ifsc: 'MAHB0000312',
    nomineeName: 'मनीषा भोसले',
    nomineeRelation: 'पत्नी',
    riskProfile: 'moderate',
    kycStatus: 'verified',
    onboardedAt: '2024-07-19'
  },
  {
    id: 'MFC-104',
    name: 'सुनिता पवार',
    mobile: '9921884512',
    email: 'sunita.pawar@example.in',
    pan: 'GHJPP7201L',
    aadhaarLast4: '2509',
    city: 'नळदुर्ग',
    bankName: 'SBI नळदुर्ग',
    accountLast4: '6420',
    ifsc: 'SBIN0001204',
    nomineeName: 'अजय पवार',
    nomineeRelation: 'पती',
    riskProfile: 'conservative',
    kycStatus: 'verified',
    onboardedAt: '2024-09-02'
  },
  {
    id: 'MFC-105',
    name: 'योगेश कदम',
    mobile: '9552098711',
    email: 'yogesh.kadam@example.in',
    pan: 'KLMKP5510N',
    aadhaarLast4: '7845',
    city: 'तुळजापूर',
    bankName: 'HDFC बँक',
    accountLast4: '9913',
    ifsc: 'HDFC0001821',
    nomineeName: 'स्नेहल कदम',
    nomineeRelation: 'पत्नी',
    riskProfile: 'aggressive',
    kycStatus: 'verified',
    onboardedAt: '2024-11-12'
  },
  {
    id: 'MFC-106',
    name: 'मंगेश साळुंखे',
    mobile: '9604332198',
    email: 'mangesh.s@example.in',
    pan: 'NOPPS1940C',
    aadhaarLast4: '3318',
    city: 'मंगरूळ',
    bankName: 'SBI तुळजापूर',
    accountLast4: '5510',
    ifsc: 'SBIN0000493',
    nomineeName: 'वैशाली साळुंखे',
    nomineeRelation: 'पत्नी',
    riskProfile: 'moderate',
    kycStatus: 'in_progress',
    onboardedAt: '2025-01-22'
  },
  {
    id: 'MFC-107',
    name: 'कविता जाधव',
    mobile: '9881745023',
    email: 'kavita.jadhav@example.in',
    pan: 'QRSTJ6028F',
    aadhaarLast4: '1490',
    city: 'तुळजापूर',
    bankName: 'SBI तुळजापूर',
    accountLast4: '8204',
    ifsc: 'SBIN0000493',
    nomineeName: 'विशाल जाधव',
    nomineeRelation: 'पती',
    riskProfile: 'conservative',
    kycStatus: 'verified',
    onboardedAt: '2025-02-05'
  },
  {
    id: 'MFC-108',
    name: 'राहुल चव्हाण',
    mobile: '9028114477',
    email: 'rahul.chavan@example.in',
    pan: 'UVWXH9124P',
    aadhaarLast4: '5276',
    city: 'धाराशिव',
    bankName: 'ICICI बँक',
    accountLast4: '4378',
    ifsc: 'ICIC0001092',
    nomineeName: 'अनिता चव्हाण',
    nomineeRelation: 'आई',
    riskProfile: 'aggressive',
    kycStatus: 'pending',
    onboardedAt: '2025-03-10'
  }
];

// 25 Active SIPs + 3 Lumpsum = ₹24,80,000 Total AUM
// Equity: ₹12,89,600 (52.0%) | Debt: ₹7,44,000 (30.0%) | Others: ₹4,46,400 (18.0%)
const INITIAL_INVESTMENTS: MfInvestment[] = [
  // --- EQUITY (Total Current Value = ₹12,89,600) ---
  { id: 'INV-01', clientId: 'MFC-101', folioNumber: '18429011', amcName: 'Parag Parikh MF', schemeName: 'Parag Parikh Flexi Cap Fund', categoryLabel: 'Flexi Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 8000, sipDay: 5, installmentsPaid: 19, investedAmount: 152000, currentValue: 185000, status: 'active', startDate: '2024-04-05' },
  { id: 'INV-02', clientId: 'MFC-101', folioNumber: '18429012', amcName: 'HDFC Mutual Fund', schemeName: 'HDFC Mid-Cap Opportunities Fund', categoryLabel: 'Mid Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 6000, sipDay: 10, installmentsPaid: 19, investedAmount: 114000, currentValue: 142000, status: 'active', startDate: '2024-04-10' },
  { id: 'INV-03', clientId: 'MFC-101', folioNumber: '18429013', amcName: 'SBI Mutual Fund', schemeName: 'SBI Long Term Equity (ELSS)', categoryLabel: 'ELSS Tax Saver', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 5000, sipDay: 15, installmentsPaid: 19, investedAmount: 95000, currentValue: 116000, status: 'active', startDate: '2024-04-15', isElssTaxSaver: true },
  { id: 'INV-04', clientId: 'MFC-102', folioNumber: '29384011', amcName: 'SBI Mutual Fund', schemeName: 'SBI Bluechip Fund', categoryLabel: 'Large Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 6000, sipDay: 5, installmentsPaid: 17, investedAmount: 102000, currentValue: 121000, status: 'active', startDate: '2024-06-05' },
  { id: 'INV-05', clientId: 'MFC-102', folioNumber: '29384012', amcName: 'Mirae Asset MF', schemeName: 'Mirae Asset ELSS Tax Saver', categoryLabel: 'ELSS Tax Saver', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 4000, sipDay: 12, installmentsPaid: 17, investedAmount: 68000, currentValue: 81000, status: 'active', startDate: '2024-06-12', isElssTaxSaver: true },
  { id: 'INV-06', clientId: 'MFC-103', folioNumber: '39112011', amcName: 'Nippon India MF', schemeName: 'Nippon India Small Cap Fund', categoryLabel: 'Small Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 5000, sipDay: 7, installmentsPaid: 15, investedAmount: 75000, currentValue: 96000, status: 'active', startDate: '2024-08-07' },
  { id: 'INV-07', clientId: 'MFC-103', folioNumber: '39112012', amcName: 'SBI Mutual Fund', schemeName: 'SBI Bluechip Fund', categoryLabel: 'Large Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 5000, sipDay: 15, installmentsPaid: 15, investedAmount: 75000, currentValue: 88600, status: 'active', startDate: '2024-08-15' },
  { id: 'INV-08', clientId: 'MFC-105', folioNumber: '51902011', amcName: 'Parag Parikh MF', schemeName: 'Parag Parikh Flexi Cap Fund', categoryLabel: 'Flexi Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 10000, sipDay: 5, installmentsPaid: 12, investedAmount: 120000, currentValue: 138000, status: 'active', startDate: '2024-12-05' },
  { id: 'INV-09', clientId: 'MFC-105', folioNumber: '51902012', amcName: 'HDFC Mutual Fund', schemeName: 'HDFC Mid-Cap Opportunities Fund', categoryLabel: 'Mid Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 7000, sipDay: 20, installmentsPaid: 12, investedAmount: 84000, currentValue: 98000, status: 'active', startDate: '2024-12-20' },
  { id: 'INV-10', clientId: 'MFC-106', folioNumber: '66210901', amcName: 'SBI Mutual Fund', schemeName: 'SBI Long Term Equity (ELSS)', categoryLabel: 'ELSS Tax Saver', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 4000, sipDay: 10, installmentsPaid: 10, investedAmount: 40000, currentValue: 45000, status: 'active', startDate: '2025-02-10', isElssTaxSaver: true },
  { id: 'INV-11', clientId: 'MFC-108', folioNumber: '88340122', amcName: 'Nippon India MF', schemeName: 'Nippon India Small Cap Fund', categoryLabel: 'Small Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 5000, sipDay: 5, installmentsPaid: 9, investedAmount: 45000, currentValue: 52000, status: 'active', startDate: '2025-03-05' },
  { id: 'INV-12', clientId: 'MFC-104', folioNumber: '44901211', amcName: 'SBI Mutual Fund', schemeName: 'SBI Bluechip Fund', categoryLabel: 'Large Cap', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 4000, sipDay: 8, installmentsPaid: 14, investedAmount: 56000, currentValue: 64000, status: 'active', startDate: '2024-10-08' },
  { id: 'INV-13', clientId: 'MFC-107', folioNumber: '71920041', amcName: 'Mirae Asset MF', schemeName: 'Mirae Asset ELSS Tax Saver', categoryLabel: 'ELSS Tax Saver', assetClass: 'equity', investmentType: 'sip', monthlySipAmount: 5000, sipDay: 18, installmentsPaid: 11, investedAmount: 55000, currentValue: 63000, status: 'active', startDate: '2025-01-18', isElssTaxSaver: true },

  // --- DEBT (Total Current Value = ₹7,44,000) ---
  { id: 'INV-14', clientId: 'MFC-104', folioNumber: '44901212', amcName: 'ICICI Pru MF', schemeName: 'ICICI Pru Short Term Fund', categoryLabel: 'Short Duration Debt', assetClass: 'debt', investmentType: 'sip', monthlySipAmount: 8000, sipDay: 5, installmentsPaid: 14, investedAmount: 112000, currentValue: 121000, status: 'active', startDate: '2024-10-05' },
  { id: 'INV-15', clientId: 'MFC-104', folioNumber: '44901213', amcName: 'HDFC Mutual Fund', schemeName: 'HDFC Liquid Fund', categoryLabel: 'Liquid Debt', assetClass: 'debt', investmentType: 'lumpsum', monthlySipAmount: 0, sipDay: 1, installmentsPaid: 1, investedAmount: 150000, currentValue: 164000, status: 'active', startDate: '2024-09-15' },
  { id: 'INV-16', clientId: 'MFC-102', folioNumber: '29384013', amcName: 'Kotak Mutual Fund', schemeName: 'Kotak Corporate Bond Fund', categoryLabel: 'Corporate Bond', assetClass: 'debt', investmentType: 'sip', monthlySipAmount: 5000, sipDay: 15, installmentsPaid: 17, investedAmount: 85000, currentValue: 92000, status: 'active', startDate: '2024-06-15' },
  { id: 'INV-17', clientId: 'MFC-107', folioNumber: '71920042', amcName: 'ICICI Pru MF', schemeName: 'ICICI Pru Short Term Fund', categoryLabel: 'Short Duration Debt', assetClass: 'debt', investmentType: 'sip', monthlySipAmount: 6000, sipDay: 10, installmentsPaid: 11, investedAmount: 66000, currentValue: 71000, status: 'active', startDate: '2025-02-10' },
  { id: 'INV-18', clientId: 'MFC-107', folioNumber: '71920043', amcName: 'HDFC Mutual Fund', schemeName: 'HDFC Liquid Fund', categoryLabel: 'Liquid Debt', assetClass: 'debt', investmentType: 'lumpsum', monthlySipAmount: 0, sipDay: 1, installmentsPaid: 1, investedAmount: 100000, currentValue: 108000, status: 'active', startDate: '2025-02-15' },
  { id: 'INV-19', clientId: 'MFC-103', folioNumber: '39112013', amcName: 'Kotak Mutual Fund', schemeName: 'Kotak Corporate Bond Fund', categoryLabel: 'Corporate Bond', assetClass: 'debt', investmentType: 'sip', monthlySipAmount: 4000, sipDay: 22, installmentsPaid: 15, investedAmount: 60000, currentValue: 65000, status: 'active', startDate: '2024-08-22' },
  { id: 'INV-20', clientId: 'MFC-101', folioNumber: '18429014', amcName: 'HDFC Mutual Fund', schemeName: 'HDFC Liquid Fund', categoryLabel: 'Liquid Debt', assetClass: 'debt', investmentType: 'sip', monthlySipAmount: 4000, sipDay: 25, installmentsPaid: 19, investedAmount: 76000, currentValue: 82000, status: 'active', startDate: '2024-04-25' },
  { id: 'INV-21', clientId: 'MFC-106', folioNumber: '66210902', amcName: 'ICICI Pru MF', schemeName: 'ICICI Pru Short Term Fund', categoryLabel: 'Short Duration Debt', assetClass: 'debt', investmentType: 'sip', monthlySipAmount: 3800, sipDay: 14, installmentsPaid: 10, investedAmount: 38000, currentValue: 41000, status: 'active', startDate: '2025-02-14' },

  // --- OTHERS: Hybrid / Multi-Asset / Gold (Total Current Value = ₹4,46,400) ---
  { id: 'INV-22', clientId: 'MFC-102', folioNumber: '29384014', amcName: 'SBI Mutual Fund', schemeName: 'SBI Equity Hybrid Fund', categoryLabel: 'Aggressive Hybrid', assetClass: 'others', investmentType: 'sip', monthlySipAmount: 4000, sipDay: 20, installmentsPaid: 17, investedAmount: 68000, currentValue: 78000, status: 'active', startDate: '2024-06-20' },
  { id: 'INV-23', clientId: 'MFC-103', folioNumber: '39112014', amcName: 'ICICI Pru MF', schemeName: 'ICICI Pru Multi-Asset Fund', categoryLabel: 'Multi-Asset', assetClass: 'others', investmentType: 'sip', monthlySipAmount: 4000, sipDay: 10, installmentsPaid: 15, investedAmount: 60000, currentValue: 71000, status: 'active', startDate: '2024-08-10' },
  { id: 'INV-24', clientId: 'MFC-105', folioNumber: '51902013', amcName: 'SBI Mutual Fund', schemeName: 'SBI Gold Fund', categoryLabel: 'Gold FoF', assetClass: 'others', investmentType: 'sip', monthlySipAmount: 4500, sipDay: 5, installmentsPaid: 12, investedAmount: 54000, currentValue: 64400, status: 'active', startDate: '2024-12-05' },
  { id: 'INV-25', clientId: 'MFC-104', folioNumber: '44901214', amcName: 'SBI Mutual Fund', schemeName: 'SBI Equity Hybrid Fund', categoryLabel: 'Aggressive Hybrid', assetClass: 'others', investmentType: 'sip', monthlySipAmount: 4000, sipDay: 12, installmentsPaid: 14, investedAmount: 56000, currentValue: 64000, status: 'active', startDate: '2024-10-12' },
  { id: 'INV-26', clientId: 'MFC-106', folioNumber: '66210903', amcName: 'SBI Mutual Fund', schemeName: 'SBI Gold Fund', categoryLabel: 'Gold FoF', assetClass: 'others', investmentType: 'sip', monthlySipAmount: 3500, sipDay: 15, installmentsPaid: 10, investedAmount: 35000, currentValue: 41000, status: 'active', startDate: '2025-02-15' },
  { id: 'INV-27', clientId: 'MFC-108', folioNumber: '88340123', amcName: 'ICICI Pru MF', schemeName: 'ICICI Pru Multi-Asset Fund', categoryLabel: 'Multi-Asset', assetClass: 'others', investmentType: 'sip', monthlySipAmount: 5000, sipDay: 18, installmentsPaid: 9, investedAmount: 45000, currentValue: 51000, status: 'active', startDate: '2025-03-18' },
  { id: 'INV-28', clientId: 'MFC-105', folioNumber: '51902014', amcName: 'ICICI Pru MF', schemeName: 'ICICI Pru Multi-Asset Fund', categoryLabel: 'Multi-Asset', assetClass: 'others', investmentType: 'lumpsum', monthlySipAmount: 0, sipDay: 1, installmentsPaid: 1, investedAmount: 65000, currentValue: 77000, status: 'active', startDate: '2024-11-28' }
];

const INITIAL_COMMISSIONS: MfCommissionEntry[] = [
  { id: 'COM-01', amcName: 'SBI Mutual Fund', schemeName: 'SBI Bluechip & ELSS Portfolio', clientName: 'संदीप देशमुख + ३ अन्य', commissionType: 'trail', aumBase: 685000, ratePercent: 0.95, amount: 5420, payoutMonth: '2026-10', status: 'received' },
  { id: 'COM-02', amcName: 'Parag Parikh MF', schemeName: 'Parag Parikh Flexi Cap Fund', clientName: 'संदीप देशमुख, योगेश कदम', commissionType: 'trail', aumBase: 323000, ratePercent: 0.85, amount: 2290, payoutMonth: '2026-10', status: 'received' },
  { id: 'COM-03', amcName: 'HDFC Mutual Fund', schemeName: 'HDFC Mid-Cap & Liquid', clientName: 'अश्विनी कुलकर्णी + ३ अन्य', commissionType: 'trail', aumBase: 512000, ratePercent: 0.80, amount: 3410, payoutMonth: '2026-10', status: 'received' },
  { id: 'COM-04', amcName: 'ICICI Pru MF', schemeName: 'ICICI Short Term & Multi-Asset', clientName: 'सुनिता पवार + ४ अन्य', commissionType: 'trail', aumBase: 432000, ratePercent: 0.72, amount: 2590, payoutMonth: '2026-10', status: 'pending' },
  { id: 'COM-05', amcName: 'Nippon India MF', schemeName: 'Nippon India Small Cap', clientName: 'प्रवीण भोसले, राहुल चव्हाण', commissionType: 'trail', aumBase: 148000, ratePercent: 1.05, amount: 1295, payoutMonth: '2026-11', status: 'pending' }
];

const INITIAL_GOALS: MfFinancialGoal[] = [
  { id: 'GOAL-01', clientId: 'MFC-101', goalName: 'मुलाचे उच्च शिक्षण (Engineering/Medical)', goalCategory: 'education', targetAmountToday: 1800000, targetYear: 2034, inflationPercent: 7, expectedReturnPercent: 12.5, currentSaved: 443000, linkedMonthlySip: 19000 },
  { id: 'GOAL-02', clientId: 'MFC-102', goalName: 'निवृत्ती निधी (Retirement Corpus)', goalCategory: 'retirement', targetAmountToday: 5000000, targetYear: 2042, inflationPercent: 6, expectedReturnPercent: 12, currentSaved: 372000, linkedMonthlySip: 19000 },
  { id: 'GOAL-03', clientId: 'MFC-105', goalName: 'नवीन घर खरेदी डाउन पेमेंट', goalCategory: 'home', targetAmountToday: 1500000, targetYear: 2030, inflationPercent: 6, expectedReturnPercent: 13, currentSaved: 377400, linkedMonthlySip: 21500 },
  { id: 'GOAL-04', clientId: 'MFC-104', goalName: 'सुरक्षित आपत्कालीन व आरोग्य निधी', goalCategory: 'wealth', targetAmountToday: 600000, targetYear: 2028, inflationPercent: 5, expectedReturnPercent: 8.5, currentSaved: 413000, linkedMonthlySip: 16000 }
];

const INITIAL_CRM_TASKS: MfCrmTask[] = [
  { id: 'CRM-01', clientId: 'MFC-106', clientName: 'मंगेश साळुंखे', stage: 'review_due', priority: 'high', dueDate: '2026-11-25', title: 'CKYC व नॉमिनी ई-सायनिंग पूर्ण करून घेणे', notes: 'बँक ऑटो-डेबिट मँडेट मंजूर झाले आहे, फक्त KRA दस्तऐवज अपलोड बाकी.' },
  { id: 'CRM-02', clientId: 'MFC-108', clientName: 'राहुल चव्हाण', stage: 'prospect', priority: 'high', dueDate: '2026-11-24', title: 'नवीन KYC पडताळणी व ₹५,००० स्टेप-अप SIP प्रस्ताव', notes: 'पॅन-आधार लिंक तपासणी करून फोनवर बोलणे.' },
  { id: 'CRM-03', clientId: 'MFC-101', clientName: 'संदीप देशमुख', stage: 'active', priority: 'medium', dueDate: '2026-12-02', title: 'तिमाही पोर्टफोलिओ रीबॅलन्सिंग आढावा बैठक', notes: 'मिडकॅप वाढ २२% पेक्षा जास्त असल्याने डे्ट मध्ये थोडे समतोल राखणे.' },
  { id: 'CRM-04', clientId: 'MFC-104', clientName: 'सुनिता पवार', stage: 'active', priority: 'low', dueDate: '2026-12-10', title: 'वार्षिक व्याज व लिक्विड फंड SWP नियोजन', notes: 'दरमहा ₹५,००० SWP सुरू करण्याबाबत सल्ला.' }
];

const INITIAL_COMPLIANCE: Record<string, MfComplianceRecord> = {
  'MFC-101': { clientId: 'MFC-101', panAadhaarLinked: true, ckycValidated: true, fatcaDeclared: true, nomineeRegistered: true, riskProfileValid: true, bankMandateActive: true, lastAuditedDate: '2026-10-15' },
  'MFC-102': { clientId: 'MFC-102', panAadhaarLinked: true, ckycValidated: true, fatcaDeclared: true, nomineeRegistered: true, riskProfileValid: true, bankMandateActive: true, lastAuditedDate: '2026-10-18' },
  'MFC-103': { clientId: 'MFC-103', panAadhaarLinked: true, ckycValidated: true, fatcaDeclared: true, nomineeRegistered: true, riskProfileValid: true, bankMandateActive: true, lastAuditedDate: '2026-10-20' },
  'MFC-104': { clientId: 'MFC-104', panAadhaarLinked: true, ckycValidated: true, fatcaDeclared: true, nomineeRegistered: true, riskProfileValid: true, bankMandateActive: true, lastAuditedDate: '2026-10-22' },
  'MFC-105': { clientId: 'MFC-105', panAadhaarLinked: true, ckycValidated: true, fatcaDeclared: true, nomineeRegistered: true, riskProfileValid: true, bankMandateActive: true, lastAuditedDate: '2026-11-01' },
  'MFC-106': { clientId: 'MFC-106', panAadhaarLinked: true, ckycValidated: false, fatcaDeclared: true, nomineeRegistered: false, riskProfileValid: true, bankMandateActive: true, lastAuditedDate: '2026-11-05' },
  'MFC-107': { clientId: 'MFC-107', panAadhaarLinked: true, ckycValidated: true, fatcaDeclared: true, nomineeRegistered: true, riskProfileValid: true, bankMandateActive: true, lastAuditedDate: '2026-11-08' },
  'MFC-108': { clientId: 'MFC-108', panAadhaarLinked: true, ckycValidated: false, fatcaDeclared: false, nomineeRegistered: true, riskProfileValid: false, bankMandateActive: false, lastAuditedDate: '2026-11-12' }
};

export function computeQuotationTotals(items: MfQuotationItem[]) {
  let totalMonthlySip = 0;
  let totalLumpsum = 0;
  let totalProjectedInvested = 0;
  let totalProjectedMaturity = 0;

  for (const it of items) {
    if (it.investmentType === 'sip') totalMonthlySip += it.amount;
    else totalLumpsum += it.amount;
    totalProjectedInvested += it.projectedInvested;
    totalProjectedMaturity += it.projectedValue;
  }

  return {
    totalMonthlySip,
    totalLumpsum,
    totalProjectedInvested,
    totalProjectedMaturity
  };
}

export interface QuotationPast5YPoint {
  yearIndex: number; // 0 (5 yrs ago) .. 5 (Today)
  calendarYear: number;
  labelMr: string;
  labelEn: string;
  invested: number;
  fundValue: number;
  gain: number;
}

export interface QuotationPast5YResult {
  points: QuotationPast5YPoint[];
  totalInvested5Y: number;
  currentValue5Y: number;
  totalGain5Y: number;
  gainPercent5Y: number;
  effective5YCagr: number;
}

/**
 * Simulates what the selected quotation fund(s) would be worth today
 * if started 5 years ago, calibrated to each scheme's historical 1Y/3Y/5Y CAGR.
 */
export function computeQuotationPast5YSeries(
  items: MfQuotationItem[],
  currentYear = new Date().getFullYear()
): QuotationPast5YResult {
  const yearlyBuckets = [0, 1, 2, 3, 4, 5].map(idx => ({
    invested: 0,
    fundValue: 0
  }));

  let weightedCagrNum = 0;
  let weightedCagrDen = 0;

  for (const it of items) {
    const matched = MF_RESEARCH_SCHEMES.find(
      s => s.schemeName === it.schemeName || (it.etfSymbol && s.etfSymbol === it.etfSymbol)
    );
    const c5 = matched ? matched.cagr5Y : it.expectedReturnPct;
    const c3 = matched ? matched.cagr3Y : it.expectedReturnPct;
    const c1 = matched ? matched.cagr1Y : it.expectedReturnPct;

    const F5 = Math.pow(1 + Math.max(-0.4, c5 / 100), 5);
    const F3 = Math.pow(1 + Math.max(-0.4, c3 / 100), 3);
    const F1 = 1 + Math.max(-0.4, c1 / 100);

    const Ft2 = Math.max(0.55, F5 / F3);
    const Ft4 = Math.max(0.65, F5 / F1);

    const rSeg1 = Math.pow(Ft2, 1 / 2) - 1; // years 1-2
    const rSeg2 = Math.pow(Math.max(0.55, Ft4 / Ft2), 1 / 2) - 1; // years 3-4
    const rSeg3 = F5 / Ft4 - 1; // year 5 (last 1Y)

    const weight = it.investmentType === 'sip' ? it.amount * 60 : it.amount;
    weightedCagrNum += c5 * weight;
    weightedCagrDen += weight;

    if (it.investmentType === 'lumpsum') {
      let val = it.amount;
      yearlyBuckets[0].invested += it.amount;
      yearlyBuckets[0].fundValue += val;
      for (let m = 1; m <= 60; m++) {
        const yr = Math.ceil(m / 12);
        const ar = yr <= 2 ? rSeg1 : yr <= 4 ? rSeg2 : rSeg3;
        const mr = Math.pow(1 + ar, 1 / 12) - 1;
        val = val * (1 + mr);
        if (m % 12 === 0) {
          const idx = m / 12;
          yearlyBuckets[idx].invested += it.amount;
          yearlyBuckets[idx].fundValue += val;
        }
      }
    } else {
      let inv = 0;
      let val = 0;
      for (let m = 1; m <= 60; m++) {
        const yr = Math.ceil(m / 12);
        const ar = yr <= 2 ? rSeg1 : yr <= 4 ? rSeg2 : rSeg3;
        const mr = Math.pow(1 + ar, 1 / 12) - 1;
        inv += it.amount;
        val = (val + it.amount) * (1 + mr);
        if (m % 12 === 0) {
          const idx = m / 12;
          yearlyBuckets[idx].invested += inv;
          yearlyBuckets[idx].fundValue += val;
        }
      }
    }
  }

  const points: QuotationPast5YPoint[] = yearlyBuckets.map((b, idx) => {
    const calYr = currentYear - (5 - idx);
    const invested = Math.round(b.invested);
    const fundValue = Math.round(b.fundValue);
    return {
      yearIndex: idx,
      calendarYear: calYr,
      labelMr: idx === 0 ? `${calYr} (सुरुवात)` : idx === 5 ? `${calYr} (आज)` : `${calYr}`,
      labelEn: idx === 0 ? `${calYr} (Start)` : idx === 5 ? `${calYr} (Now)` : `${calYr}`,
      invested,
      fundValue,
      gain: Math.max(0, fundValue - invested)
    };
  });

  const last = points[5];
  const totalInvested5Y = last.invested;
  const currentValue5Y = last.fundValue;
  const totalGain5Y = currentValue5Y - totalInvested5Y;
  const gainPercent5Y = totalInvested5Y > 0 ? (totalGain5Y / totalInvested5Y) * 100 : 0;
  const effective5YCagr = weightedCagrDen > 0 ? Math.round((weightedCagrNum / weightedCagrDen) * 10) / 10 : 0;

  return {
    points,
    totalInvested5Y,
    currentValue5Y,
    totalGain5Y,
    gainPercent5Y,
    effective5YCagr
  };
}

export interface QuotationFutureHorizonPoint {
  years: 5 | 10 | 15 | 20 | 25;
  calendarYear: number;
  labelMr: string;
  labelEn: string;
  invested: number;
  estimatedGain: number;
  totalValue: number;
}

/**
 * Projects estimated returns from today for 5, 10, 15, 20, and 25 years
 * across the selected quotation fund(s).
 */
export function computeQuotationFutureHorizons(
  items: MfQuotationItem[],
  currentYear = new Date().getFullYear()
): QuotationFutureHorizonPoint[] {
  const horizons: Array<5 | 10 | 15 | 20 | 25> = [5, 10, 15, 20, 25];
  const marathiNums: Record<number, string> = {
    5: '५ वर्षे',
    10: '१० वर्षे',
    15: '१५ वर्षे',
    20: '२० वर्षे',
    25: '२५ वर्षे'
  };

  return horizons.map(years => {
    let invested = 0;
    let totalValue = 0;

    for (const it of items) {
      const res =
        it.investmentType === 'sip'
          ? calcSipFutureValue(it.amount, it.expectedReturnPct, years)
          : calcLumpsumFutureValue(it.amount, it.expectedReturnPct, years);
      invested += res.invested;
      totalValue += res.totalValue;
    }

    return {
      years,
      calendarYear: currentYear + years,
      labelMr: marathiNums[years],
      labelEn: `${years} Yrs`,
      invested: Math.round(invested),
      estimatedGain: Math.max(0, Math.round(totalValue - invested)),
      totalValue: Math.round(totalValue)
    };
  });
}

const INITIAL_QUOTATIONS: MfQuotation[] = [
  {
    id: 'QTN-101',
    quoteNumber: 'QTN-2026-001',
    createdAt: '2026-11-20',
    validUntil: '2026-12-20',
    clientId: 'MFC-108',
    clientName: 'राहुल चव्हाण',
    clientMobile: '9028114477',
    clientCity: 'धाराशिव',
    title: 'दीर्घकालीन संपत्ती निर्माण व गोल्ड ETF कोटेशन',
    notes: 'नियमित ₹१०,००० मासिक SIP व ₹१,००,००० एकत्रित गुंतवणुकीचा संतुलित प्रस्ताव.',
    items: [
      {
        id: 'QI-1',
        schemeName: 'Parag Parikh Flexi Cap Fund - Regular Growth',
        amcName: 'Parag Parikh Mutual Fund',
        assetClass: 'equity',
        investmentType: 'sip',
        amount: 5000,
        expectedReturnPct: 14,
        tenureYears: 12,
        projectedInvested: 720000,
        projectedValue: 1859233
      },
      {
        id: 'QI-2',
        schemeName: 'HDFC Mid-Cap Opportunities Fund - Regular Growth',
        amcName: 'HDFC Mutual Fund',
        assetClass: 'equity',
        investmentType: 'sip',
        amount: 3000,
        expectedReturnPct: 15,
        tenureYears: 12,
        projectedInvested: 432000,
        projectedValue: 1201157
      },
      {
        id: 'QI-3',
        schemeName: 'Nippon India ETF Gold BeES',
        amcName: 'Nippon India Mutual Fund',
        assetClass: 'others',
        investmentType: 'sip',
        amount: 2000,
        expectedReturnPct: 11,
        tenureYears: 12,
        projectedInvested: 288000,
        projectedValue: 599043,
        isEtf: true,
        etfSymbol: 'GOLDBEES'
      },
      {
        id: 'QI-4',
        schemeName: 'ICICI Pru Short Term Fund - Regular Growth',
        amcName: 'ICICI Prudential Mutual Fund',
        assetClass: 'debt',
        investmentType: 'lumpsum',
        amount: 100000,
        expectedReturnPct: 7.5,
        tenureYears: 5,
        projectedInvested: 100000,
        projectedValue: 143563
      }
    ],
    totalMonthlySip: 10000,
    totalLumpsum: 100000,
    totalProjectedInvested: 1540000,
    totalProjectedMaturity: 3802996,
    status: 'sent'
  },
  {
    id: 'QTN-102',
    quoteNumber: 'QTN-2026-002',
    createdAt: '2026-11-22',
    validUntil: '2026-12-22',
    clientId: 'MFC-102',
    clientName: 'अश्विनी कुलकर्णी',
    clientMobile: '9422651109',
    clientCity: 'तुळजापूर',
    title: 'कर बचत (ELSS 80C) व निवृत्ती टॉप-अप प्रस्ताव',
    notes: 'कलम 80C अंतर्गत ₹१.५० लाखापर्यंत कर बचत व दीर्घकालीन निवृत्ती निधी नियोजन.',
    items: [
      {
        id: 'QI-5',
        schemeName: 'SBI Long Term Equity Fund (ELSS) - Regular Growth',
        amcName: 'SBI Mutual Fund',
        assetClass: 'equity',
        investmentType: 'sip',
        amount: 6000,
        expectedReturnPct: 14,
        tenureYears: 10,
        projectedInvested: 720000,
        projectedValue: 1572551
      },
      {
        id: 'QI-6',
        schemeName: 'Nippon India ETF Nifty 50 BeES',
        amcName: 'Nippon India Mutual Fund',
        assetClass: 'equity',
        investmentType: 'sip',
        amount: 4000,
        expectedReturnPct: 13,
        tenureYears: 10,
        projectedInvested: 480000,
        projectedValue: 997489,
        isEtf: true,
        etfSymbol: 'NIFTYBEES'
      }
    ],
    totalMonthlySip: 10000,
    totalLumpsum: 0,
    totalProjectedInvested: 1200000,
    totalProjectedMaturity: 2570040,
    status: 'accepted'
  }
];

export function createInitialMfState(): MfToolkitState {
  return {
    clients: INITIAL_CLIENTS,
    investments: INITIAL_INVESTMENTS,
    commissions: INITIAL_COMMISSIONS,
    goals: INITIAL_GOALS,
    crmTasks: INITIAL_CRM_TASKS,
    compliance: INITIAL_COMPLIANCE,
    advisorConfig: {
      advisorName: 'गणेश राजेंद्र हलकुडे',
      arnCode: 'ARN-318033',
      euinCode: 'E602553',
      branchName: 'स्वामी समर्थ वेल्थ व बँकिंग केंद्र, तुळजापूर'
    },
    quotations: INITIAL_QUOTATIONS
  };
}

export function loadMfState(): MfToolkitState {
  try {
    const raw = localStorage.getItem(MF_STORAGE_KEY);
    if (!raw) return createInitialMfState();
    const parsed = JSON.parse(raw) as Partial<MfToolkitState>;
    const defaults = createInitialMfState();
    const savedCfg = parsed.advisorConfig;
    const advisorConfig = savedCfg
      ? {
          ...defaults.advisorConfig,
          ...savedCfg,
          advisorName:
            !savedCfg.advisorName || savedCfg.advisorName === 'गणेश हळकुडे'
              ? defaults.advisorConfig.advisorName
              : savedCfg.advisorName,
          arnCode:
            !savedCfg.arnCode || savedCfg.arnCode === 'ARN-284910'
              ? defaults.advisorConfig.arnCode
              : savedCfg.arnCode,
          euinCode:
            !savedCfg.euinCode || savedCfg.euinCode === 'E512094'
              ? defaults.advisorConfig.euinCode
              : savedCfg.euinCode
        }
      : defaults.advisorConfig;
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : defaults.clients,
      investments: Array.isArray(parsed.investments) ? parsed.investments : defaults.investments,
      commissions: Array.isArray(parsed.commissions) ? parsed.commissions : defaults.commissions,
      goals: Array.isArray(parsed.goals) ? parsed.goals : defaults.goals,
      crmTasks: Array.isArray(parsed.crmTasks) ? parsed.crmTasks : defaults.crmTasks,
      compliance: parsed.compliance && typeof parsed.compliance === 'object' ? parsed.compliance : defaults.compliance,
      advisorConfig,
      quotations: Array.isArray(parsed.quotations) ? parsed.quotations : defaults.quotations
    };
  } catch {
    return createInitialMfState();
  }
}

export function saveMfState(state: MfToolkitState): void {
  try {
    localStorage.setItem(MF_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to persist Mutual Fund state', err);
  }
}

export interface MfPortfolioSummary {
  totalAum: number;
  totalInvested: number;
  totalGain: number;
  gainPercent: number;
  activeSipCount: number;
  monthlySipBook: number;
  totalClients: number;
  verifiedKycClients: number;
  receivedCommission: number;
  pendingCommission: number;
  allocation: {
    equityValue: number;
    debtValue: number;
    othersValue: number;
    equityPct: number;
    debtPct: number;
    othersPct: number;
  };
}

export function computeMfPortfolioSummary(state: MfToolkitState): MfPortfolioSummary {
  let totalAum = 0;
  let totalInvested = 0;
  let equityValue = 0;
  let debtValue = 0;
  let othersValue = 0;
  let activeSipCount = 0;
  let monthlySipBook = 0;

  for (const inv of state.investments) {
    totalAum += inv.currentValue;
    totalInvested += inv.investedAmount;
    if (inv.assetClass === 'equity') equityValue += inv.currentValue;
    else if (inv.assetClass === 'debt') debtValue += inv.currentValue;
    else othersValue += inv.currentValue;

    if (inv.investmentType === 'sip' && inv.status === 'active') {
      activeSipCount += 1;
      monthlySipBook += inv.monthlySipAmount;
    }
  }

  const totalGain = totalAum - totalInvested;
  const gainPercent = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;
  const denom = totalAum > 0 ? totalAum : 1;

  const equityPct = Math.round((equityValue / denom) * 100);
  const debtPct = Math.round((debtValue / denom) * 100);
  const othersPct = totalAum > 0 ? Math.max(0, 100 - equityPct - debtPct) : 0;

  let receivedCommission = 0;
  let pendingCommission = 0;
  for (const c of state.commissions) {
    if (c.status === 'received') receivedCommission += c.amount;
    else pendingCommission += c.amount;
  }

  return {
    totalAum,
    totalInvested,
    totalGain,
    gainPercent,
    activeSipCount,
    monthlySipBook,
    totalClients: state.clients.length,
    verifiedKycClients: state.clients.filter(c => c.kycStatus === 'verified').length,
    receivedCommission,
    pendingCommission,
    allocation: {
      equityValue,
      debtValue,
      othersValue,
      equityPct,
      debtPct,
      othersPct
    }
  };
}

export function computeClientPortfolioStats(client: MfClient, investments: MfInvestment[]) {
  const holdings = investments.filter(i => i.clientId === client.id);
  const totalInvested = holdings.reduce((s, h) => s + h.investedAmount, 0);
  const totalValue = holdings.reduce((s, h) => s + h.currentValue, 0);
  const gain = totalValue - totalInvested;
  const returnPct = totalInvested > 0 ? (gain / totalInvested) * 100 : 0;
  const activeSips = holdings.filter(h => h.investmentType === 'sip' && h.status === 'active');
  const monthlySip = activeSips.reduce((s, h) => s + h.monthlySipAmount, 0);

  const byAsset: Record<MfAssetClass, number> = { equity: 0, debt: 0, others: 0 };
  for (const h of holdings) {
    byAsset[h.assetClass] += h.currentValue;
  }
  const denom = totalValue > 0 ? totalValue : 1;
  const actualEquityPct = Math.round((byAsset.equity / denom) * 100);
  const actualDebtPct = Math.round((byAsset.debt / denom) * 100);
  const actualOthersPct = totalValue > 0 ? Math.max(0, 100 - actualEquityPct - actualDebtPct) : 0;

  const targetMix =
    client.riskProfile === 'aggressive'
      ? { equity: 70, debt: 15, others: 15 }
      : client.riskProfile === 'moderate'
        ? { equity: 55, debt: 30, others: 15 }
        : { equity: 30, debt: 55, others: 15 };

  return {
    holdings,
    totalInvested,
    totalValue,
    gain,
    returnPct,
    activeSipsCount: activeSips.length,
    monthlySip,
    actualMix: { equity: actualEquityPct, debt: actualDebtPct, others: actualOthersPct },
    targetMix
  };
}

// --- Financial Calculators ---

export function calcSipFutureValue(monthlySip: number, annualRatePct: number, years: number) {
  const months = Math.max(1, Math.round(years * 12));
  const r = annualRatePct / 100 / 12;
  const invested = monthlySip * months;
  if (r <= 0) {
    return { invested, estimatedReturns: 0, totalValue: invested };
  }
  const fv = monthlySip * (((Math.pow(1 + r, months) - 1) / r) * (1 + r));
  const totalValue = Math.round(fv);
  return {
    invested: Math.round(invested),
    estimatedReturns: Math.max(0, totalValue - Math.round(invested)),
    totalValue
  };
}

export function calcStepUpSipFutureValue(
  initialMonthlySip: number,
  annualStepUpPct: number,
  annualRatePct: number,
  years: number
) {
  const totalYears = Math.max(1, Math.round(years));
  const r = annualRatePct / 100 / 12;
  let sip = initialMonthlySip;
  let invested = 0;
  let corpus = 0;
  const yearlySchedule: Array<{ year: number; monthlySip: number; invested: number; corpus: number }> = [];

  for (let y = 1; y <= totalYears; y++) {
    for (let m = 1; m <= 12; m++) {
      invested += sip;
      corpus = (corpus + sip) * (1 + r);
    }
    yearlySchedule.push({
      year: y,
      monthlySip: Math.round(sip),
      invested: Math.round(invested),
      corpus: Math.round(corpus)
    });
    sip = sip * (1 + annualStepUpPct / 100);
  }

  const totalValue = Math.round(corpus);
  return {
    invested: Math.round(invested),
    estimatedReturns: Math.max(0, totalValue - Math.round(invested)),
    totalValue,
    yearlySchedule
  };
}

export function calcLumpsumFutureValue(principal: number, annualRatePct: number, years: number) {
  const y = Math.max(1, years);
  const fv = Math.round(principal * Math.pow(1 + annualRatePct / 100, y));
  return {
    invested: Math.round(principal),
    estimatedReturns: Math.max(0, fv - Math.round(principal)),
    totalValue: fv
  };
}

export function calcSwpProjection(
  initialCorpus: number,
  monthlyWithdrawal: number,
  annualRatePct: number,
  years: number
) {
  const totalMonths = Math.max(1, Math.round(years * 12));
  const r = annualRatePct / 100 / 12;
  let balance = initialCorpus;
  let totalWithdrawn = 0;
  let depletedAtMonth: number | null = null;

  for (let m = 1; m <= totalMonths; m++) {
    balance = balance * (1 + r);
    if (balance >= monthlyWithdrawal) {
      balance -= monthlyWithdrawal;
      totalWithdrawn += monthlyWithdrawal;
    } else {
      totalWithdrawn += Math.max(0, balance);
      balance = 0;
      if (depletedAtMonth === null) depletedAtMonth = m;
      break;
    }
  }

  return {
    initialCorpus: Math.round(initialCorpus),
    totalWithdrawn: Math.round(totalWithdrawn),
    finalCorpus: Math.round(balance),
    depletedAtMonth
  };
}

export function calcGoalSipRequirement(
  targetToday: number,
  inflationPct: number,
  yearsToGoal: number,
  expectedReturnPct: number,
  currentSaved: number
) {
  const nYears = Math.max(1, yearsToGoal);
  const inflatedTarget = Math.round(targetToday * Math.pow(1 + inflationPct / 100, nYears));
  const existingGrowth = Math.round(currentSaved * Math.pow(1 + expectedReturnPct / 100, nYears));
  const shortfall = Math.max(0, inflatedTarget - existingGrowth);

  const months = nYears * 12;
  const r = expectedReturnPct / 100 / 12;
  let requiredMonthlySip = 0;
  if (shortfall > 0) {
    if (r <= 0) requiredMonthlySip = Math.ceil(shortfall / months);
    else {
      const factor = ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
      requiredMonthlySip = Math.ceil(shortfall / factor);
    }
  }

  return {
    inflatedTarget,
    existingGrowth,
    shortfall,
    requiredMonthlySip
  };
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatInrLakhs(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  return `₹${(amount / 100000).toFixed(2)} L`;
}

export function computeComplianceScore(record?: MfComplianceRecord): number {
  if (!record) return 0;
  const checks = [
    record.panAadhaarLinked,
    record.ckycValidated,
    record.fatcaDeclared,
    record.nomineeRegistered,
    record.riskProfileValid,
    record.bankMandateActive
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

export function buildMfHoldingsCsv(clients: MfClient[], investments: MfInvestment[]): string {
  const clientMap = new Map(clients.map(c => [c.id, c]));
  const header = [
    'Client ID',
    'Client Name',
    'Mobile',
    'PAN',
    'Folio No',
    'AMC',
    'Scheme Name',
    'Asset Class',
    'Type',
    'Monthly SIP (INR)',
    'Invested (INR)',
    'Current Value (INR)',
    'Status'
  ];
  const rows = investments.map(inv => {
    const c = clientMap.get(inv.clientId);
    return [
      inv.clientId,
      c?.name || '',
      c?.mobile || '',
      c?.pan || '',
      inv.folioNumber,
      inv.amcName,
      inv.schemeName,
      inv.assetClass.toUpperCase(),
      inv.investmentType.toUpperCase(),
      String(inv.monthlySipAmount),
      String(inv.investedAmount),
      String(inv.currentValue),
      inv.status.toUpperCase()
    ]
      .map(cell => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',');
  });
  return '\uFEFF' + [header.join(','), ...rows].join('\n');
}

export const BULK_FUND_TEMPLATE_ROWS = [
  {
    'Scheme Name': 'SBI Innovation Opportunities Fund - Regular Growth',
    'AMC Name': 'SBI Mutual Fund',
    'Asset Class': 'equity',
    'Sub Category': 'Sectoral / Thematic',
    NAV: 12.45,
    'AUM (Cr)': 4500,
    '1Y CAGR %': 21.5,
    '3Y CAGR %': 19.2,
    '5Y CAGR %': 20.4,
    'Expense Ratio %': 1.85,
    'Min SIP': 500,
    'Rating (1-5)': 4,
    'Is ETF': 'No',
    'ETF Symbol': ''
  },
  {
    'Scheme Name': 'HDFC Defence Fund - Regular Growth',
    'AMC Name': 'HDFC Mutual Fund',
    'Asset Class': 'equity',
    'Sub Category': 'Sectoral / Thematic',
    NAV: 22.8,
    'AUM (Cr)': 4800,
    '1Y CAGR %': 28.4,
    '3Y CAGR %': 26.5,
    '5Y CAGR %': 24.8,
    'Expense Ratio %': 1.78,
    'Min SIP': 100,
    'Rating (1-5)': 5,
    'Is ETF': 'No',
    'ETF Symbol': ''
  },
  {
    'Scheme Name': 'Motilal Oswal Nifty Midcap 150 ETF',
    'AMC Name': 'Motilal Oswal Mutual Fund',
    'Asset Class': 'equity',
    'Sub Category': 'Midcap ETF',
    NAV: 118.4,
    'AUM (Cr)': 1250,
    '1Y CAGR %': 24.2,
    '3Y CAGR %': 22.6,
    '5Y CAGR %': 24.1,
    'Expense Ratio %': 0.2,
    'Min SIP': 150,
    'Rating (1-5)': 5,
    'Is ETF': 'Yes',
    'ETF Symbol': 'MOMIDCAP'
  }
];

function normalizeColKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function toNum(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[₹,%₹\s,]/g, '').trim();
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export interface BulkFundParseResult {
  parsedSchemes: MfResearchScheme[];
  skippedDuplicates: number;
  invalidRows: number;
}

export function parseBulkFundsFromRows(
  rows: Record<string, unknown>[],
  existingSchemeNames: Set<string>
): BulkFundParseResult {
  const seenNames = new Set(Array.from(existingSchemeNames).map(n => n.trim().toLowerCase()));
  const parsedSchemes: MfResearchScheme[] = [];
  let skippedDuplicates = 0;
  let invalidRows = 0;
  const stamp = Date.now().toString().slice(-5);

  rows.forEach((rawRow, idx) => {
    const normMap = new Map<string, unknown>();
    for (const [k, v] of Object.entries(rawRow)) {
      normMap.set(normalizeColKey(k), v);
    }

    const pick = (...aliases: string[]): unknown => {
      for (const a of aliases) {
        if (normMap.has(a)) {
          const val = normMap.get(a);
          if (val !== undefined && val !== null && String(val).trim() !== '') return val;
        }
      }
      return undefined;
    };

    const rawName = pick('schemename', 'scheme', 'fundname', 'fund', 'name', 'plan', 'nameofscheme');
    const schemeName = rawName ? String(rawName).trim() : '';
    if (!schemeName) {
      invalidRows += 1;
      return;
    }

    const lowerName = schemeName.toLowerCase();
    if (seenNames.has(lowerName)) {
      skippedDuplicates += 1;
      return;
    }
    seenNames.add(lowerName);

    const rawAmc = pick('amcname', 'amc', 'fundhouse', 'company', 'mutualfund');
    const amcName = rawAmc
      ? String(rawAmc).trim()
      : schemeName.split(' ')[0] + ' Mutual Fund';

    const rawAsset = String(pick('assetclass', 'asset', 'class', 'type') || '').toLowerCase();
    const rawSub = String(pick('subcategory', 'category', 'subcat', 'sub') || '').trim();
    const lowerSub = rawSub.toLowerCase();

    let assetClass: MfAssetClass = 'equity';
    if (
      rawAsset.includes('debt') ||
      rawAsset.includes('liquid') ||
      rawAsset.includes('gilt') ||
      lowerSub.includes('debt') ||
      lowerSub.includes('liquid') ||
      lowerSub.includes('gilt') ||
      lowerSub.includes('bond')
    ) {
      assetClass = 'debt';
    } else if (
      rawAsset.includes('other') ||
      rawAsset.includes('hybrid') ||
      rawAsset.includes('gold') ||
      rawAsset.includes('silver') ||
      rawAsset.includes('commodity') ||
      lowerSub.includes('hybrid') ||
      lowerSub.includes('gold') ||
      lowerSub.includes('silver') ||
      lowerSub.includes('arbitrage')
    ) {
      assetClass = 'others';
    }

    const rawEtfSymbol = pick('etfsymbol', 'symbol', 'ticker', 'nsesymbol');
    const etfSymbol = rawEtfSymbol ? String(rawEtfSymbol).trim().toUpperCase() : undefined;
    const rawIsEtf = String(pick('isetf', 'etf') || '').toLowerCase();
    const isEtf =
      rawIsEtf === 'yes' ||
      rawIsEtf === 'true' ||
      rawIsEtf === '1' ||
      rawIsEtf === 'y' ||
      !!etfSymbol ||
      lowerSub.includes('etf') ||
      lowerName.includes('etf') ||
      lowerName.includes('bees');

    const subCategory = rawSub || (isEtf ? 'Equity ETF' : assetClass === 'debt' ? 'Short Duration Debt' : 'Flexi Cap');
    const nav = Math.max(1, toNum(pick('nav', 'price', 'cmp'), 50));
    const aumCrores = Math.max(10, Math.round(toNum(pick('aumcr', 'aumcrores', 'aum', 'fundsize'), 2500)));
    const cagr1Y = Math.round(toNum(pick('1ycagr', 'cagr1y', '1y', '1yreturn', 'return1y'), assetClass === 'debt' ? 7.5 : 18) * 10) / 10;
    const cagr3Y = Math.round(toNum(pick('3ycagr', 'cagr3y', '3y', '3yreturn', 'return3y'), assetClass === 'debt' ? 7.0 : 17) * 10) / 10;
    const cagr5Y = Math.round(toNum(pick('5ycagr', 'cagr5y', '5y', '5yreturn', 'return5y'), assetClass === 'debt' ? 6.8 : 19) * 10) / 10;
    const expenseRatio = Math.max(0.02, Math.round(toNum(pick('expenseratio', 'expense', 'ter'), isEtf ? 0.15 : assetClass === 'debt' ? 0.65 : 1.55) * 100) / 100);
    const minSip = Math.max(100, Math.round(toNum(pick('minsip', 'sip', 'minimumsip'), 500)));
    const ratingRaw = Math.round(toNum(pick('rating15', 'rating', 'stars'), 4));
    const rating = Math.min(5, Math.max(3, ratingRaw)) as 3 | 4 | 5;

    parsedSchemes.push({
      id: `SCH-XLS-${stamp}-${idx + 1}`,
      amcName,
      schemeName,
      assetClass,
      subCategory,
      nav,
      aumCrores,
      cagr1Y,
      cagr3Y,
      cagr5Y,
      expenseRatio,
      riskometer: assetClass === 'debt' ? 'Moderate' : isEtf && lowerSub.includes('gold') ? 'High' : 'Very High',
      minSip,
      rating,
      isElss: lowerSub.includes('elss') || lowerName.includes('elss'),
      isEtf,
      etfSymbol
    });
  });

  return { parsedSchemes, skippedDuplicates, invalidRows };
}
