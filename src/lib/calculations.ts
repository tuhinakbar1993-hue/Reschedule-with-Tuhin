import {
  CIB_STATUS_ROWS,
  DiscrepancyItem,
  ReschedulingMemoData,
} from '../types/memo';

export function parseNumeric(raw: string | number | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const s = String(raw).trim();
  if (!s || s === '-' || s === '—' || s.toLowerCase() === 'nil' || s.toLowerCase() === 'not provided') {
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
 */
export function convertToMillionBDT(
  raw: string | undefined | null,
  unit: 'BDT' | 'Million' | 'Lakh' = 'BDT'
): string {
  if (!raw || !raw.trim()) return '';
  const n = parseNumeric(raw);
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
 */
export function normalizeSynthesizedMemoToMillion(
  memo: ReschedulingMemoData,
  unit: 'BDT' | 'Million' | 'Lakh'
): ReschedulingMemoData {
  const conv = (v: string) => convertToMillionBDT(v, unit);
  const next: ReschedulingMemoData = structuredClone(memo);
  next.inputMonetaryUnit = 'Million';

  // Main table (note: gestation rent, uncharged profit IBB, repayment RSD remain strictly blank)
  next.mainTable.limitOriginal = conv(next.mainTable.limitOriginal);
  next.mainTable.limitRsd = conv(next.mainTable.limitRsd);
  next.mainTable.principalOS = conv(next.mainTable.principalOS);
  next.mainTable.principalRsd = conv(next.mainTable.principalRsd);
  next.mainTable.chargesOS = conv(next.mainTable.chargesOS);
  next.mainTable.chargesRsd = conv(next.mainTable.chargesRsd);
  next.mainTable.gestationRentOS = '';
  next.mainTable.gestationRentRsd = '';
  next.mainTable.chargedProfitOS = conv(next.mainTable.chargedProfitOS);
  next.mainTable.chargedProfitRsd = conv(next.mainTable.chargedProfitRsd);
  next.mainTable.compensationOS = conv(next.mainTable.compensationOS);
  next.mainTable.compensationRsd = conv(next.mainTable.compensationRsd);
  next.mainTable.unchargedCompensationOS = conv(next.mainTable.unchargedCompensationOS);
  next.mainTable.unchargedCompensationRsd = conv(next.mainTable.unchargedCompensationRsd);
  next.mainTable.unchargedProfitIBBOS = '';
  next.mainTable.unchargedProfitIBBRsd = '';
  next.mainTable.repaymentTillDateOS = conv(next.mainTable.repaymentTillDateOS);
  next.mainTable.repaymentTillDateRsd = '';
  next.mainTable.grandTotalOS = conv(next.mainTable.grandTotalOS);
  next.mainTable.grandTotalRsd = conv(next.mainTable.grandTotalRsd);
  next.mainTable.securityMV = conv(next.mainTable.securityMV);
  next.mainTable.securityFSV = conv(next.mainTable.securityFSV);

  // Down payment
  next.downPayment.requiredAmount = conv(next.downPayment.requiredAmount);
  next.downPayment.paidAmount = conv(next.downPayment.paidAmount);
  next.downPayment.basisAmountForPercent = conv(next.downPayment.basisAmountForPercent);

  // Liability position
  next.liabilityPositions = next.liabilityPositions.map((row) => ({
    ...row,
    limit: conv(row.limit),
    outstanding: conv(row.outstanding),
    overdue: conv(row.overdue),
    recovery: conv(row.recovery),
  }));

  // CIB
  for (const k of CIB_STATUS_ROWS) {
    const r = next.cib.rows[k];
    if (r) {
      r.sibBorrower = conv(r.sibBorrower);
      r.sibGuarantor = conv(r.sibGuarantor);
      r.otherBorrower = conv(r.otherBorrower);
      r.otherGuarantor = conv(r.otherGuarantor);
    }
  }

  // Legal Actions
  next.legalActions = next.legalActions.map((r) => ({ ...r, amount: conv(r.amount) }));

  // Primary Security
  next.primarySecurity.stockValue = conv(next.primarySecurity.stockValue);
  next.primarySecurity.machineryValue = conv(next.primarySecurity.machineryValue);
  next.primarySecurity.assignmentBillsValue = conv(next.primarySecurity.assignmentBillsValue);
  next.primarySecurity.marginValue = conv(next.primarySecurity.marginValue);

  // Valuation rows
  next.valuationRows = next.valuationRows.map((v) => ({
    ...v,
    origBranchMV: conv(v.origBranchMV),
    origBranchFSV: conv(v.origBranchFSV),
    origSurveyorMV: conv(v.origSurveyorMV),
    origSurveyorFSV: conv(v.origSurveyorFSV),
    presBranchMV: conv(v.presBranchMV),
    presBranchFSV: conv(v.presBranchFSV),
    presSurveyorMV: conv(v.presSurveyorMV),
    presSurveyorFSV: conv(v.presSurveyorFSV),
    presAvcMV: conv(v.presAvcMV),
    presAvcFSV: conv(v.presAvcFSV),
  }));

  // Financials
  next.financials.summary = next.financials.summary.map((s) => ({
    ...s,
    grossSales: conv(s.grossSales),
    grossProfit: conv(s.grossProfit),
    netProfit: conv(s.netProfit),
    totalAsset: conv(s.totalAsset),
    totalLiabilities: conv(s.totalLiabilities),
    netWorth: conv(s.netWorth),
  }));

  const bs = next.financials.balanceSheet;
  (Object.keys(bs) as Array<keyof typeof bs>).forEach((key) => {
    bs[key] = conv(bs[key]);
  });

  const is = next.financials.incomeStatement;
  (Object.keys(is) as Array<keyof typeof is>).forEach((key) => {
    is[key] = is[key].map((v) => conv(v));
  });

  const cf = next.financials.cashFlow;
  (Object.keys(cf) as Array<keyof typeof cf>).forEach((key) => {
    cf[key] = cf[key].map((v) => conv(v));
  });

  // Projected Financials
  next.projectedFinancials.summary = next.projectedFinancials.summary.map((s) => ({
    ...s,
    grossSales: conv(s.grossSales),
    grossProfit: conv(s.grossProfit),
    netProfit: conv(s.netProfit),
    totalAsset: conv(s.totalAsset),
    totalLiabilities: conv(s.totalLiabilities),
    netWorth: conv(s.netWorth),
  }));

  const pcf = next.projectedFinancials.cashFlow;
  (Object.keys(pcf) as Array<keyof typeof pcf>).forEach((key) => {
    pcf[key] = pcf[key].map((v) => conv(v));
  });

  next.projectedFinancials.existingMonthlyEmi = conv(next.projectedFinancials.existingMonthlyEmi);
  next.projectedFinancials.proposedMonthlyEmi = conv(next.projectedFinancials.proposedMonthlyEmi);

  // Sanctions
  next.sanctions = next.sanctions.map((s) => ({ ...s, limit: conv(s.limit) }));

  // DOS
  next.dosInfo.totalOutstanding = conv(next.dosInfo.totalOutstanding);
  next.dosInfo.overdueAmount = conv(next.dosInfo.overdueAmount);
  next.dosInfo.requiredDownPayment = conv(next.dosInfo.requiredDownPayment);
  next.dosInfo.recoveredDownPaymentCash = conv(next.dosInfo.recoveredDownPaymentCash);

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

  return auto;
}
