import { CIB_STATUS_ROWS, ReschedulingMemoData } from '../types/memo';
import {
  normalizeSynthesizedMemoToMillion,
  recalculateMemoTotals,
  syncCrossSectionConsistency,
} from './calculations';

export function createEmptyMemo(): ReschedulingMemoData {
  const cibRows: ReschedulingMemoData['cib']['rows'] = {};
  for (const status of CIB_STATUS_ROWS) {
    cibRows[status] = {
      sibBorrower: '',
      sibGuarantor: '',
      otherBorrower: '',
      otherGuarantor: '',
    };
  }

  return {
    inputMonetaryUnit: 'Million',
    header: {
      memoTag: '......Rescheduling',
      agendaNo: '',
      bodMemoNo: '2026/',
      date: '',
      accountName: '',
      branchName: '',
      reschedulingOrdinal: '1st/2nd/3rd time Rescheduling or Special Rescheduling',
      facilityMode: '',
      accountNo: '',
      brpdCircularNo: '',
      brpdCircularDate: '',
      subsequentAmendments: '',
      conversionMode: '',
      unitNameFooter: 'Union Bank Unit',
    },
    mainTable: {
      mode: '',
      limitOriginal: '',
      limitRsd: '',
      asOnDate: '',
      principalOS: '',
      principalRsd: '',
      chargesOS: '',
      chargesRsd: '',
      gestationRentOS: '',
      gestationRentRsd: '',
      chargedProfitOS: '',
      chargedProfitRsd: '',
      compensationOS: '',
      compensationRsd: '',
      unchargedCompensationOS: '',
      unchargedCompensationRsd: '',
      unchargedProfitIBBOS: '',
      unchargedProfitIBBRsd: '',
      repaymentTillDateOS: '',
      repaymentTillDateRsd: '',
      grandTotalOS: '',
      grandTotalRsd: '',
      securityMV: '',
      securityFSV: '',
      remarksNote: '',
    },
    downPayment: {
      requiredAmount: '',
      paidAmount: '',
      percentage: '',
      asOnDate: '',
      accountNo: '',
      evidenceNote: '',
      isBalanceOnlyNotDeposited: false,
      basisAmountForPercent: '',
    },
    keyPoints: {
      brpdNo: '',
      brpdDate: '',
      amendmentLetterNo: '',
      amendmentDate: '',
      narrative: '',
    },
    justification: {
      pointA: '',
      pointB: '',
      pointC: '',
      previousBoardDecision: '',
    },
    narratives: {
      accountHistory: '',
      natureOfBusiness: '',
      sourceOfRepayment: '',
      valuationReductionExplanation: '',
      projectionReasonability: '',
      clientPrayerRefDate: '',
      clientPrayer: '',
      branchProposalRef: '',
      branchProposalDate: '',
      branchRecommendation: '',
      branchVisitReport: '',
      iccdRecommendation: '',
      rmdRecommendation: '',
      imrdObservation: '',
      investmentCommitteeRecommendation: '',
      mecHoicDate: '',
      mecMeetingDate: '',
      mecRecommendation: '',
    },
    proposalParticulars: {
      hpsmTenureActual: '',
      hpsmDownPaymentText: '',
      hpsmGestationActual: '',
      hpsmBranchTenure: '',
      hpsmSamdTenure: '',
      hpsmHoicTenure: '',
      hpsmMecTenure: '',
      hpsmBranchGestation: '',
      hpsmSamdGestation: '',
      hpsmHoicGestation: '',
      hpsmMecGestation: '',
      baimTenureActual: '',
      baimDownPaymentText: '',
      baimGestationActual: '',
      baimBranchTenure: '',
      baimSamdTenure: '',
      baimHoicTenure: '',
      baimMecTenure: '',
      baimBranchGestation: '',
      baimSamdGestation: '',
      baimHoicGestation: '',
      baimMecGestation: '',
      profitServiceNote: '',
    },
    liabilityAsOnDate: '',
    liabilityPositions: [],
    cib: {
      reportDate: '',
      remarks: '',
      rows: cibRows,
    },
    legalActions: [],
    auditStatus: [
      { authority: 'IC & CD', lastDate: '', objectionStatus: '', objections: '', branchReply: '' },
      { authority: 'DBI, Bangladesh Bank', lastDate: '', objectionStatus: '', objections: '', branchReply: '' },
      { authority: 'DOS, Bangladesh Bank', lastDate: '', objectionStatus: '', objections: '', branchReply: '' },
      { authority: 'BFIU, Bangladesh Bank', lastDate: '', objectionStatus: '', objections: '', branchReply: '' },
      { authority: 'BRD, Bangladesh Bank', lastDate: '', objectionStatus: '', objections: '', branchReply: '' },
      { authority: 'ACC(Anti-Corruption Commission)', lastDate: '', objectionStatus: '', objections: '', branchReply: '' },
    ],
    primarySecurity: {
      stockDate: '',
      stockValue: '',
      machineryValue: '',
      assignmentBillsValue: '',
      marginDate: '',
      marginValue: '',
      totalPrimarySecurity: '',
    },
    collateralSchedules: [
      { label: 'Schedule-01', description: '' },
      { label: 'Schedule-02', description: '' },
      { label: 'Schedule-03', description: '' },
      { label: 'Schedule-04', description: '' },
    ],
    valuationMeta: {
      origBranchDate: '',
      origSurveyorDate: '',
      presBranchDate: '',
      presSurveyorDate: '',
      presAvcDate: '',
      lowestSecurityValue: '',
      coveragePct: '',
      coverageBasisNote: '',
      machineryListNote: '',
      chequesCount: '',
    },
    valuationRows: [
      { schedule: 'Schedule-01', origBranchMV: '', origBranchFSV: '', origSurveyorMV: '', origSurveyorFSV: '', presBranchMV: '', presBranchFSV: '', presSurveyorMV: '', presSurveyorFSV: '', presAvcMV: '', presAvcFSV: '' },
      { schedule: 'Schedule-02', origBranchMV: '', origBranchFSV: '', origSurveyorMV: '', origSurveyorFSV: '', presBranchMV: '', presBranchFSV: '', presSurveyorMV: '', presSurveyorFSV: '', presAvcMV: '', presAvcFSV: '' },
      { schedule: 'Schedule-03', origBranchMV: '', origBranchFSV: '', origSurveyorMV: '', origSurveyorFSV: '', presBranchMV: '', presBranchFSV: '', presSurveyorMV: '', presSurveyorFSV: '', presAvcMV: '', presAvcFSV: '' },
      { schedule: 'Schedule-04', origBranchMV: '', origBranchFSV: '', origSurveyorMV: '', origSurveyorFSV: '', presBranchMV: '', presBranchFSV: '', presSurveyorMV: '', presSurveyorFSV: '', presAvcMV: '', presAvcFSV: '' },
      { schedule: 'Building', origBranchMV: '', origBranchFSV: '', origSurveyorMV: '', origSurveyorFSV: '', presBranchMV: '', presBranchFSV: '', presSurveyorMV: '', presSurveyorFSV: '', presAvcMV: '', presAvcFSV: '' },
      { schedule: 'Machinery*', origBranchMV: '', origBranchFSV: '', origSurveyorMV: '', origSurveyorFSV: '', presBranchMV: '', presBranchFSV: '', presSurveyorMV: '', presSurveyorFSV: '', presAvcMV: '', presAvcFSV: '' },
      { schedule: 'Other', origBranchMV: '', origBranchFSV: '', origSurveyorMV: '', origSurveyorFSV: '', presBranchMV: '', presBranchFSV: '', presSurveyorMV: '', presSurveyorFSV: '', presAvcMV: '', presAvcFSV: '' },
    ],
    financials: {
      balanceSheetDate: '',
      auditStatus: 'Not Provided',
      auditFirm: '',
      summary: [{ year: '', grossSales: '', grossProfit: '', netProfit: '', totalAsset: '', totalLiabilities: '', netWorth: '' }],
      balanceSheet: {
        paidUpCapital: '', revaluationReserve: '', revaluationSurplusShare: '', retainedEarnings: '', netProfitDuringYear: '', unrealizedGain: '', totalEquity: '',
        sundryCreditors: '', shortTermLoan: '', longTermLoanCurrent: '', leaseholdCurrent: '', accruedLiabilities: '', provisionIncomeTax: '', wppf: '', currentLiabilitySubTotal: '',
        termLiability: '', totalLiability: '', grandTotalLiabCapital: '', netWorth: '',
        cashBankBalance: '', accountReceivables: '', closingStock: '', securityDepositAdvances: '', marketableSecurities: '', otherReceivables: '', advancedIncomeTax: '', currentAssetsSubTotal: '',
        ppe: '', intangibleAssets: '', investmentShares: '', investmentSubAssoc: '', investmentAssoc: '', investmentOther: '', tradeReceivables: '', fixedAssetsSubTotal: '', grandTotalAssets: '',
      },
      incomeStatementYears: ['', '', ''],
      incomeStatement: {
        sales: ['', '', ''], cogs: ['', '', ''], grossProfit: ['', '', ''],
        adminExpenses: ['', '', ''], sellingExpenses: ['', '', ''], operatingProfit: ['', '', ''],
        nonOperatingIncome: ['', '', ''], financialCost: ['', '', ''], otherExpenses: ['', '', ''],
        netProfitBeforeTax: ['', '', ''], tax: ['', '', ''], netProfitAfterTax: ['', '', ''],
      },
      cashFlowYears: ['', '', ''],
      cashFlow: {
        operating: ['', '', ''], investing: ['', '', ''], financing: ['', '', ''],
        netChange: ['', '', ''], previousCash: ['', '', ''], closingCash: ['', '', ''],
      },
    },
    projectedFinancials: {
      yearsLabel: '',
      summary: [{ year: '', grossSales: '', grossProfit: '', netProfit: '', totalAsset: '', totalLiabilities: '', netWorth: '' }],
      cashFlowYears: ['', '', ''],
      cashFlow: {
        netProfit: ['', '', ''], depreciation: ['', '', ''], changeAssets: ['', '', ''], changeLiabilities: ['', '', ''],
        operatingNet: ['', '', ''], investing: ['', '', ''], bankOverdraft: ['', '', ''],
        directorLoan: ['', '', ''], bankNbfiLoan: ['', '', ''], netIncrease: ['', '', ''],
        openingCash: ['', '', ''], closingCash: ['', '', ''],
      },
      existingMonthlyEmi: '',
      proposedMonthlyEmi: '',
      totalMonthlyEmi: '',
      totalAnnualInstallment: '',
    },
    sanctions: [
      { sanction: '', date: '', limit: '', remarks: '' },
      { sanction: '', date: '', limit: '', remarks: '' },
      { sanction: '', date: '', limit: '', remarks: '' },
      { sanction: '', date: '', limit: '', remarks: '' },
    ],
    clientParticulars: {
      name: '', uniqueCustomerId: '', awcdMsdAccount: '', businessType: '', managementType: '',
      clientType: '', keyPersonPhone: '', address: '', officeAddress: '', factoryAddress: '',
      rjsc: '', tin: '', tradeLicense: '', irc: '', erc: '', phoneFax: '',
      envClearance: '', bin: '', fireLicense: '', purposeOfInvestment: '', limitOfInvestment: '',
      modeOfInvestment: '', lastVisitDate: '', stockPosition: '', fixedAsset: '',
      businessNetWorth: '', insuranceCoverage: '', originalInvestmentDate: '', recommendingManager: '',
      expiryDate: '', presentLiability: '', classificationStatus: '', rescheduleAmount: '',
      downPayment: '', typeOfRescheduling: '', waiverCompensation: '',
    },
    directors: [],
    bankDirectorships: [],
    creditRating: { ratedBy: '', dateOfRating: '', longTerm: '', shortTerm: '', outlook: '', validity: '' },
    iirr: { quantitativeScore: '', qualitativeScore: '', totalScore: '', financialsDate: '', analysisDate: '', grade: '' },
    dosInfo: {
      investmentAccountType: '', totalOutstanding: '', overdueAmount: '', reschedulingTimes: '',
      extensionValidityReason: '', requiredDownPayment: '', recoveredDownPaymentCash: '',
      recentCibReport: '', complianceStatus: '',
    },
    facilityParticulars: {
      facility: '', outstanding: '', downPayment: '', tenor: '', gestation: '', rateOfReturn: '', repaymentMethod: '',
    },
    specialTermsRate: '',
    samdCircularDate: '',
    signatories: {
      dmdName: 'Shahidur Rahman khan',
      dmdTitle: 'Deputy Managing Director & CRO',
      amdName: 'Ahmed Zafrul Hasan',
      amdTitle: 'Additional Managing Director & COO',
      mdName: 'Abedur Rahman Sikder',
      mdTitle: 'Managing Director',
      mdSubtitle: '(Transferee of the assets and liabilities of EXIM Bank, SIBL, FSIB, Global Islami Bank and Union Bank)',
    },
    traceability: [],
    discrepancies: [],
    missingItems: [],
    lockedSections: [],
  };
}

function padArr(arr: unknown, len = 3): string[] {
  const source = Array.isArray(arr) ? arr.map((v) => (v == null ? '' : String(v))) : [];
  while (source.length < len) source.push('');
  return source.slice(0, len);
}

function fillIfBlank(val: string | undefined | null, placeholder: string): string {
  const s = (val ?? '').trim();
  return s.length > 0 ? s : placeholder;
}

/**
 * Ensures the entire memo is always populated and complete without fabricating numbers or dates.
 * Mandatory blank numeric cells (gestationRent, unchargedProfitIBB, repaymentTillDateRsd) stay "".
 */
export function ensureCompleteOutputFields(
  memo: ReschedulingMemoData,
  locked: Set<string> = new Set(memo.lockedSections || [])
): ReschedulingMemoData {
  const next: ReschedulingMemoData = structuredClone(memo);

  if (!locked.has('header')) {
    next.header.agendaNo = fillIfBlank(next.header.agendaNo, 'Requires Confirmation');
    next.header.date = fillIfBlank(next.header.date, 'Requires Confirmation');
    next.header.accountName = fillIfBlank(next.header.accountName, 'Requires Confirmation');
    next.header.branchName = fillIfBlank(next.header.branchName, 'Requires Confirmation');
    next.header.facilityMode = fillIfBlank(next.header.facilityMode, 'Not Available');
    next.header.accountNo = fillIfBlank(next.header.accountNo, 'Not Available');
    next.header.brpdCircularNo = fillIfBlank(next.header.brpdCircularNo, 'Requires Confirmation');
    next.header.brpdCircularDate = fillIfBlank(next.header.brpdCircularDate, 'Requires Confirmation');
    next.header.conversionMode = fillIfBlank(next.header.conversionMode, 'Not Available');
  }

  if (!locked.has('mainTable')) {
    next.mainTable.mode = fillIfBlank(next.mainTable.mode, 'Not Available');
    next.mainTable.asOnDate = fillIfBlank(next.mainTable.asOnDate, 'Requires Confirmation');
    next.mainTable.remarksNote = fillIfBlank(
      next.mainTable.remarksNote,
      'Requires Confirmation — Verify against latest Customer Outstanding & Performance Reports.'
    );
  }

  if (!locked.has('downPayment')) {
    next.downPayment.asOnDate = fillIfBlank(next.downPayment.asOnDate, 'Not Available');
    next.downPayment.accountNo = fillIfBlank(next.downPayment.accountNo, 'Not Available');
    next.downPayment.evidenceNote = fillIfBlank(
      next.downPayment.evidenceNote,
      'Requires Confirmation — Account statement deposit evidence not verified.'
    );
  }

  if (!locked.has('keyPoints')) {
    next.keyPoints.brpdNo = fillIfBlank(next.keyPoints.brpdNo, 'Requires Confirmation');
    next.keyPoints.brpdDate = fillIfBlank(next.keyPoints.brpdDate, 'Requires Confirmation');
    next.keyPoints.narrative = fillIfBlank(
      next.keyPoints.narrative,
      'Requires Confirmation — Applicable BRPD circular terms and eligibility details to be verified against branch records.'
    );
  }

  if (!locked.has('justification')) {
    next.justification.pointA = fillIfBlank(
      next.justification.pointA,
      'Requires Confirmation — Verify business viability and cash-flow basis from Branch Proposal and supporting documents.'
    );
    next.justification.pointB = fillIfBlank(
      next.justification.pointB,
      'Requires Confirmation — Subject to branch confirmation regarding fraud and forgery status.'
    );
    next.justification.pointC = fillIfBlank(
      next.justification.pointC,
      'Requires Confirmation — Subject to branch confirmation regarding willful defaulter status.'
    );
    next.justification.previousBoardDecision = fillIfBlank(
      next.justification.previousBoardDecision,
      'Requires Confirmation — Previous Board decision record not available in uploaded documents.'
    );
  }

  if (!locked.has('narratives')) {
    next.narratives.accountHistory = fillIfBlank(next.narratives.accountHistory, 'Not Available — Account history requires confirmation from branch records.');
    next.narratives.natureOfBusiness = fillIfBlank(next.narratives.natureOfBusiness, 'Not Available — Nature of business requires confirmation.');
    next.narratives.sourceOfRepayment = fillIfBlank(next.narratives.sourceOfRepayment, 'Requires Confirmation — Source of repayment to be substantiated by branch proposal / financials.');
    next.narratives.valuationReductionExplanation = fillIfBlank(next.narratives.valuationReductionExplanation, 'Not Available — Subject to branch/surveyor confirmation if valuation decreased.');
    next.narratives.projectionReasonability = fillIfBlank(next.narratives.projectionReasonability, 'Not Available — Projected financial statements not available or require confirmation.');
    next.narratives.clientPrayer = fillIfBlank(next.narratives.clientPrayer, 'Not Available — Client rescheduling application not provided.');
    next.narratives.branchRecommendation = fillIfBlank(next.narratives.branchRecommendation, 'Requires Confirmation — Branch Proposal recommendation to be verified.');
    next.narratives.branchVisitReport = fillIfBlank(next.narratives.branchVisitReport, 'Not Available — Branch visit report not provided.');
    next.narratives.iccdRecommendation = fillIfBlank(next.narratives.iccdRecommendation, 'Requires Confirmation — ICCD observation not provided.');
    next.narratives.rmdRecommendation = fillIfBlank(next.narratives.rmdRecommendation, 'Requires Confirmation — RMD recommendation not provided.');
    next.narratives.imrdObservation = fillIfBlank(next.narratives.imrdObservation, 'Requires Confirmation — IMRD observation not provided.');
    next.narratives.investmentCommitteeRecommendation = fillIfBlank(next.narratives.investmentCommitteeRecommendation, 'Requires Confirmation — Investment Committee recommendation pending.');
    next.narratives.mecRecommendation = fillIfBlank(next.narratives.mecRecommendation, 'Requires Confirmation — MEC/HOIC recommendation pending.');
  }

  next.cib.reportDate = fillIfBlank(next.cib.reportDate, 'Not Available');
  next.cib.remarks = fillIfBlank(
    next.cib.remarks,
    'Requires Confirmation — Latest CIB report not available or requires verification.'
  );

  next.auditStatus = next.auditStatus.map((row) => ({
    ...row,
    lastDate: fillIfBlank(row.lastDate, 'Not Available'),
    objectionStatus: fillIfBlank(row.objectionStatus, 'Requires Confirmation'),
    objections: fillIfBlank(row.objections, 'Not Available'),
    branchReply: fillIfBlank(row.branchReply, 'Requires Confirmation'),
  }));

  next.creditRating.ratedBy = fillIfBlank(next.creditRating.ratedBy, 'Not Available');
  next.creditRating.dateOfRating = fillIfBlank(next.creditRating.dateOfRating, 'Not Available');
  next.creditRating.longTerm = fillIfBlank(next.creditRating.longTerm, 'Not Available');
  next.creditRating.shortTerm = fillIfBlank(next.creditRating.shortTerm, 'Not Available');
  next.creditRating.outlook = fillIfBlank(next.creditRating.outlook, 'Not Available');
  next.creditRating.validity = fillIfBlank(next.creditRating.validity, 'Not Available');

  next.iirr.grade = fillIfBlank(next.iirr.grade, 'Not Available');
  next.iirr.analysisDate = fillIfBlank(next.iirr.analysisDate, 'Not Available');

  next.clientParticulars.name = fillIfBlank(
    next.clientParticulars.name,
    next.header.accountName || 'Requires Confirmation'
  );
  next.clientParticulars.businessType = fillIfBlank(next.clientParticulars.businessType, 'Not Available');
  next.clientParticulars.address = fillIfBlank(next.clientParticulars.address, 'Not Available');
  next.clientParticulars.tin = fillIfBlank(next.clientParticulars.tin, 'Not Available');
  next.clientParticulars.bin = fillIfBlank(next.clientParticulars.bin, 'Not Available');
  next.clientParticulars.tradeLicense = fillIfBlank(next.clientParticulars.tradeLicense, 'Not Available');
  next.clientParticulars.insuranceCoverage = fillIfBlank(next.clientParticulars.insuranceCoverage, 'Requires Confirmation');
  next.clientParticulars.classificationStatus = fillIfBlank(next.clientParticulars.classificationStatus, 'Requires Confirmation');
  next.clientParticulars.typeOfRescheduling = fillIfBlank(next.clientParticulars.typeOfRescheduling, 'Requires Confirmation');

  next.dosInfo.recentCibReport = fillIfBlank(next.dosInfo.recentCibReport, 'Requires Confirmation');
  next.dosInfo.complianceStatus = fillIfBlank(next.dosInfo.complianceStatus, 'Requires Confirmation');

  next.facilityParticulars.facility = fillIfBlank(
    next.facilityParticulars.facility,
    next.mainTable.mode || 'Not Available'
  );
  next.facilityParticulars.repaymentMethod = fillIfBlank(next.facilityParticulars.repaymentMethod, 'Requires Confirmation');

  next.collateralSchedules = next.collateralSchedules.map((cs) => ({
    ...cs,
    description: fillIfBlank(cs.description, 'Not Available'),
  }));

  // Guarantee mandatory blank numeric cells remain blank
  next.mainTable.gestationRentOS = '';
  next.mainTable.gestationRentRsd = '';
  next.mainTable.unchargedProfitIBBOS = '';
  next.mainTable.unchargedProfitIBBRsd = '';
  next.mainTable.repaymentTillDateRsd = '';

  return next;
}

/**
 * Safely merges AI-synthesized JSON into the full blank template, preserving
 * every required row, blank field, user-locked section, and exact Million BDT conversion.
 */
export function mergeSynthesizedMemo(
  current: ReschedulingMemoData,
  raw: Record<string, unknown>,
  batchUnits?: { unitA?: 'BDT' | 'Million' | 'Lakh'; unitB?: 'BDT' | 'Million' | 'Lakh' }
): ReschedulingMemoData {
  const base = createEmptyMemo();
  const locked = new Set(current.lockedSections || []);

  const mergeObj = <T extends object>(target: T, src: unknown): T => {
    if (!src || typeof src !== 'object') return target;
    const s = src as Record<string, unknown>;
    const out = { ...target } as Record<string, unknown>;
    for (const k of Object.keys(target)) {
      if (s[k] !== undefined && s[k] !== null) {
        const curVal = (target as Record<string, unknown>)[k];
        if (typeof curVal === 'string') {
          out[k] = String(s[k]);
        } else if (typeof curVal === 'boolean') {
          out[k] = Boolean(s[k]);
        }
      }
    }
    return out as T;
  };

  base.header = locked.has('header') ? current.header : mergeObj(base.header, raw.header);
  base.mainTable = locked.has('mainTable') ? current.mainTable : mergeObj(base.mainTable, raw.mainTable);
  base.downPayment = locked.has('downPayment') ? current.downPayment : mergeObj(base.downPayment, raw.downPayment);
  base.keyPoints = locked.has('keyPoints') ? current.keyPoints : mergeObj(base.keyPoints, raw.keyPoints);
  base.justification = locked.has('justification') ? current.justification : mergeObj(base.justification, raw.justification);
  base.narratives = locked.has('narratives') ? current.narratives : mergeObj(base.narratives, raw.narratives);
  base.proposalParticulars = locked.has('proposalParticulars')
    ? current.proposalParticulars
    : mergeObj(base.proposalParticulars, raw.proposalParticulars);

  base.liabilityAsOnDate = String(raw.liabilityAsOnDate || base.mainTable.asOnDate || '');
  if (Array.isArray(raw.liabilityPositions)) {
    base.liabilityPositions = raw.liabilityPositions.map((r: Record<string, unknown>) => ({
      concernName: String(r?.concernName || ''),
      mode: String(r?.mode || ''),
      limit: String(r?.limit || ''),
      outstanding: String(r?.outstanding || ''),
      validity: String(r?.validity || ''),
      overdue: String(r?.overdue || ''),
      recovery: String(r?.recovery || ''),
      category: r?.category === 'Non Funded' ? 'Non Funded' : 'Funded',
    }));
  }

  if (raw.cib && typeof raw.cib === 'object') {
    const c = raw.cib as Record<string, unknown>;
    base.cib.reportDate = String(c.reportDate || '');
    base.cib.remarks = String(c.remarks || '');
    if (c.rows && typeof c.rows === 'object') {
      const rr = c.rows as Record<string, Record<string, unknown>>;
      for (const status of CIB_STATUS_ROWS) {
        if (rr[status]) {
          base.cib.rows[status] = {
            sibBorrower: String(rr[status].sibBorrower || ''),
            sibGuarantor: String(rr[status].sibGuarantor || ''),
            otherBorrower: String(rr[status].otherBorrower || ''),
            otherGuarantor: String(rr[status].otherGuarantor || ''),
          };
        }
      }
    }
  }

  if (Array.isArray(raw.legalActions)) {
    base.legalActions = raw.legalActions.map((r: Record<string, unknown>) => ({
      caseType: String(r?.caseType || ''),
      caseNo: String(r?.caseNo || ''),
      filingDate: String(r?.filingDate || ''),
      amount: String(r?.amount || ''),
      previousDate: String(r?.previousDate || ''),
      nextDate: String(r?.nextDate || ''),
      presentStatus: String(r?.presentStatus || ''),
    }));
  }

  if (Array.isArray(raw.auditStatus)) {
    base.auditStatus = base.auditStatus.map((row, idx) => {
      const found = (raw.auditStatus as Array<Record<string, unknown>>).find(
        (x) => String(x?.authority || '').toLowerCase().includes(row.authority.slice(0, 4).toLowerCase())
      ) || (raw.auditStatus as Array<Record<string, unknown>>)[idx];
      if (!found) return row;
      return {
        authority: row.authority,
        lastDate: String(found.lastDate || ''),
        objectionStatus: String(found.objectionStatus || ''),
        objections: String(found.objections || ''),
        branchReply: String(found.branchReply || ''),
      };
    });
  }

  base.primarySecurity = mergeObj(base.primarySecurity, raw.primarySecurity);

  if (Array.isArray(raw.collateralSchedules)) {
    base.collateralSchedules = base.collateralSchedules.map((sch, idx) => {
      const match = (raw.collateralSchedules as Array<Record<string, unknown>>)[idx];
      return {
        label: sch.label,
        description: String(match?.description || ''),
      };
    });
  }

  base.valuationMeta = mergeObj(base.valuationMeta, raw.valuationMeta);
  if (Array.isArray(raw.valuationRows)) {
    base.valuationRows = base.valuationRows.map((vr, idx) => {
      const match = (raw.valuationRows as Array<Record<string, unknown>>).find(
        (x) => String(x?.schedule || '').toLowerCase().replace(/\s+/g, '') === vr.schedule.toLowerCase().replace(/\s+/g, '')
      ) || (raw.valuationRows as Array<Record<string, unknown>>)[idx];
      if (!match) return vr;
      return mergeObj(vr, match);
    });
  }

  if (raw.financials && typeof raw.financials === 'object') {
    const f = raw.financials as Record<string, unknown>;
    base.financials.balanceSheetDate = String(f.balanceSheetDate || '');
    base.financials.auditStatus =
      f.auditStatus === 'Audited' || f.auditStatus === 'Un-Audited' ? f.auditStatus : 'Not Provided';
    base.financials.auditFirm = String(f.auditFirm || '');
    if (Array.isArray(f.summary) && f.summary.length > 0) {
      base.financials.summary = f.summary.map((s: Record<string, unknown>) => ({
        year: String(s?.year || ''),
        grossSales: String(s?.grossSales || ''),
        grossProfit: String(s?.grossProfit || ''),
        netProfit: String(s?.netProfit || ''),
        totalAsset: String(s?.totalAsset || ''),
        totalLiabilities: String(s?.totalLiabilities || ''),
        netWorth: String(s?.netWorth || ''),
      }));
    }
    base.financials.balanceSheet = mergeObj(base.financials.balanceSheet, f.balanceSheet);
    base.financials.incomeStatementYears = padArr(f.incomeStatementYears, 3);
    if (f.incomeStatement && typeof f.incomeStatement === 'object') {
      const is = f.incomeStatement as Record<string, unknown>;
      (Object.keys(base.financials.incomeStatement) as Array<keyof typeof base.financials.incomeStatement>).forEach(
        (k) => {
          base.financials.incomeStatement[k] = padArr(is[k], 3);
        }
      );
    }
    base.financials.cashFlowYears = padArr(f.cashFlowYears, 3);
    if (f.cashFlow && typeof f.cashFlow === 'object') {
      const cf = f.cashFlow as Record<string, unknown>;
      (Object.keys(base.financials.cashFlow) as Array<keyof typeof base.financials.cashFlow>).forEach((k) => {
        base.financials.cashFlow[k] = padArr(cf[k], 3);
      });
    }
  }

  if (raw.projectedFinancials && typeof raw.projectedFinancials === 'object') {
    const pf = raw.projectedFinancials as Record<string, unknown>;
    base.projectedFinancials.yearsLabel = String(pf.yearsLabel || '');
    base.projectedFinancials.existingMonthlyEmi = String(pf.existingMonthlyEmi || '');
    base.projectedFinancials.proposedMonthlyEmi = String(pf.proposedMonthlyEmi || '');
    if (Array.isArray(pf.summary) && pf.summary.length > 0) {
      base.projectedFinancials.summary = pf.summary.map((s: Record<string, unknown>) => ({
        year: String(s?.year || ''),
        grossSales: String(s?.grossSales || ''),
        grossProfit: String(s?.grossProfit || ''),
        netProfit: String(s?.netProfit || ''),
        totalAsset: String(s?.totalAsset || ''),
        totalLiabilities: String(s?.totalLiabilities || ''),
        netWorth: String(s?.netWorth || ''),
      }));
    }
    base.projectedFinancials.cashFlowYears = padArr(pf.cashFlowYears, 3);
    if (pf.cashFlow && typeof pf.cashFlow === 'object') {
      const pcf = pf.cashFlow as Record<string, unknown>;
      (Object.keys(base.projectedFinancials.cashFlow) as Array<keyof typeof base.projectedFinancials.cashFlow>).forEach(
        (k) => {
          base.projectedFinancials.cashFlow[k] = padArr(pcf[k], 3);
        }
      );
    }
  }

  if (Array.isArray(raw.sanctions) && raw.sanctions.length > 0) {
    base.sanctions = raw.sanctions.map((s: Record<string, unknown>) => ({
      sanction: String(s?.sanction || ''),
      date: String(s?.date || ''),
      limit: String(s?.limit || ''),
      remarks: String(s?.remarks || ''),
    }));
  }

  base.clientParticulars = mergeObj(base.clientParticulars, raw.clientParticulars);

  if (Array.isArray(raw.directors)) {
    base.directors = raw.directors.map((d: Record<string, unknown>) => ({
      name: String(d?.name || ''),
      age: String(d?.age || ''),
      education: String(d?.education || ''),
      designation: String(d?.designation || ''),
      sharePct: String(d?.sharePct || ''),
      experience: String(d?.experience || ''),
      netWorth: String(d?.netWorth || ''),
    }));
  }

  if (Array.isArray(raw.bankDirectorships)) {
    base.bankDirectorships = raw.bankDirectorships.map((d: Record<string, unknown>) => ({
      directorName: String(d?.directorName || ''),
      bankName: String(d?.bankName || ''),
      designation: String(d?.designation || ''),
      sharePct: String(d?.sharePct || ''),
      numShares: String(d?.numShares || ''),
    }));
  }

  base.creditRating = mergeObj(base.creditRating, raw.creditRating);
  base.iirr = mergeObj(base.iirr, raw.iirr);
  base.dosInfo = mergeObj(base.dosInfo, raw.dosInfo);
  base.facilityParticulars = mergeObj(base.facilityParticulars, raw.facilityParticulars);
  base.specialTermsRate = String(raw.specialTermsRate || '');
  base.samdCircularDate = String(raw.samdCircularDate || '');
  base.signatories = current.signatories; // Never overwrite bank executives from random uploads

  // Traceability
  const rawTrace = Array.isArray(raw.traceability) ? raw.traceability : [];
  base.traceability = rawTrace.map((t: Record<string, unknown>, i: number) => ({
    id: `tr-${i}-${Date.now()}`,
    fieldPath: String(t?.fieldPath || ''),
    label: String(t?.label || ''),
    value: String(t?.value || ''),
    sourceDoc: String(t?.sourceDoc || ''),
    sourceField: String(t?.sourceField || ''),
    sourceTotalType: String(t?.sourceTotalType || ''),
    pageRef: String(t?.pageRef || ''),
    origin:
      t?.origin === 'ai_calculated' || t?.origin === 'ai_narrative' || t?.origin === 'manual' || t?.origin === 'pending'
        ? t.origin
        : 'ai_extracted',
    note: String(t?.note || ''),
  }));

  // Discrepancies
  const rawDisc = Array.isArray(raw.discrepancies) ? raw.discrepancies : [];
  base.discrepancies = rawDisc
    .filter((d: Record<string, unknown>) => d && (d.field || d.description))
    .map((d: Record<string, unknown>, i: number) => ({
      id: `disc-${i}-${Date.now()}`,
      field: String(d?.field || ''),
      description: String(d?.description || ''),
      sourceA: String(d?.sourceA || ''),
      valueA: String(d?.valueA || ''),
      sourceB: String(d?.sourceB || ''),
      valueB: String(d?.valueB || ''),
      severity: d?.severity === 'critical' || d?.severity === 'info' ? d.severity : 'warning',
      resolved: false,
    }));

  // Missing items
  const rawMiss = Array.isArray(raw.missingItems) ? raw.missingItems : [];
  base.missingItems = rawMiss
    .filter((m: Record<string, unknown>) => m && (m.section || m.item))
    .map((m: Record<string, unknown>, i: number) => ({
      id: `miss-${i}-${Date.now()}`,
      section: String(m?.section || ''),
      item: String(m?.item || ''),
      requiresBranchConfirmation: m?.requiresBranchConfirmation !== false,
    }));

  base.lockedSections = Array.from(locked);
  base.lastSynthesizedAt = new Date().toISOString();

  // Preserve exact uploaded sample slot replacements (merged with any existing replacements)
  if (raw.templateReplacements && typeof raw.templateReplacements === 'object') {
    const cleanMap: Record<string, string> = { ...(current.templateReplacements || {}) };
    for (const [k, v] of Object.entries(raw.templateReplacements as Record<string, unknown>)) {
      if (typeof k === 'string' && v !== null && v !== undefined) {
        const strVal = String(v).trim();
        if (strVal.length > 0) cleanMap[k] = strVal;
      }
    }
    base.templateReplacements = cleanMap;
  } else if (current.templateReplacements) {
    base.templateReplacements = current.templateReplacements;
  }

  if (typeof raw.templateProfileId === 'string' && raw.templateProfileId) {
    base.templateProfileId = raw.templateProfileId;
  } else if (current.templateProfileId) {
    base.templateProfileId = current.templateProfileId;
  }

  const unit =
    raw.inputMonetaryUnit === 'BDT' || raw.inputMonetaryUnit === 'Lakh' || raw.inputMonetaryUnit === 'Million'
      ? raw.inputMonetaryUnit
      : 'BDT';

  const normalized = normalizeSynthesizedMemoToMillion(base, unit, batchUnits);
  const synced = syncCrossSectionConsistency(normalized, locked);
  const completed = ensureCompleteOutputFields(synced, locked);
  return recalculateMemoTotals(completed);
}
