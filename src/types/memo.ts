export type DocumentCategory =
  | 'Rescheduling Application'
  | 'Customer Outstanding Report'
  | 'Performance / Repayment Report'
  | 'Latest CIB Report'
  | 'Latest Financial Statements'
  | 'Projected Financial Statements'
  | 'Mortgage Deeds & Property Schedules'
  | 'Latest Valuation Reports'
  | 'Branch Proposal'
  | 'Account Statement (Down Payment)'
  | 'Previous Sanction Advices'
  | 'Branch Visit Report'
  | 'Other Supporting Documents'
  | 'Unclassified / Needs Confirmation';

export const DOCUMENT_CATEGORIES: Array<{
  id: DocumentCategory;
  shortTitle: string;
  hint: string;
}> = [
  {
    id: 'Rescheduling Application',
    shortTitle: "Client's Rescheduling Application",
    hint: 'Client prayer letter, requested tenure, down payment & restructuring terms',
  },
  {
    id: 'Customer Outstanding Report',
    shortTitle: 'Customer Outstanding Report',
    hint: 'Princ Out, Charge, Profit Out, Compensation, Unapplied Pro, NET Out (Grand Total)',
  },
  {
    id: 'Performance / Repayment Report',
    shortTitle: 'Previous Repayment History / Performance Report',
    hint: 'Product Name, Recovery Amt. (Product Total), Customer Total & report date',
  },
  {
    id: 'Latest CIB Report',
    shortTitle: 'Latest CIB Report',
    hint: 'STD, SMA, SS, DF, BL, WD, Write-Off, Non-Funded, Stay Order & report date',
  },
  {
    id: 'Latest Financial Statements',
    shortTitle: 'Latest Financial Statements',
    hint: 'Audited/unaudited Balance Sheet, Income Statement & Cash Flow',
  },
  {
    id: 'Projected Financial Statements',
    shortTitle: 'Projected Financial Statements',
    hint: 'Projected sales, profit, balance sheet & projected cash flow',
  },
  {
    id: 'Mortgage Deeds & Property Schedules',
    shortTitle: 'Mortgage Deeds & Property Schedules',
    hint: 'Schedule-01 to Schedule-04 property descriptions & owner names',
  },
  {
    id: 'Latest Valuation Reports',
    shortTitle: 'Latest Valuation Reports',
    hint: 'Market Value (MV) & Forced Sale Value (FSV) by Branch, Surveyor & AV Cell',
  },
  {
    id: 'Branch Proposal',
    shortTitle: 'Branch Proposal',
    hint: 'Original/RSD limit, tenure, gestation, justification & recommendation',
  },
  {
    id: 'Account Statement (Down Payment)',
    shortTitle: 'Account Statement (Down Payment Evidence)',
    hint: 'Deposit evidence, balance as on date & account transaction history',
  },
  {
    id: 'Previous Sanction Advices',
    shortTitle: 'Previous Sanction Advices',
    hint: 'Sequence of Head Office sanctions, dates, limits & prior Board decisions',
  },
  {
    id: 'Branch Visit Report',
    shortTitle: 'Branch Visit Report',
    hint: 'Business operations, stock verification, fixed assets & client conduct',
  },
  {
    id: 'Other Supporting Documents',
    shortTitle: 'Other Supporting Documents',
    hint: 'Any additional letters, legal notices, audit reports, trade licenses, guarantees, or records not listed above',
  },
];

export type DataOrigin =
  | 'ai_extracted'
  | 'ai_calculated'
  | 'ai_narrative'
  | 'manual'
  | 'pending';

export interface KeyFinancialFinding {
  label: string;
  value: string;
  sourceField?: string;
  totalType?: string;
  pageRef?: string;
}

export interface UploadedDocument {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  extension: string;
  hash: string;
  userCategory?: DocumentCategory;
  detectedCategory?: DocumentCategory;
  confirmedCategory?: DocumentCategory;
  confidence?: number;
  needsCategoryConfirmation?: boolean;
  status: 'ready' | 'analyzing' | 'analyzed' | 'error';
  progress: number;
  errorMessage?: string;
  previewDataUrl?: string; // for images
  base64Data?: string; // for PDF/images sent to Gemini (not persisted to localStorage if large)
  extractedText?: string; // for DOCX/XLSX/TXT
  sheetNames?: string[];
  isDuplicateOf?: string;
  documentDate?: string;
  pageCountDetected?: string;
  relevantPages?: string[];
  customerName?: string;
  accountNumbers?: string[];
  branchName?: string;
  currencyUnitDetected?: string;
  keyFinancialFindings?: KeyFinancialFinding[];
  missingOrUnreadable?: string[];
  summary?: string;
  multiSectionRelevance?: string[];
}

export interface TraceabilityEntry {
  id: string;
  fieldPath: string;
  label: string;
  value: string;
  sourceDoc: string;
  sourceField: string;
  sourceTotalType: string;
  pageRef?: string;
  origin: DataOrigin;
  note?: string;
}

export interface DiscrepancyItem {
  id: string;
  field: string;
  description: string;
  sourceA: string;
  valueA: string;
  sourceB: string;
  valueB: string;
  severity: 'info' | 'warning' | 'critical';
  resolved?: boolean;
}

export interface MissingInfoItem {
  id: string;
  section: string;
  item: string;
  requiresBranchConfirmation: boolean;
}

export interface LiabilityPositionRow {
  concernName: string;
  mode: string;
  limit: string;
  outstanding: string;
  validity: string;
  overdue: string;
  recovery: string;
  category: 'Funded' | 'Non Funded';
}

export interface CibRowValues {
  sibBorrower: string;
  sibGuarantor: string;
  otherBorrower: string;
  otherGuarantor: string;
}

export const CIB_STATUS_ROWS = [
  'STD',
  'SMA',
  'SS',
  'DF',
  'BL',
  'Willful Default (WD)',
  'Write-Off',
  'Non-Funded',
  'Stay Order',
] as const;

export interface LegalActionRow {
  caseType: string;
  caseNo: string;
  filingDate: string;
  amount: string;
  previousDate: string;
  nextDate: string;
  presentStatus: string;
}

export interface AuditStatusRow {
  authority: string;
  lastDate: string;
  objectionStatus: string;
  objections: string;
  branchReply: string;
}

export interface CollateralScheduleItem {
  label: string;
  description: string;
}

export interface ValuationRow {
  schedule: string;
  origBranchMV: string;
  origBranchFSV: string;
  origSurveyorMV: string;
  origSurveyorFSV: string;
  presBranchMV: string;
  presBranchFSV: string;
  presSurveyorMV: string;
  presSurveyorFSV: string;
  presAvcMV: string;
  presAvcFSV: string;
}

export interface FinancialSummaryRow {
  year: string;
  grossSales: string;
  grossProfit: string;
  netProfit: string;
  totalAsset: string;
  totalLiabilities: string;
  netWorth: string;
}

export interface SanctionRow {
  sanction: string;
  date: string;
  limit: string;
  remarks: string;
}

export interface DirectorRow {
  name: string;
  age: string;
  education: string;
  designation: string;
  sharePct: string;
  experience: string;
  netWorth: string;
}

export interface BankDirectorshipRow {
  directorName: string;
  bankName: string;
  designation: string;
  sharePct: string;
  numShares: string;
}

export interface ReschedulingMemoData {
  inputMonetaryUnit: 'BDT' | 'Million' | 'Lakh';
  header: {
    memoTag: string;
    agendaNo: string;
    bodMemoNo: string;
    date: string;
    accountName: string;
    branchName: string;
    reschedulingOrdinal: string;
    facilityMode: string;
    accountNo: string;
    brpdCircularNo: string;
    brpdCircularDate: string;
    subsequentAmendments: string;
    conversionMode: string;
    unitNameFooter: string;
  };
  mainTable: {
    mode: string;
    limitOriginal: string;
    limitRsd: string;
    asOnDate: string;
    principalOS: string;
    principalRsd: string;
    chargesOS: string;
    chargesRsd: string;
    gestationRentOS: string; // always blank per rule
    gestationRentRsd: string; // always blank per rule
    chargedProfitOS: string;
    chargedProfitRsd: string;
    compensationOS: string;
    compensationRsd: string;
    unchargedCompensationOS: string;
    unchargedCompensationRsd: string;
    unchargedProfitIBBOS: string; // always blank per rule
    unchargedProfitIBBRsd: string; // always blank per rule
    repaymentTillDateOS: string;
    repaymentTillDateRsd: string; // always blank per rule
    grandTotalOS: string;
    grandTotalRsd: string;
    securityMV: string;
    securityFSV: string;
    remarksNote: string;
  };
  downPayment: {
    requiredAmount: string;
    paidAmount: string;
    percentage: string;
    asOnDate: string;
    accountNo: string;
    evidenceNote: string;
    isBalanceOnlyNotDeposited: boolean;
    basisAmountForPercent: string;
  };
  keyPoints: {
    brpdNo: string;
    brpdDate: string;
    amendmentLetterNo: string;
    amendmentDate: string;
    narrative: string;
  };
  justification: {
    pointA: string;
    pointB: string;
    pointC: string;
    previousBoardDecision: string;
  };
  narratives: {
    accountHistory: string;
    natureOfBusiness: string;
    sourceOfRepayment: string;
    valuationReductionExplanation: string;
    projectionReasonability: string;
    clientPrayerRefDate: string;
    clientPrayer: string;
    branchProposalRef: string;
    branchProposalDate: string;
    branchRecommendation: string;
    branchVisitReport: string;
    iccdRecommendation: string;
    rmdRecommendation: string;
    imrdObservation: string;
    investmentCommitteeRecommendation: string;
    mecHoicDate: string;
    mecMeetingDate: string;
    mecRecommendation: string;
  };
  proposalParticulars: {
    hpsmTenureActual: string;
    hpsmDownPaymentText: string;
    hpsmGestationActual: string;
    hpsmBranchTenure: string;
    hpsmSamdTenure: string;
    hpsmHoicTenure: string;
    hpsmMecTenure: string;
    hpsmBranchGestation: string;
    hpsmSamdGestation: string;
    hpsmHoicGestation: string;
    hpsmMecGestation: string;
    baimTenureActual: string;
    baimDownPaymentText: string;
    baimGestationActual: string;
    baimBranchTenure: string;
    baimSamdTenure: string;
    baimHoicTenure: string;
    baimMecTenure: string;
    baimBranchGestation: string;
    baimSamdGestation: string;
    baimHoicGestation: string;
    baimMecGestation: string;
    profitServiceNote: string;
  };
  liabilityAsOnDate: string;
  liabilityPositions: LiabilityPositionRow[];
  cib: {
    reportDate: string;
    remarks: string;
    rows: Record<string, CibRowValues>;
  };
  legalActions: LegalActionRow[];
  auditStatus: AuditStatusRow[];
  primarySecurity: {
    stockDate: string;
    stockValue: string;
    machineryValue: string;
    assignmentBillsValue: string;
    marginDate: string;
    marginValue: string;
    totalPrimarySecurity: string;
  };
  collateralSchedules: CollateralScheduleItem[];
  valuationMeta: {
    origBranchDate: string;
    origSurveyorDate: string;
    presBranchDate: string;
    presSurveyorDate: string;
    presAvcDate: string;
    lowestSecurityValue: string;
    coveragePct: string;
    coverageBasisNote: string;
    machineryListNote: string;
    chequesCount: string;
  };
  valuationRows: ValuationRow[];
  financials: {
    balanceSheetDate: string;
    auditStatus: 'Audited' | 'Un-Audited' | 'Not Provided';
    auditFirm: string;
    summary: FinancialSummaryRow[];
    balanceSheet: {
      paidUpCapital: string;
      revaluationReserve: string;
      revaluationSurplusShare: string;
      retainedEarnings: string;
      netProfitDuringYear: string;
      unrealizedGain: string;
      totalEquity: string;
      sundryCreditors: string;
      shortTermLoan: string;
      longTermLoanCurrent: string;
      leaseholdCurrent: string;
      accruedLiabilities: string;
      provisionIncomeTax: string;
      wppf: string;
      currentLiabilitySubTotal: string;
      termLiability: string;
      totalLiability: string;
      grandTotalLiabCapital: string;
      netWorth: string;
      cashBankBalance: string;
      accountReceivables: string;
      closingStock: string;
      securityDepositAdvances: string;
      marketableSecurities: string;
      otherReceivables: string;
      advancedIncomeTax: string;
      currentAssetsSubTotal: string;
      ppe: string;
      intangibleAssets: string;
      investmentShares: string;
      investmentSubAssoc: string;
      investmentAssoc: string;
      investmentOther: string;
      tradeReceivables: string;
      fixedAssetsSubTotal: string;
      grandTotalAssets: string;
    };
    incomeStatementYears: string[];
    incomeStatement: {
      sales: string[];
      cogs: string[];
      grossProfit: string[];
      adminExpenses: string[];
      sellingExpenses: string[];
      operatingProfit: string[];
      nonOperatingIncome: string[];
      financialCost: string[];
      otherExpenses: string[];
      netProfitBeforeTax: string[];
      tax: string[];
      netProfitAfterTax: string[];
    };
    cashFlowYears: string[];
    cashFlow: {
      operating: string[];
      investing: string[];
      financing: string[];
      netChange: string[];
      previousCash: string[];
      closingCash: string[];
    };
  };
  projectedFinancials: {
    yearsLabel: string;
    summary: FinancialSummaryRow[];
    cashFlowYears: string[];
    cashFlow: {
      netProfit: string[];
      depreciation: string[];
      changeAssets: string[];
      changeLiabilities: string[];
      operatingNet: string[];
      investing: string[];
      bankOverdraft: string[];
      directorLoan: string[];
      bankNbfiLoan: string[];
      netIncrease: string[];
      openingCash: string[];
      closingCash: string[];
    };
    existingMonthlyEmi: string;
    proposedMonthlyEmi: string;
    totalMonthlyEmi: string;
    totalAnnualInstallment: string;
  };
  sanctions: SanctionRow[];
  clientParticulars: {
    name: string;
    uniqueCustomerId: string;
    awcdMsdAccount: string;
    businessType: string;
    managementType: string;
    clientType: string;
    keyPersonPhone: string;
    address: string;
    officeAddress: string;
    factoryAddress: string;
    rjsc: string;
    tin: string;
    tradeLicense: string;
    irc: string;
    erc: string;
    phoneFax: string;
    envClearance: string;
    bin: string;
    fireLicense: string;
    purposeOfInvestment: string;
    limitOfInvestment: string;
    modeOfInvestment: string;
    lastVisitDate: string;
    stockPosition: string;
    fixedAsset: string;
    businessNetWorth: string;
    insuranceCoverage: string;
    originalInvestmentDate: string;
    recommendingManager: string;
    expiryDate: string;
    presentLiability: string;
    classificationStatus: string;
    rescheduleAmount: string;
    downPayment: string;
    typeOfRescheduling: string;
    waiverCompensation: string;
  };
  directors: DirectorRow[];
  bankDirectorships: BankDirectorshipRow[];
  creditRating: {
    ratedBy: string;
    dateOfRating: string;
    longTerm: string;
    shortTerm: string;
    outlook: string;
    validity: string;
  };
  iirr: {
    quantitativeScore: string;
    qualitativeScore: string;
    totalScore: string;
    financialsDate: string;
    analysisDate: string;
    grade: string;
  };
  dosInfo: {
    investmentAccountType: string;
    totalOutstanding: string;
    overdueAmount: string;
    reschedulingTimes: string;
    extensionValidityReason: string;
    requiredDownPayment: string;
    recoveredDownPaymentCash: string;
    recentCibReport: string;
    complianceStatus: string;
  };
  facilityParticulars: {
    facility: string;
    outstanding: string;
    downPayment: string;
    tenor: string;
    gestation: string;
    rateOfReturn: string;
    repaymentMethod: string;
  };
  specialTermsRate: string;
  samdCircularDate: string;
  signatories: {
    dmdName: string;
    dmdTitle: string;
    amdName: string;
    amdTitle: string;
    mdName: string;
    mdTitle: string;
    mdSubtitle: string;
  };
  traceability: TraceabilityEntry[];
  discrepancies: DiscrepancyItem[];
  missingItems: MissingInfoItem[];
  lockedSections: string[];
  lastSynthesizedAt?: string;
  templateProfileId?: string;
  templateReplacements?: Record<string, string>;
}

export type WorkspaceSection =
  | 'dashboard'
  | 'upload'
  | 'analysis'
  | 'extracted'
  | 'particulars'
  | 'preview'
  | 'export'
  | 'developer';
