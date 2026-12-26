import {
  CIB_STATUS_ROWS,
  DiscrepancyItem,
  ReschedulingMemoData,
} from '../types/memo';

const MISSING_MARKER_RE = /^(not\s+available|requires?\s+confirmation|subject\s+to\s+(branch\s+)?confirmation|not\s+provided|n\/?a)$/i;

export function isMissingMarker(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const s = String(raw).trim();
  return MISSING_MARKER_RE.test(s) || /requires?\s+confirmation|not\s+available/i.test(s);
}

export function parseNumeric(raw: string | number | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const s = String(raw).trim();
  if (
    !s ||
    s === '-' ||
    s === '—' ||
    s.toLowerCase() === 'nil' ||
    MISSING_MARKER_RE.test(s) ||
    isMissingMarker(s)
  ) {
    return null;
  }
  const isParenNeg = /^\(.*\)$/.test(s);
  const cleaned = s.replace(/[^0-9.\-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return isParenNeg && n > 0 ? -n : n;
}

/**
 * Formats a numeric value in Million BDT to exact 4 decimal places.
 * Preserves negative values and avoids rounding errors during arithmetic.
 */
export function formatMillion(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '';
  return val.toFixed(4);
}

/**
 * Converts a raw monetary string into Million BDT (4 decimals) based on detected unit.
 * Preserves explicit "Not Available" / "Requires Confirmation" markers instead of wiping them.
 */
export function convertToMillionBDT(
  raw: string | undefined | null,
  unit: 'BDT' | 'Million' | 'Lakh' = 'BDT'
): string {
  if (!raw || !raw.trim()) return '';
  const trimmed = raw.trim();
  if (isMissingMarker(trimmed)) return trimmed;
  const n = parseNumeric(trimmed);
  if (n === null) return '';
  if (unit === 'Million') return formatMillion(n);
  if (unit === 'Lakh') return formatMillion(n / 10);
  return formatMillion(n / 1_000_000);
}

/**
 * Ensures any already-converted Million BDT string is normalized to 4 decimal places.
 */
export function normalizeMillionField(raw: string | undefined | null): string {
  if (!raw || !raw.trim()) return '';
  const n = parseNumeric(raw);
  if (n === null) return raw.trim();
  return formatMillion(n);
}

function sumStrings(values: Array<string | undefined | null>): { total: number; hasAny: boolean } {
  let total = 0;
  let hasAny = false;
  for (const v of values) {
    const n = parseNumeric(v);
    if (n !== null) {
      total += n;
      hasAny = true;
    }
  }
  return { total, hasAny };
}

/**
 * Normalizes AI-extracted raw monetary values across the entire memo into Million BDT (4 decimals).
 * Supports independent per-batch units so parallel synthesis batches never collide on unit conversion.
 */
export function normalizeSynthesizedMemoToMillion(
  memo: ReschedulingMemoData,
  unit: 'BDT' | 'Million' | 'Lakh',
  batchUnits?: { unitA?: 'BDT' | 'Million' | 'Lakh'; unitB?: 'BDT' | 'Million' | 'Lakh' }
): ReschedulingMemoData {
  const unitA = batchUnits?.unitA || unit;
  const unitB = batchUnits?.unitB || unit;
  const convA = (v: string) => convertToMillionBDT(v, unitA);
  const convB = (v: string) => convertToMillionBDT(v, unitB);
  const next: ReschedulingMemoData = structuredClone(memo);
  next.inputMonetaryUnit = 'Million';

  // Main table (note: gestation rent, uncharged profit IBB, repayment RSD remain strictly blank)
  next.mainTable.limitOriginal = convA(next.mainTable.limitOriginal);
  next.mainTable.limitRsd = convA(next.mainTable.limitRsd);
  next.mainTable.principalOS = convA(next.mainTable.principalOS);
  next.mainTable.principalRsd = convA(next.mainTable.principalRsd);
  next.mainTable.chargesOS = convA(next.mainTable.chargesOS);
  next.mainTable.chargesRsd = convA(next.mainTable.chargesRsd);
  next.mainTable.gestationRentOS = '';
  next.mainTable.gestationRentRsd = '';
  next.mainTable.chargedProfitOS = convA(next.mainTable.chargedProfitOS);
  next.mainTable.chargedProfitRsd = convA(next.mainTable.chargedProfitRsd);
  next.mainTable.compensationOS = convA(next.mainTable.compensationOS);
  next.mainTable.compensationRsd = convA(next.mainTable.compensationRsd);
  next.mainTable.unchargedCompensationOS = convA(next.mainTable.unchargedCompensationOS);
  next.mainTable.unchargedCompensationRsd = convA(next.mainTable.unchargedCompensationRsd);
  next.mainTable.unchargedProfitIBBOS = '';
  next.mainTable.unchargedProfitIBBRsd = '';
  next.mainTable.repaymentTillDateOS = convA(next.mainTable.repaymentTillDateOS);
  next.mainTable.repaymentTillDateRsd = '';
  next.mainTable.grandTotalOS = convA(next.mainTable.grandTotalOS);
  next.mainTable.grandTotalRsd = convA(next.mainTable.grandTotalRsd);
  next.mainTable.securityMV = convA(next.mainTable.securityMV);
  next.mainTable.securityFSV = convA(next.mainTable.securityFSV);

  // Down payment
  next.downPayment.requiredAmount = convA(next.downPayment.requiredAmount);
  next.downPayment.paidAmount = convA(next.downPayment.paidAmount);
  next.downPayment.basisAmountForPercent = convA(next.downPayment.basisAmountForPercent);

  // Liability position (Batch A)
  next.liabilityPositions = next.liabilityPositions.map((row) => ({
    ...row,
    limit: convA(row.limit),
    outstanding: convA(row.outstanding),
    overdue: convA(row.overdue),
    recovery: convA(row.recovery),
  }));

  // CIB (Batch A)
  for (const k of CIB_STATUS_ROWS) {
    const r = next.cib.rows[k];
    if (r) {
      r.sibBorrower = convA(r.sibBorrower);
      r.sibGuarantor = convA(r.sibGuarantor);
      r.otherBorrower = convA(r.otherBorrower);
      r.otherGuarantor = convA(r.otherGuarantor);
    }
  }

  // Legal Actions (Batch A)
  next.legalActions = next.legalActions.map((r) => ({ ...r, amount: convA(r.amount) }));

  // Primary Security (Batch A)
  next.primarySecurity.stockValue = convA(next.primarySecurity.stockValue);
  next.primarySecurity.machineryValue = convA(next.primarySecurity.machineryValue);
  next.primarySecurity.assignmentBillsValue = convA(next.primarySecurity.assignmentBillsValue);
  next.primarySecurity.marginValue = convA(next.primarySecurity.marginValue);

  // Valuation rows (Batch A)
  next.valuationRows = next.valuationRows.map((v) => ({
    ...v,
    origBranchMV: convA(v.origBranchMV),
    origBranchFSV: convA(v.origBranchFSV),
    origSurveyorMV: convA(v.origSurveyorMV),
    origSurveyorFSV: convA(v.origSurveyorFSV),
    presBranchMV: convA(v.presBranchMV),
    presBranchFSV: convA(v.presBranchFSV),
    presSurveyorMV: convA(v.presSurveyorMV),
    presSurveyorFSV: convA(v.presSurveyorFSV),
    presAvcMV: convA(v.presAvcMV),
    presAvcFSV: convA(v.presAvcFSV),
  }));

  // Financials (Batch B)
  next.financials.summary = next.financials.summary.map((s) => ({
    ...s,
    grossSales: convB(s.grossSales),
    grossProfit: convB(s.grossProfit),
    netProfit: convB(s.netProfit),
    totalAsset: convB(s.totalAsset),
    totalLiabilities: convB(s.totalLiabilities),
    netWorth: convB(s.netWorth),
  }));

  const bs = next.financials.balanceSheet;
  (Object.keys(bs) as Array<keyof typeof bs>).forEach((key) => {
    bs[key] = convB(bs[key]);
  });

  const is = next.financials.incomeStatement;
  (Object.keys(is) as Array<keyof typeof is>).forEach((key) => {
    is[key] = is[key].map((v) => convB(v));
  });

  const cf = next.financials.cashFlow;
  (Object.keys(cf) as Array<keyof typeof cf>).forEach((key) => {
    cf[key] = cf[key].map((v) => convB(v));
  });

  // Projected Financials (Batch B)
  next.projectedFinancials.summary = next.projectedFinancials.summary.map((s) => ({
    ...s,
    grossSales: convB(s.grossSales),
    grossProfit: convB(s.grossProfit),
    netProfit: convB(s.netProfit),
    totalAsset: convB(s.totalAsset),
    totalLiabilities: convB(s.totalLiabilities),
    netWorth: convB(s.netWorth),
  }));

  const pcf = next.projectedFinancials.cashFlow;
  (Object.keys(pcf) as Array<keyof typeof pcf>).forEach((key) => {
    pcf[key] = pcf[key].map((v) => convB(v));
  });

  next.projectedFinancials.existingMonthlyEmi = convB(next.projectedFinancials.existingMonthlyEmi);
  next.projectedFinancials.proposedMonthlyEmi = convB(next.projectedFinancials.proposedMonthlyEmi);

  // Sanctions (Batch A)
  next.sanctions = next.sanctions.map((s) => ({ ...s, limit: convA(s.limit) }));

  // DOS (Batch B)
  next.dosInfo.totalOutstanding = convB(next.dosInfo.totalOutstanding);
  next.dosInfo.overdueAmount = convB(next.dosInfo.overdueAmount);
  next.dosInfo.requiredDownPayment = convB(next.dosInfo.requiredDownPayment);
  next.dosInfo.recoveredDownPaymentCash = convB(next.dosInfo.recoveredDownPaymentCash);

  return recalculateMemoTotals(next);
}

/**
 * Deterministically calculates all totals, subtotals, ratios, percentages,
 * security coverage, and annual EMI figures without relying on generative AI math.
 */
export function recalculateMemoTotals(memo: ReschedulingMemoData): ReschedulingMemoData {
  const next: ReschedulingMemoData = structuredClone(memo);

  // Enforce mandatory blank fields on Main Liability Table
  next.mainTable.gestationRentOS = '';
  next.mainTable.gestationRentRsd = '';
  next.mainTable.unchargedProfitIBBOS = '';
  next.mainTable.unchargedProfitIBBRsd = '';
  next.mainTable.repaymentTillDateRsd = '';

  // Primary Security Total
  const primSum = sumStrings([
    next.primarySecurity.stockValue,
    next.primarySecurity.machineryValue,
    next.primarySecurity.assignmentBillsValue,
    next.primarySecurity.marginValue,
  ]);
  next.primarySecurity.totalPrimarySecurity = primSum.hasAny ? formatMillion(primSum.total) : '';

  // Collateral Valuation Grand Total + Lowest Security Value Coverage %
  const colKeys: Array<keyof (typeof next.valuationRows)[number]> = [
    'origBranchMV',
    'origBranchFSV',
    'origSurveyorMV',
    'origSurveyorFSV',
    'presBranchMV',
    'presBranchFSV',
    'presSurveyorMV',
    'presSurveyorFSV',
    'presAvcMV',
    'presAvcFSV',
  ];

  const colTotals: Record<string, number> = {};
  const presValues: Array<{ label: string; value: number }> = [];

  for (const ck of colKeys) {
    if (ck === 'schedule') continue;
    const s = sumStrings(next.valuationRows.map((r) => r[ck]));
    if (s.hasAny) {
      colTotals[ck] = s.total;
      if (ck.startsWith('pres') && s.total > 0) {
        const prettyMap: Record<string, string> = {
          presBranchMV: 'Present Branch MV',
          presBranchFSV: 'Present Branch FSV',
          presSurveyorMV: 'Present Surveyor MV',
          presSurveyorFSV: 'Present Surveyor FSV',
          presAvcMV: 'Present AV Cell MV',
          presAvcFSV: 'Present AV Cell FSV',
        };
        presValues.push({ label: prettyMap[ck] || ck, value: s.total });
      }
    }
  }

  // Fallback to mainTable.securityFSV/MV if valuation rows are empty
  if (presValues.length === 0) {
    const fsv = parseNumeric(next.mainTable.securityFSV);
    const mv = parseNumeric(next.mainTable.securityMV);
    if (fsv !== null && fsv > 0) presValues.push({ label: 'Main Table Security FSV', value: fsv });
    if (mv !== null && mv > 0) presValues.push({ label: 'Main Table Security MV', value: mv });
  }

  const outstandingNum = parseNumeric(next.mainTable.grandTotalOS);
  if (presValues.length > 0) {
    const lowest = presValues.reduce((min, cur) => (cur.value < min.value ? cur : min));
    next.valuationMeta.lowestSecurityValue = formatMillion(lowest.value);
    if (outstandingNum !== null && outstandingNum > 0) {
      const coverage = (lowest.value / outstandingNum) * 100;
      next.valuationMeta.coveragePct = coverage.toFixed(2);
      next.valuationMeta.coverageBasisNote = `${lowest.label} (${formatMillion(lowest.value)} Million) ÷ Outstanding (${formatMillion(outstandingNum)} Million) × 100`;
    }
  } else {
    next.valuationMeta.lowestSecurityValue = '';
    next.valuationMeta.coveragePct = '';
  }

  // Down Payment Percentage
  const dpPaid = parseNumeric(next.downPayment.paidAmount);
  const dpReq = parseNumeric(next.downPayment.requiredAmount);
  const dpBasis =
    parseNumeric(next.downPayment.basisAmountForPercent) ?? outstandingNum;
  if (dpBasis !== null && dpBasis > 0) {
    const targetDp = dpPaid ?? dpReq;
    if (targetDp !== null && targetDp >= 0) {
      next.downPayment.percentage = ((targetDp / dpBasis) * 100).toFixed(2);
    }
  }

  // Balance Sheet Subtotals (only calculate when constituent inputs exist)
  const bs = next.financials.balanceSheet;
  const equitySum = sumStrings([
    bs.paidUpCapital,
    bs.revaluationReserve,
    bs.revaluationSurplusShare,
    bs.retainedEarnings,
    bs.netProfitDuringYear,
    bs.unrealizedGain,
  ]);
  if (equitySum.hasAny) bs.totalEquity = formatMillion(equitySum.total);

  const curLiabSum = sumStrings([
    bs.sundryCreditors,
    bs.shortTermLoan,
    bs.longTermLoanCurrent,
    bs.leaseholdCurrent,
    bs.accruedLiabilities,
    bs.provisionIncomeTax,
    bs.wppf,
  ]);
  if (curLiabSum.hasAny) bs.currentLiabilitySubTotal = formatMillion(curLiabSum.total);

  const termLiabNum = parseNumeric(bs.termLiability);
  if (curLiabSum.hasAny || termLiabNum !== null) {
    const totalLiab = (curLiabSum.hasAny ? curLiabSum.total : 0) + (termLiabNum ?? 0);
    bs.totalLiability = formatMillion(totalLiab);
    if (equitySum.hasAny) {
      bs.grandTotalLiabCapital = formatMillion(equitySum.total + totalLiab);
    }
  }

  const curAssetsSum = sumStrings([
    bs.cashBankBalance,
    bs.accountReceivables,
    bs.closingStock,
    bs.securityDepositAdvances,
    bs.marketableSecurities,
    bs.otherReceivables,
    bs.advancedIncomeTax,
  ]);
  if (curAssetsSum.hasAny) bs.currentAssetsSubTotal = formatMillion(curAssetsSum.total);

  const fixAssetsSum = sumStrings([
    bs.ppe,
    bs.intangibleAssets,
    bs.investmentShares,
    bs.investmentSubAssoc,
    bs.investmentAssoc,
    bs.investmentOther,
    bs.tradeReceivables,
  ]);
  if (fixAssetsSum.hasAny) bs.fixedAssetsSubTotal = formatMillion(fixAssetsSum.total);

  if (curAssetsSum.hasAny || fixAssetsSum.hasAny) {
    const grandAssets =
      (curAssetsSum.hasAny ? curAssetsSum.total : 0) +
      (fixAssetsSum.hasAny ? fixAssetsSum.total : 0);
    bs.grandTotalAssets = formatMillion(grandAssets);
    const totalLiabNum = parseNumeric(bs.totalLiability);
    if (totalLiabNum !== null) {
      bs.netWorth = formatMillion(grandAssets - totalLiabNum);
    }
  }

  // Annual EMI calculation
  const exEmi = parseNumeric(next.projectedFinancials.existingMonthlyEmi);
  const prEmi = parseNumeric(next.projectedFinancials.proposedMonthlyEmi);
  if (exEmi !== null || prEmi !== null) {
    const monthly = (exEmi ?? 0) + (prEmi ?? 0);
    next.projectedFinancials.totalMonthlyEmi = formatMillion(monthly);
    next.projectedFinancials.totalAnnualInstallment = formatMillion(monthly * 12);
  }

  return next;
}

export function getCibTotals(memo: ReschedulingMemoData) {
  const sumCol = (field: 'sibBorrower' | 'sibGuarantor' | 'otherBorrower' | 'otherGuarantor') => {
    const s = sumStrings(CIB_STATUS_ROWS.map((k) => memo.cib.rows[k]?.[field]));
    return s.hasAny ? formatMillion(s.total) : '';
  };
  return {
    sibBorrower: sumCol('sibBorrower'),
    sibGuarantor: sumCol('sibGuarantor'),
    otherBorrower: sumCol('otherBorrower'),
    otherGuarantor: sumCol('otherGuarantor'),
  };
}

export function getValuationTotals(memo: ReschedulingMemoData) {
  const col = (key: keyof (typeof memo.valuationRows)[number]) => {
    if (key === 'schedule') return '';
    const s = sumStrings(memo.valuationRows.map((r) => r[key]));
    return s.hasAny ? formatMillion(s.total) : '';
  };
  return {
    origBranchMV: col('origBranchMV'),
    origBranchFSV: col('origBranchFSV'),
    origSurveyorMV: col('origSurveyorMV'),
    origSurveyorFSV: col('origSurveyorFSV'),
    presBranchMV: col('presBranchMV'),
    presBranchFSV: col('presBranchFSV'),
    presSurveyorMV: col('presSurveyorMV'),
    presSurveyorFSV: col('presSurveyorFSV'),
    presAvcMV: col('presAvcMV'),
    presAvcFSV: col('presAvcFSV'),
  };
}

export function getLiabilityTotals(memo: ReschedulingMemoData) {
  const calc = (cat: 'Funded' | 'Non Funded' | 'All') => {
    const rows =
      cat === 'All'
        ? memo.liabilityPositions
        : memo.liabilityPositions.filter((r) => r.category === cat);
    const lim = sumStrings(rows.map((r) => r.limit));
    const os = sumStrings(rows.map((r) => r.outstanding));
    const ov = sumStrings(rows.map((r) => r.overdue));
    const rec = sumStrings(rows.map((r) => r.recovery));
    return {
      limit: lim.hasAny ? formatMillion(lim.total) : '',
      outstanding: os.hasAny ? formatMillion(os.total) : '',
      overdue: ov.hasAny ? formatMillion(ov.total) : '',
      recovery: rec.hasAny ? formatMillion(rec.total) : '',
    };
  };
  return {
    funded: calc('Funded'),
    nonFunded: calc('Non Funded'),
    total: calc('All'),
  };
}

/**
 * Performs deterministic cross-verification checks and returns any new discrepancies found.
 */
export function runDeterministicCrossChecks(memo: ReschedulingMemoData): DiscrepancyItem[] {
  const auto: DiscrepancyItem[] = [];

  // 1. Sum of main table components vs Grand Total (NET Out)
  const princ = parseNumeric(memo.mainTable.principalOS) ?? 0;
  const chg = parseNumeric(memo.mainTable.chargesOS) ?? 0;
  const prof = parseNumeric(memo.mainTable.chargedProfitOS) ?? 0;
  const comp = parseNumeric(memo.mainTable.compensationOS) ?? 0;
  const unapp = parseNumeric(memo.mainTable.unchargedCompensationOS) ?? 0;
  const grand = parseNumeric(memo.mainTable.grandTotalOS);
  if (grand !== null && (princ || chg || prof || comp || unapp)) {
    const componentSum = princ + chg + prof + comp + unapp;
    if (Math.abs(componentSum - grand) > 0.005) {
      auto.push({
        id: 'auto-main-table-sum',
        field: 'Main Rescheduling Table (NET Out)',
        description:
          'Sum of Principal + Charges + Charged Profit + Compensation + Uncharged Compensation differs from Grand-Total (NET Out). Verify against the Customer Outstanding Report.',
        sourceA: 'Component Sum',
        valueA: `${formatMillion(componentSum)} Million`,
        sourceB: 'Grand-Total (NET Out)',
        valueB: `${formatMillion(grand)} Million`,
        severity: 'warning',
      });
    }
  }

  // 2. Balance Sheet Assets vs Liabilities & Capital check
  const totAssets = parseNumeric(memo.financials.balanceSheet.grandTotalAssets);
  const totLiabCap = parseNumeric(memo.financials.balanceSheet.grandTotalLiabCapital);
  if (totAssets !== null && totLiabCap !== null && Math.abs(totAssets - totLiabCap) > 0.005) {
    auto.push({
      id: 'auto-balance-sheet-mismatch',
      field: 'Balance Sheet Equation',
      description: 'Total Assets do not equal Total Liabilities & Capital.',
      sourceA: 'Grand-Total Assets (a+b)',
      valueA: `${formatMillion(totAssets)} Million`,
      sourceB: 'Grand-Total Liab & Capital (a+b+c)',
      valueB: `${formatMillion(totLiabCap)} Million`,
      severity: 'critical',
    });
  }

  // 3. Valuation reduction alert (original vs present surveyor MV)
  const vt = getValuationTotals(memo);
  const origMV = parseNumeric(vt.origSurveyorMV);
  const presMV = parseNumeric(vt.presSurveyorMV);
  if (origMV !== null && presMV !== null && presMV < origMV) {
    auto.push({
      id: 'auto-valuation-drop',
      field: 'Security Valuation Reduction',
      description:
        'Present surveyor Market Value is lower than the valuation at the time of allowing investment. Explanation is required under Section 8 Note.',
      sourceA: 'Original Surveyor MV',
      valueA: `${formatMillion(origMV)} Million`,
      sourceB: 'Present Surveyor MV',
      valueB: `${formatMillion(presMV)} Million`,
      severity: 'warning',
    });
  }

  // 4. Down payment evidence warning
  if (memo.downPayment.isBalanceOnlyNotDeposited && memo.downPayment.paidAmount) {
    auto.push({
      id: 'auto-dp-balance-only',
      field: 'Down Payment Evidence',
      description:
        'The amount evidenced in the Account Statement appears to be an available account balance rather than a confirmed down payment deposit. User verification required.',
      sourceA: 'Required Down Payment',
      valueA: memo.downPayment.requiredAmount ? `${memo.downPayment.requiredAmount} Million` : 'Blank',
      sourceB: 'Account Statement Balance',
      valueB: `${memo.downPayment.paidAmount} Million`,
      severity: 'warning',
    });
  }

  // 5. Cross-section Outstanding consistency check (Main Table vs DOS vs Facility Particulars)
  const dosOS = parseNumeric(memo.dosInfo.totalOutstanding);
  if (grand !== null && dosOS !== null && Math.abs(grand - dosOS) > 0.01) {
    auto.push({
      id: 'auto-os-main-vs-dos',
      field: 'Outstanding Liability Reconciliation (Main Table vs Section 22 DOS)',
      description:
        'Total outstanding in the Main Rescheduling Table differs from Section 22 (DOS table). Reconcile across all sections before finalizing the IC Memo.',
      sourceA: 'Main Table Grand-Total',
      valueA: `${formatMillion(grand)} Million`,
      sourceB: 'Section 22 DOS Total Outstanding',
      valueB: `${formatMillion(dosOS)} Million`,
      severity: 'critical',
    });
  }

  // 6. Cross-section Down Payment consistency check (Note vs Section 22 DOS)
  const dpPaidNum = parseNumeric(memo.downPayment.paidAmount);
  const dosDpCash = parseNumeric(memo.dosInfo.recoveredDownPaymentCash);
  if (dpPaidNum !== null && dosDpCash !== null && Math.abs(dpPaidNum - dosDpCash) > 0.01) {
    auto.push({
      id: 'auto-dp-main-vs-dos',
      field: 'Down Payment Reconciliation (Page 1 vs Section 22 DOS)',
      description:
        'Down payment paid/evidenced on Page 1 differs from Section 22 DOS recovered down payment in cash.',
      sourceA: 'Page 1 Down Payment Paid',
      valueA: `${formatMillion(dpPaidNum)} Million`,
      sourceB: 'Section 22 DOS Recovered Cash',
      valueB: `${formatMillion(dosDpCash)} Million`,
      severity: 'warning',
    });
  }

  // 7. Projected cash-flow serviceability check (Annual Installment vs Projected Operating Cash Flow)
  const annEmi = parseNumeric(memo.projectedFinancials.totalAnnualInstallment);
  const opCashVals = (memo.projectedFinancials.cashFlow.operatingNet || [])
    .map(parseNumeric)
    .filter((v): v is number => v !== null);
  if (annEmi !== null && annEmi > 0 && opCashVals.length > 0) {
    const firstYrOpCf = opCashVals[0];
    if (firstYrOpCf < annEmi) {
      auto.push({
        id: 'auto-dscr-shortfall',
        field: 'Installment Serviceability (Projected Cash Flow vs Annual EMI)',
        description:
          'First-year projected net operating cash flow is lower than the proposed total annual installment obligation. Address repayment sustainability and risk mitigants in the IC Memo.',
        sourceA: 'Projected Operating Cash Flow (Yr 1)',
        valueA: `${formatMillion(firstYrOpCf)} Million`,
        sourceB: 'Total Annual Installment (EMI × 12)',
        valueB: `${formatMillion(annEmi)} Million`,
        severity: 'warning',
      });
    }
  }

  return auto;
}

/**
 * Synchronizes blank mirror fields across IC Memo sections from verified primary sources
 * without ever overwriting existing non-empty values (preserving conflicts for discrepancy review)
 * or touching user-locked sections.
 */
export function syncCrossSectionConsistency(
  memo: ReschedulingMemoData,
  locked: Set<string> = new Set(memo.lockedSections || [])
): ReschedulingMemoData {
  const next: ReschedulingMemoData = structuredClone(memo);
  const blank = (v: string | undefined | null) => !v || !v.trim() || isMissingMarker(v);

  // Header & Main Table mode / date alignment
  if (!locked.has('header') && !locked.has('mainTable')) {
    if (blank(next.header.facilityMode) && !blank(next.mainTable.mode)) {
      next.header.facilityMode = next.mainTable.mode;
    } else if (blank(next.mainTable.mode) && !blank(next.header.facilityMode)) {
      next.mainTable.mode = next.header.facilityMode;
    }
    if (blank(next.liabilityAsOnDate) && !blank(next.mainTable.asOnDate)) {
      next.liabilityAsOnDate = next.mainTable.asOnDate;
    }
  }

  // Client Particulars mirrored from Header & Main Table when empty
  if (!locked.has('clientParticulars')) {
    if (blank(next.clientParticulars.name) && !blank(next.header.accountName)) {
      next.clientParticulars.name = next.header.accountName;
    }
    if (blank(next.clientParticulars.modeOfInvestment) && !blank(next.mainTable.mode)) {
      next.clientParticulars.modeOfInvestment = next.mainTable.mode;
    }
    if (blank(next.clientParticulars.limitOfInvestment) && !blank(next.mainTable.limitOriginal)) {
      next.clientParticulars.limitOfInvestment = `${next.mainTable.limitOriginal} Million`;
    }
    if (blank(next.clientParticulars.presentLiability) && !blank(next.mainTable.grandTotalOS)) {
      next.clientParticulars.presentLiability = `${next.mainTable.grandTotalOS} Million${next.mainTable.asOnDate && !isMissingMarker(next.mainTable.asOnDate) ? ` as on ${next.mainTable.asOnDate}` : ''}`;
    }
    if (blank(next.clientParticulars.rescheduleAmount) && !blank(next.mainTable.grandTotalRsd)) {
      next.clientParticulars.rescheduleAmount = `${next.mainTable.grandTotalRsd} Million`;
    }
    if (blank(next.clientParticulars.downPayment) && !blank(next.downPayment.paidAmount)) {
      next.clientParticulars.downPayment = `${next.downPayment.paidAmount} Million${next.downPayment.percentage ? ` (${next.downPayment.percentage}%)` : ''}`;
    }
    if (blank(next.clientParticulars.typeOfRescheduling) && !blank(next.header.reschedulingOrdinal) && !next.header.reschedulingOrdinal.includes('1st/2nd/3rd')) {
      next.clientParticulars.typeOfRescheduling = next.header.reschedulingOrdinal;
    }
  }

  // DOS Section 22 mirrored from verified primary sections when blank
  if (!locked.has('dosInfo')) {
    if (blank(next.dosInfo.investmentAccountType) && !blank(next.mainTable.mode)) {
      next.dosInfo.investmentAccountType = next.mainTable.mode;
    }
    if (blank(next.dosInfo.totalOutstanding) && !blank(next.mainTable.grandTotalOS)) {
      next.dosInfo.totalOutstanding = next.mainTable.grandTotalOS;
    }
    if (blank(next.dosInfo.requiredDownPayment) && !blank(next.downPayment.requiredAmount)) {
      next.dosInfo.requiredDownPayment = next.downPayment.requiredAmount;
    }
    if (blank(next.dosInfo.recoveredDownPaymentCash) && !blank(next.downPayment.paidAmount)) {
      next.dosInfo.recoveredDownPaymentCash = next.downPayment.paidAmount;
    }
    if (blank(next.dosInfo.reschedulingTimes) && !blank(next.header.reschedulingOrdinal) && !next.header.reschedulingOrdinal.includes('1st/2nd/3rd')) {
      next.dosInfo.reschedulingTimes = next.header.reschedulingOrdinal;
    }
  }

  // Section 23 Facility Particulars mirrored when blank
  if (!locked.has('facilityParticulars')) {
    if (blank(next.facilityParticulars.facility) && !blank(next.mainTable.mode)) {
      next.facilityParticulars.facility = next.mainTable.mode;
    }
    if (blank(next.facilityParticulars.outstanding) && !blank(next.mainTable.grandTotalOS)) {
      next.facilityParticulars.outstanding = `Tk. ${next.mainTable.grandTotalOS} Million${next.mainTable.asOnDate && !isMissingMarker(next.mainTable.asOnDate) ? ` as on ${next.mainTable.asOnDate}` : ''}`;
    }
    if (blank(next.facilityParticulars.downPayment) && !blank(next.downPayment.paidAmount)) {
      next.facilityParticulars.downPayment = `Tk. ${next.downPayment.paidAmount} Million${next.downPayment.percentage ? ` (${next.downPayment.percentage}%)` : ''}${next.downPayment.accountNo && !isMissingMarker(next.downPayment.accountNo) ? ` in A/C ${next.downPayment.accountNo}` : ''}`;
    }
  }

  // Key Points BRPD circular mirrored from Header when empty
  if (!locked.has('keyPoints')) {
    if (blank(next.keyPoints.brpdNo) && !blank(next.header.brpdCircularNo)) {
      next.keyPoints.brpdNo = next.header.brpdCircularNo;
    }
    if (blank(next.keyPoints.brpdDate) && !blank(next.header.brpdCircularDate)) {
      next.keyPoints.brpdDate = next.header.brpdCircularDate;
    }
  }

  return next;
}

