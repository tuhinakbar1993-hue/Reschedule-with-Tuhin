import React, { useState } from 'react';
import { Printer, FileDown, ZoomIn, ZoomOut, Edit3, FileType2 } from 'lucide-react';
import { CIB_STATUS_ROWS, ReschedulingMemoData } from '../types/memo';
import { getCibTotals, getLiabilityTotals, getValuationTotals } from '../lib/calculations';
import { SampleDocxProfile } from '../lib/sampleTemplate';

interface MemoPreviewProps {
  memo: ReschedulingMemoData;
  sampleTemplate?: SampleDocxProfile | null;
  onEditParticulars: () => void;
  onGoToExport: () => void;
}

const v = (val: string | undefined | null, fallback = '') =>
  val && val.trim().length > 0 ? val : fallback;

const OfficialHeader: React.FC<{ tag: string }> = ({ tag }) => (
  <div className="flex items-start justify-between gap-2 pb-2 mb-1">
    <div className="w-[74px] shrink-0">
      <img
        src="/assets/extracted/sib_logo.jpg"
        alt="Sammilito Islami Bank PLC"
        className="w-[62px] h-auto object-contain"
        referrerPolicy="no-referrer"
      />
    </div>
    <div className="flex-1 flex flex-col items-center text-center leading-[1.18]">
      <img
        src="/assets/extracted/bismillah.jpg"
        alt="Bismillahir Rahmanir Rahim"
        className="w-[175px] h-auto object-contain mb-0.5"
        referrerPolicy="no-referrer"
      />
      <div className="text-[9.5pt] underline">SAMMILITO ISLAMI BANK PLC.</div>
      <div className="text-[8.8pt] underline">(State-owned Shariah-based Bank)</div>
      <div className="text-[8.8pt] underline">UNION BANK UNIT</div>
      <div className="text-[8.8pt] underline">
        Special Asset Management Division, Head Office, Dhaka
      </div>
    </div>
    <div className="w-[126px] shrink-0 pt-2">
      <div className="border border-black px-2 py-1 text-center font-bold text-[9pt]">
        {v(tag, '......Rescheduling')}
      </div>
    </div>
  </div>
);

const OfficialFooter: React.FC<{ page: number }> = ({ page }) => (
  <div className="mt-auto pt-3 text-right text-[8.8pt]">
    Page <strong>{page}</strong> of <strong>8</strong>
  </div>
);

export const MemoPreview: React.FC<MemoPreviewProps> = ({
  memo,
  sampleTemplate,
  onEditParticulars,
  onGoToExport,
}) => {
  const [pageFilter, setPageFilter] = useState<'all' | number>('all');
  const [zoom, setZoom] = useState(0.85);

  const liabTotals = getLiabilityTotals(memo);
  const cibTotals = getCibTotals(memo);
  const valTotals = getValuationTotals(memo);
  const show = (n: number) => pageFilter === 'all' || pageFilter === n;

  const bs = memo.financials.balanceSheet;
  const is = memo.financials.incomeStatement;
  const isY = memo.financials.incomeStatementYears;
  const cf = memo.financials.cashFlow;
  const cfY = memo.financials.cashFlowYears;
  const pcf = memo.projectedFinancials.cashFlow;
  const pcfY = memo.projectedFinancials.cashFlowYears;
  const pp = memo.proposalParticulars;
  const cp = memo.clientParticulars;
  const di = memo.dosInfo;
  const fp = memo.facilityParticulars;
  const vm = memo.valuationMeta;

  return (
    <div className="space-y-4 pb-24 animate-fade-in-up">
      {/* Toolbar */}
      <div className="no-print glass-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 sticky top-2 z-20">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-purple-100/60 border border-purple-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => setPageFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                pageFilter === 'all'
                  ? 'bg-gradient-to-r from-[#2563EB] via-[#7C3AED] to-[#DC2626] text-white shadow-sm'
                  : 'text-blue-950/75 hover:text-[#1E3A8A]'
              }`}
            >
              All 8 Pages
            </button>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPageFilter(n)}
                className={`px-2 py-1 rounded-lg text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                  pageFilter === n
                    ? 'bg-gradient-to-r from-[#2563EB] via-[#7C3AED] to-[#DC2626] text-white shadow-sm'
                    : 'text-blue-950/75 hover:text-[#1E3A8A]'
                }`}
              >
                P{n}
              </button>
            ))}
          </div>

          <span
            className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-950/80 px-2"
            title={
              sampleTemplate
                ? `Active custom export format: ${sampleTemplate.fileName}`
                : 'Using exact default 8-page Sammilito Islami Bank PLC template'
            }
          >
            <FileType2 className="w-3.5 h-3.5 text-purple-700 shrink-0" />
            <span className="truncate max-w-[190px]">
              {sampleTemplate ? `Sample: ${sampleTemplate.fileName}` : 'Default 8-Page Template'}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:flex items-center gap-1 border border-purple-200/80 bg-white/80 rounded-xl px-2 py-1 text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}
              className="p-0.5 text-purple-700 hover:text-[#1E3A8A] cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono tabular-nums w-10 text-center text-[#1E3A8A] font-semibold">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.15, Number((z + 0.1).toFixed(2))))}
              className="p-0.5 text-purple-700 hover:text-[#1E3A8A] cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={onEditParticulars}
            className="crystal-btn crystal-btn-ghost px-3 py-1.5 text-xs"
          >
            <Edit3 className="w-3.5 h-3.5 text-blue-700" />
            <span>Edit Fields</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="crystal-btn crystal-btn-ghost px-3 py-1.5 text-xs"
          >
            <Printer className="w-3.5 h-3.5 text-purple-700" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={onGoToExport}
            className="crystal-btn crystal-btn-primary px-3.5 py-1.5 text-xs"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export .docx</span>
          </button>
        </div>
      </div>

      {/* Rendered 8 A4 Pages */}
      <div className="overflow-x-auto pb-8">
        <div
          className="flex flex-col items-center gap-6 origin-top mx-auto"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
        >
          {/* PAGE 1 */}
          {show(1) && (
            <div className="memo-page-sheet">
              <OfficialHeader tag={memo.header.memoTag} />
              <div className="font-bold underline text-[9.5pt] mb-1">
                Agenda No.: {v(memo.header.agendaNo)}
              </div>
              <div className="flex justify-between font-bold text-[9.5pt] mb-1.5">
                <span>BOD Memo No.: {v(memo.header.bodMemoNo, '2026/')}</span>
                <span className="pr-16">Date: {v(memo.header.date)}</span>
              </div>

              <table className="memo-table memo-table-solid mb-0.5">
                <tbody>
                  <tr>
                    <td className="w-[60%] font-bold text-[8.5pt]">
                      A/C: <span className="font-normal">{v(memo.header.accountName, '..................................................')}</span>
                    </td>
                    <td className="w-[40%] font-bold text-[8.5pt]">
                      Branch: <span className="font-normal">{v(memo.header.branchName, '............................')}</span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="border border-dotted border-black p-1.5 font-bold text-[8.2pt] leading-[1.28] mb-0.5">
                SUBJECT: Proposal for {v(memo.header.reschedulingOrdinal)} of{' '}
                {v(memo.header.facilityMode || memo.mainTable.mode, '………….')}(Mode of the investment
                facility) Outstanding Liability of Tk. {v(memo.mainTable.grandTotalOS, '………….')}{' '}
                Million as on {v(memo.mainTable.asOnDate, '…………….')} , A/C-
                {v(memo.header.accountNo, '…………..')} under BRPD Circular No.
                {v(memo.header.brpdCircularNo || memo.keyPoints.brpdNo, '………')} dated{' '}
                {v(memo.header.brpdCircularDate || memo.keyPoints.brpdDate, '………..')} and subsequent
                amendments under following break-up with conversion to{' '}
                {v(memo.header.conversionMode, '………')} mode:
              </div>

              <div className="text-right font-bold text-[7.8pt] mb-0.5">
                [All Figures in this Memo are in Million BDT Unless Stated Otherwise]
              </div>

              <table className="memo-table">
                <thead>
                  <tr>
                    <th rowSpan={2} className="w-[14%] align-middle">Mode</th>
                    <th colSpan={2} className="w-[18%]">Limit</th>
                    <th rowSpan={2} className="w-[24%] align-middle">Particulars</th>
                    <th className="w-[13%]">O/S as on<br />{v(memo.mainTable.asOnDate, '…………')}</th>
                    <th className="w-[14%]">To be rescheduled Amount</th>
                    <th rowSpan={2} className="w-[17%] align-middle">Remarks</th>
                  </tr>
                  <tr>
                    <th className="w-[9%]">Original</th>
                    <th className="w-[9%]">RSD</th>
                    <th>01</th>
                    <th>02</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Principal', memo.mainTable.principalOS, memo.mainTable.principalRsd, false],
                    ['Charges (Legal & Others)', memo.mainTable.chargesOS, memo.mainTable.chargesRsd, false],
                    ['Gestation Rent', '', '', false],
                    ['Charged Profit', memo.mainTable.chargedProfitOS, memo.mainTable.chargedProfitRsd, false],
                    ['Compensation', memo.mainTable.compensationOS, memo.mainTable.compensationRsd, false],
                    ['Uncharged Compensation', memo.mainTable.unchargedCompensationOS, memo.mainTable.unchargedCompensationRsd, false],
                    ['Uncharged Profit (for IBB)', '', '', false],
                    ['Repayment till date', memo.mainTable.repaymentTillDateOS, '', false],
                    ['Grand-Total', memo.mainTable.grandTotalOS, memo.mainTable.grandTotalRsd, true],
                  ].map(([label, os, rsd, isBold], idx) => (
                    <tr key={String(label)}>
                      {idx === 0 && (
                        <>
                          <td rowSpan={9} className="text-center align-middle font-bold">
                            {v(memo.mainTable.mode)}
                          </td>
                          <td rowSpan={9} className="text-right align-middle tabular-nums">
                            {v(memo.mainTable.limitOriginal)}
                          </td>
                          <td rowSpan={9} className="text-right align-middle tabular-nums">
                            {v(memo.mainTable.limitRsd)}
                          </td>
                        </>
                      )}
                      <td className={isBold ? 'font-bold' : ''}>{label}</td>
                      <td className={`text-right tabular-nums ${isBold ? 'font-bold' : ''}`}>
                        {v(os as string, '-')}
                      </td>
                      <td className={`text-right tabular-nums ${isBold ? 'font-bold' : ''}`}>
                        {v(rsd as string, '-')}
                      </td>
                      {idx === 0 && (
                        <td rowSpan={9} className="font-bold text-[7.8pt] leading-[1.35]">
                          <div>Security Value:</div>
                          <div>MV: {v(memo.mainTable.securityMV)}</div>
                          <div>FSV: {v(memo.mainTable.securityFSV)}</div>
                          {memo.mainTable.remarksNote && (
                            <div className="font-normal mt-1">{memo.mainTable.remarksNote}</div>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border border-dotted border-black border-t-0 p-1.5 text-[8pt] font-bold">
                Note: Down payment required Tk. {v(memo.downPayment.requiredAmount, '__________')},
                paid Tk. {v(memo.downPayment.paidAmount, '__________')}
                {memo.downPayment.percentage ? ` (${memo.downPayment.percentage}%)` : ''} as on{' '}
                {v(memo.downPayment.asOnDate, '…………….')} )
              </div>

              <div className="border border-dotted border-black border-t-0 p-1.5 text-[8pt] leading-[1.28] space-y-1">
                <div>
                  <div className="font-bold underline">Key Points:</div>
                  <div>
                    {v(
                      memo.keyPoints.narrative,
                      `This memo is placed for Rescheduling under BRPD No. ${v(memo.keyPoints.brpdNo, '……')} dated ${v(memo.keyPoints.brpdDate, '……….')} and subsequent amendment Letter No. ${v(memo.keyPoints.amendmentLetterNo, '……')} dated: ${v(memo.keyPoints.amendmentDate)}`
                    )}
                  </div>
                </div>
                <div>
                  <div className="font-bold underline">Justification of The Proposed Facility:</div>
                  <div className="pl-3">
                    <div>a. {v(memo.justification.pointA, 'Please provide specific justification.')}</div>
                    <div>b. {v(memo.justification.pointB, 'Investment was not created against any fraud and forgery.')}</div>
                    <div>c. {v(memo.justification.pointC, 'The client is not a willful defaulter.')}</div>
                  </div>
                </div>
              </div>

              <div className="border border-dotted border-black border-t-0 p-1.5 text-[8pt] font-bold">
                <span className="underline">
                  Previous Board Decision(s) Regarding Rescheduling/Waiver/Written-Off:
                </span>{' '}
                {v(memo.justification.previousBoardDecision, 'Not Provided (Requires confirmation)')}
              </div>

              <div className="mt-2 space-y-1.5 text-[8pt]">
                <div>
                  <div className="font-bold underline">1. A brief history of the A/C/Cause of classification:</div>
                  <p className="whitespace-pre-wrap leading-[1.25] mt-0.5 min-h-[26px]">
                    {memo.narratives.accountHistory}
                  </p>
                </div>
                <div>
                  <div className="font-bold underline">2. NATURE OF BUSINESS:</div>
                  <p className="whitespace-pre-wrap leading-[1.25] mt-0.5 min-h-[18px]">
                    {memo.narratives.natureOfBusiness}
                  </p>
                </div>
                <div>
                  <div className="font-bold underline mb-1">3. Particulars/Key Points of the Proposal:</div>
                  <table className="memo-table text-[7.6pt]">
                    <thead>
                      <tr>
                        <th rowSpan={2} className="w-[10%] align-middle">Mode</th>
                        <th colSpan={2} rowSpan={2} className="w-[46%] align-middle text-left">
                          Actual Parameter for R/S of Demand/ Continuous/ Term Investment.
                        </th>
                        <th colSpan={4} className="text-left">Proposed By</th>
                      </tr>
                      <tr>
                        <th className="w-[11%]">Branch</th>
                        <th className="w-[11%]">SAMD</th>
                        <th className="w-[11%]">HOIC</th>
                        <th className="w-[11%]">MEC</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td rowSpan={3} className="font-bold">HPSM<br />(Com)</td>
                        <td className="font-bold w-[13%]">Tenure</td>
                        <td>{v(pp.hpsmTenureActual, '….. Years')}</td>
                        <td>{v(pp.hpsmBranchTenure, '…… Years')}</td>
                        <td>{v(pp.hpsmSamdTenure, '…… Years')}</td>
                        <td>{v(pp.hpsmHoicTenure, '…… Years')}</td>
                        <td>{v(pp.hpsmMecTenure, '…… Years')}</td>
                      </tr>
                      <tr>
                        <td className="font-bold">Down payment</td>
                        <td>{v(pp.hpsmDownPaymentText, 'Tk.…..Million (….% of Outstanding/Overdue Tk. ……… Million)')}</td>
                        <td /><td /><td /><td />
                      </tr>
                      <tr>
                        <td className="font-bold">Gestation</td>
                        <td>{v(pp.hpsmGestationActual, '…….. Months')}</td>
                        <td>{v(pp.hpsmBranchGestation, '…..Months')}</td>
                        <td>{v(pp.hpsmSamdGestation, '…Months')}</td>
                        <td>{v(pp.hpsmHoicGestation, '…Months')}</td>
                        <td>{v(pp.hpsmMecGestation, '…..Months')}</td>
                      </tr>
                      <tr>
                        <td rowSpan={3} className="font-bold">Baim<br />(Com)</td>
                        <td className="font-bold">Tenure</td>
                        <td>{v(pp.baimTenureActual, '….. Years')}</td>
                        <td>{v(pp.baimBranchTenure, '…… Years')}</td>
                        <td>{v(pp.baimSamdTenure, '…… Years')}</td>
                        <td>{v(pp.baimHoicTenure, '…… Years')}</td>
                        <td>{v(pp.baimMecTenure, '…… Years')}</td>
                      </tr>
                      <tr>
                        <td className="font-bold">Down payment</td>
                        <td>{v(pp.baimDownPaymentText, 'Tk.…..Million (….% of Outstanding/Overdue Tk. ……… Million)')}</td>
                        <td /><td /><td /><td />
                      </tr>
                      <tr>
                        <td className="font-bold">Gestation</td>
                        <td>{v(pp.baimGestationActual, '……..Months')}</td>
                        <td>{v(pp.baimBranchGestation, '…..Months')}</td>
                        <td>{v(pp.baimSamdGestation, '…Months')}</td>
                        <td>{v(pp.baimHoicGestation, '…Months')}</td>
                        <td>{v(pp.baimMecGestation, '…..Months')}</td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="font-bold text-[7.8pt] mt-1">
                    Note: {v(pp.profitServiceNote, 'Profit service during gestation period or not.')}
                  </div>
                </div>
              </div>
              <OfficialFooter page={1} />
            </div>
          )}

          {/* PAGE 2 */}
          {show(2) && (
            <div className="memo-page-sheet">
              <OfficialHeader tag={memo.header.memoTag} />
              <div className="space-y-3 text-[8pt]">
                <div>
                  <div className="font-bold underline mb-1">
                    4. Liability Position of the Clients and Its Sister Concerns with Our Bank as on {v(memo.liabilityAsOnDate, '……………')}:
                  </div>
                  <table className="memo-table">
                    <thead>
                      <tr>
                        <th className="w-[20%] text-left">Name of the Concern</th>
                        <th className="w-[14%] text-left">Mode of Investment</th>
                        <th className="w-[11%] text-right">Limit</th>
                        <th className="w-[12%] text-right">Outstanding</th>
                        <th className="w-[12%]">Validity</th>
                        <th className="w-[11%] text-right">Overdue</th>
                        <th className="w-[20%] text-left">Recovery in existing deals till date [Mode wise]</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(memo.liabilityPositions.length > 0 ? memo.liabilityPositions : [{ concernName: '', mode: '', limit: '', outstanding: '', validity: '', overdue: '', recovery: '', category: 'Funded' as const }]).map((r, i) => (
                        <tr key={i}>
                          <td>{r.concernName}</td><td>{r.mode}</td>
                          <td className="text-right tabular-nums">{r.limit}</td>
                          <td className="text-right tabular-nums">{r.outstanding}</td>
                          <td className="text-center">{r.validity}</td>
                          <td className="text-right tabular-nums">{r.overdue}</td>
                          <td className="text-right tabular-nums">{r.recovery}</td>
                        </tr>
                      ))}
                      <tr className="font-bold"><td /><td>Funded</td><td className="text-right tabular-nums">{liabTotals.funded.limit}</td><td className="text-right tabular-nums">{liabTotals.funded.outstanding}</td><td /><td className="text-right tabular-nums">{liabTotals.funded.overdue}</td><td className="text-right tabular-nums">{liabTotals.funded.recovery}</td></tr>
                      <tr className="font-bold"><td /><td>Non Funded</td><td className="text-right tabular-nums">{liabTotals.nonFunded.limit}</td><td className="text-right tabular-nums">{liabTotals.nonFunded.outstanding}</td><td /><td className="text-right tabular-nums">{liabTotals.nonFunded.overdue}</td><td className="text-right tabular-nums">{liabTotals.nonFunded.recovery}</td></tr>
                      <tr className="font-bold"><td /><td>Total</td><td className="text-right tabular-nums">{liabTotals.total.limit}</td><td className="text-right tabular-nums">{liabTotals.total.outstanding}</td><td /><td className="text-right tabular-nums">{liabTotals.total.overdue}</td><td className="text-right tabular-nums">{liabTotals.total.recovery}</td></tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-1">
                    5. CIB STATUS: Report dated {v(memo.cib.reportDate, '………………..')} shows:
                  </div>
                  <table className="memo-table">
                    <thead>
                      <tr>
                        <th rowSpan={2} className="w-[22%] text-left align-middle">STATUS</th>
                        <th colSpan={2} className="w-[26%]">With SIB</th>
                        <th colSpan={2} className="w-[28%]">With Other Bank (Without SIB)</th>
                        <th rowSpan={2} className="w-[24%] align-middle">Remarks<br />(Pls. give concern wise)</th>
                      </tr>
                      <tr>
                        <th>Borrower</th><th>Guarantor</th><th>Borrower</th><th>Guarantor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CIB_STATUS_ROWS.map((st, idx) => {
                        const r = memo.cib.rows[st];
                        return (
                          <tr key={st}>
                            <td>{st}</td>
                            <td className="text-right tabular-nums">{r?.sibBorrower}</td>
                            <td className="text-right tabular-nums">{r?.sibGuarantor}</td>
                            <td className="text-right tabular-nums">{r?.otherBorrower}</td>
                            <td className="text-right tabular-nums">{r?.otherGuarantor}</td>
                            {idx === 0 && <td rowSpan={CIB_STATUS_ROWS.length + 1}>{memo.cib.remarks}</td>}
                          </tr>
                        );
                      })}
                      <tr className="font-bold">
                        <td>TOTAL</td>
                        <td className="text-right tabular-nums">{cibTotals.sibBorrower}</td>
                        <td className="text-right tabular-nums">{cibTotals.sibGuarantor}</td>
                        <td className="text-right tabular-nums">{cibTotals.otherBorrower}</td>
                        <td className="text-right tabular-nums">{cibTotals.otherGuarantor}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-1">6. LEGAL ACTION STATUS:</div>
                  <table className="memo-table">
                    <thead>
                      <tr>
                        <th className="w-[5%]">Sl</th><th>Type of Case</th><th>Case No.</th><th>Filing date</th><th className="text-right">Amount</th><th>Previous date</th><th>Next date</th><th>Present status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(memo.legalActions.length > 0 ? memo.legalActions : [{ caseType: '', caseNo: '', filingDate: '', amount: '', previousDate: '', nextDate: '', presentStatus: '' }]).map((l, i) => (
                        <tr key={i}>
                          <td className="text-center">{l.caseType || l.caseNo ? i + 1 : ''}</td>
                          <td>{l.caseType}</td><td>{l.caseNo}</td><td className="text-center">{l.filingDate}</td><td className="text-right tabular-nums">{l.amount}</td><td className="text-center">{l.previousDate}</td><td className="text-center">{l.nextDate}</td><td>{l.presentStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-1">7. Audit, Compliance and Regulatory Authority Related Status:</div>
                  <table className="memo-table">
                    <thead>
                      <tr>
                        <th className="w-[5%]">SL</th><th className="w-[22%]">Name of the Authority</th><th className="w-[14%]">Last Inspection / Report Date</th><th className="w-[13%]">Objection Status (Yes/No)</th><th className="w-[23%]">Objections (If yes)</th><th className="w-[23%]">Branch Reply/ Current Position</th>
                      </tr>
                    </thead>
                    <tbody>
                      {memo.auditStatus.map((a, idx) => (
                        <tr key={a.authority}>
                          <td>{String.fromCharCode(97 + idx)}.</td><td>{a.authority}</td><td>{a.lastDate}</td><td>{a.objectionStatus}</td><td>{a.objections}</td><td>{a.branchReply}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline">8. SECURITY:</div>
                  <div className="font-bold underline mb-1">Primary: [Write Nil in the value column if no value]</div>
                  <table className="memo-table">
                    <thead>
                      <tr><th className="text-left w-[78%]">Particulars</th><th className="w-[22%]">Value</th></tr>
                    </thead>
                    <tbody>
                      <tr><td>a) Hypothecation of Stock as on {v(memo.primarySecurity.stockDate, '………………')} (Stock to be duly verified by the Branch)</td><td className="text-right tabular-nums">{memo.primarySecurity.stockValue}</td></tr>
                      <tr><td>b) Hypothecation of Machinery</td><td className="text-right tabular-nums">{memo.primarySecurity.machineryValue}</td></tr>
                      <tr><td>c) Assignment of Bills against Work Order</td><td className="text-right tabular-nums">{memo.primarySecurity.assignmentBillsValue}</td></tr>
                      <tr><td>d) Margin held against existing LC &amp; BG liability as on {v(memo.primarySecurity.marginDate, '………')}</td><td className="text-right tabular-nums">{memo.primarySecurity.marginValue}</td></tr>
                      <tr className="font-bold"><td className="text-center">Total value of primary security</td><td className="text-right tabular-nums">{memo.primarySecurity.totalPrimarySecurity}</td></tr>
                    </tbody>
                  </table>
                  <div className="mt-2">
                    <div className="font-bold underline">Collateral:</div>
                    <div><strong>Schedule-01:</strong> {v(memo.collateralSchedules[0]?.description, 'Full Schedule with owner name as per Mortgage Deed.')}</div>
                  </div>
                </div>
              </div>
              <OfficialFooter page={2} />
            </div>
          )}

          {/* PAGE 3 */}
          {show(3) && (
            <div className="memo-page-sheet">
              <OfficialHeader tag={memo.header.memoTag} />
              <div className="space-y-2 text-[7.8pt]">
                {[1, 2, 3].map((i) => (
                  <div key={i}>
                    <strong>{memo.collateralSchedules[i]?.label || `Schedule-0${i + 1}`}:</strong>{' '}
                    {v(memo.collateralSchedules[i]?.description, 'Full Schedule with owner name as per Mortgage Deed.')}
                  </div>
                ))}

                <table className="memo-table text-[6.8pt]">
                  <thead>
                    <tr>
                      <th rowSpan={4} className="align-middle w-[12%]">Schedule</th>
                      <th colSpan={10}>Value of the mortgaged properties as assessed</th>
                    </tr>
                    <tr>
                      <th colSpan={4}>At the time of allowing investment</th>
                      <th colSpan={6}>At present</th>
                    </tr>
                    <tr>
                      <th colSpan={2}>By Branch on {v(vm.origBranchDate, '……..')}</th>
                      <th colSpan={2}>Surveyor on {v(vm.origSurveyorDate, '………')}</th>
                      <th colSpan={2}>By Branch on {v(vm.presBranchDate, '………')}</th>
                      <th colSpan={2}>Surveyor on {v(vm.presSurveyorDate, '………')}</th>
                      <th colSpan={2}>By AV Cell on {v(vm.presAvcDate, '………')}</th>
                    </tr>
                    <tr>
                      <th>MV</th><th>FSV</th><th>MV</th><th>FSV</th><th>MV</th><th>FSV</th><th>MV</th><th>FSV</th><th>MV</th><th>FSV</th>
                    </tr>
                  </thead>
                  <tbody>
                    {memo.valuationRows.map((vr) => (
                      <tr key={vr.schedule}>
                        <td>{vr.schedule}</td>
                        <td className="text-right tabular-nums">{vr.origBranchMV}</td><td className="text-right tabular-nums">{vr.origBranchFSV}</td>
                        <td className="text-right tabular-nums">{vr.origSurveyorMV}</td><td className="text-right tabular-nums">{vr.origSurveyorFSV}</td>
                        <td className="text-right tabular-nums">{vr.presBranchMV}</td><td className="text-right tabular-nums">{vr.presBranchFSV}</td>
                        <td className="text-right tabular-nums">{vr.presSurveyorMV}</td><td className="text-right tabular-nums">{vr.presSurveyorFSV}</td>
                        <td className="text-right tabular-nums">{vr.presAvcMV}</td><td className="text-right tabular-nums">{vr.presAvcFSV}</td>
                      </tr>
                    ))}
                    <tr className="font-bold">
                      <td>Grand Total</td>
                      <td className="text-right tabular-nums">{valTotals.origBranchMV}</td><td className="text-right tabular-nums">{valTotals.origBranchFSV}</td>
                      <td className="text-right tabular-nums">{valTotals.origSurveyorMV}</td><td className="text-right tabular-nums">{valTotals.origSurveyorFSV}</td>
                      <td className="text-right tabular-nums">{valTotals.presBranchMV}</td><td className="text-right tabular-nums">{valTotals.presBranchFSV}</td>
                      <td className="text-right tabular-nums">{valTotals.presSurveyorMV}</td><td className="text-right tabular-nums">{valTotals.presSurveyorFSV}</td>
                      <td className="text-right tabular-nums">{valTotals.presAvcMV}</td><td className="text-right tabular-nums">{valTotals.presAvcFSV}</td>
                    </tr>
                    <tr className="font-bold">
                      <td colSpan={11} className="text-center">
                        Outstanding to Lowest Security value Coverage (%): {v(vm.coveragePct, '…………..')}%
                        {vm.coverageBasisNote ? ` (${vm.coverageBasisNote})` : ''}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="font-bold text-[7.6pt]">
                  Note: If the value of the security reduces from the original valuation of the sanction period, Provide explanation.
                </div>
                {memo.narratives.valuationReductionExplanation && (
                  <p className="text-[7.6pt]">{memo.narratives.valuationReductionExplanation}</p>
                )}
                <div className="text-[7.5pt]">
                  <strong>* List of Machinery:</strong> {v(vm.machineryListNote, 'Please provide list of Machineries with specific valuation.')}
                </div>
                <div className="text-[7.5pt] font-bold">
                  <div className="underline">Others:</div>
                  <div className="pl-4">
                    <div>a. Usual Charge documents to be obtained.</div>
                    <div>b. Personal Guarantee of the client/Directors and spouse (if applicable) as per BRPD Circular No. 01, dated 04.01.2026 to be obtained.</div>
                    <div>c. 01 (One) Post-dated cheque covering entire liability and {v(vm.chequesCount, '…. (…….)')} Installments cheques [01 (One) cheque equivalent to 03 (Three) EMI] with a forwarding letter and debit instruction to adjust liability from the client to be obtained.</div>
                  </div>
                </div>

                <div>
                  <div className="font-bold underline">9. SOURCE OF REPAYMENT:</div>
                  <p className="whitespace-pre-wrap min-h-[20px]">{memo.narratives.sourceOfRepayment}</p>
                </div>

                <div>
                  <div className="font-bold underline">10. FINANCIALS OF THE CLIENT:</div>
                  <div className="font-bold underline mb-0.5">• Summary (Audited/Unaudited report submitted by the client):</div>
                  <table className="memo-table text-[7.4pt]">
                    <thead>
                      <tr><th>Year</th><th className="text-right">Gross Sales</th><th className="text-right">Gross Profit</th><th className="text-right">Net Profit</th><th className="text-right">Total Asset</th><th className="text-right">Total liabilities</th><th className="text-right">Net Worth</th></tr>
                    </thead>
                    <tbody>
                      {memo.financials.summary.map((s, i) => (
                        <tr key={i}><td className="text-center">{s.year}</td><td className="text-right tabular-nums">{s.grossSales}</td><td className="text-right tabular-nums">{s.grossProfit}</td><td className="text-right tabular-nums">{s.netProfit}</td><td className="text-right tabular-nums">{s.totalAsset}</td><td className="text-right tabular-nums">{s.totalLiabilities}</td><td className="text-right tabular-nums">{s.netWorth}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold mb-0.5">
                    Balance Sheet as per audited financials as on {v(memo.financials.balanceSheetDate, '…………………')}
                  </div>
                  <table className="memo-table text-[7.1pt]">
                    <thead>
                      <tr><th className="text-left w-[34%]">Liabilities &amp; Capital</th><th className="text-right w-[16%]">Amount</th><th className="text-left w-[34%]">Assets and Properties</th><th className="text-right w-[16%]">Amount</th></tr>
                    </thead>
                    <tbody>
                      {[
                        ['a. Capital', '', 'a. Current Assets:', '', true],
                        ['Paid up capital', bs.paidUpCapital, 'Cash & Bank Balance', bs.cashBankBalance, false],
                        ['Revaluation Reserve', bs.revaluationReserve, 'Account Receivables', bs.accountReceivables, false],
                        ['Revaluation Surplus on Share', bs.revaluationSurplusShare, 'Closing Stock', bs.closingStock, false],
                        ['Retained earnings up to last year', bs.retainedEarnings, 'Security deposit/Advances', bs.securityDepositAdvances, false],
                        ['Net profit during the year', bs.netProfitDuringYear, 'Marketable Securities', bs.marketableSecurities, false],
                        ['Unrealized Gain', bs.unrealizedGain, 'Other Receivables', bs.otherReceivables, false],
                        ['', '', 'Advanced Income Tax', bs.advancedIncomeTax, false],
                        ['Total Equity:', bs.totalEquity, 'Sub-Total (a):', bs.currentAssetsSubTotal, true],
                        ['b. Current Liability', '', 'b. Fixed Assets:', '', true],
                        ['Sundry Creditors', bs.sundryCreditors, 'Property Plant and equipment', bs.ppe, false],
                        ['Short Term Loan', bs.shortTermLoan, 'Intangible Assets', bs.intangibleAssets, false],
                        ['Long Term Loan (Current Portion)', bs.longTermLoanCurrent, 'Investment in Shares', bs.investmentShares, false],
                        ['Current Portion of Leasehold Obligations', bs.leaseholdCurrent, 'Investment in Subsidiary & Associates', bs.investmentSubAssoc, false],
                        ['Accrued and other Liabilities', bs.accruedLiabilities, 'Investment in Associate Company', bs.investmentAssoc, false],
                      ].map(([l, lv, r, rv, b], i) => (
                        <tr key={i} className={b ? 'font-bold' : ''}>
                          <td>{l}</td><td className="text-right tabular-nums">{lv}</td><td>{r}</td><td className="text-right tabular-nums">{rv}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <OfficialFooter page={3} />
            </div>
          )}

          {/* PAGE 4 */}
          {show(4) && (
            <div className="memo-page-sheet">
              <OfficialHeader tag={memo.header.memoTag} />
              <div className="space-y-2.5 text-[7.6pt]">
                <table className="memo-table text-[7.2pt]">
                  <tbody>
                    <tr><td className="w-[34%]">Provision for Income Tax</td><td className="w-[16%] text-right tabular-nums">{bs.provisionIncomeTax}</td><td className="w-[34%]">Trade Receivables</td><td className="w-[16%] text-right tabular-nums">{bs.tradeReceivables}</td></tr>
                    <tr><td>Worker&rsquo;s profit participation and welfare fund</td><td className="text-right tabular-nums">{bs.wppf}</td><td /><td /></tr>
                    <tr className="font-bold"><td>Sub- Total</td><td className="text-right tabular-nums">{bs.currentLiabilitySubTotal}</td><td /><td /></tr>
                    <tr className="font-bold"><td>c. Term Liability</td><td className="text-right tabular-nums">{bs.termLiability}</td><td /><td /></tr>
                    <tr className="font-bold"><td>Total Liability (b+c):</td><td className="text-right tabular-nums">{bs.totalLiability}</td><td>Sub-Total (b):</td><td className="text-right tabular-nums">{bs.fixedAssetsSubTotal}</td></tr>
                    <tr className="font-bold"><td>Grand-Total (a+b+c):</td><td className="text-right tabular-nums">{bs.grandTotalLiabCapital}</td><td>Grand-Total (a+b):</td><td className="text-right tabular-nums">{bs.grandTotalAssets}</td></tr>
                    <tr className="font-bold"><td>Net-worth:</td><td className="text-right tabular-nums">{bs.netWorth}</td><td /><td /></tr>
                  </tbody>
                </table>

                <div>
                  <div className="font-bold underline mb-0.5">Income Statement: [Bold Audited/Un-audited and Name the Farm if audited]</div>
                  <table className="memo-table text-[7.1pt]">
                    <thead>
                      <tr><th className="text-left w-[49%]">Financials: {memo.financials.auditStatus}</th><th colSpan={2} className="text-left">Audited by: {memo.financials.auditFirm}</th><th /></tr>
                      <tr><th>Particulars</th><th className="text-right">{isY[0]}</th><th className="text-right">{isY[1]}</th><th className="text-right">{isY[2]}</th></tr>
                    </thead>
                    <tbody>
                      {[
                        ['Sales/ Revenue', is.sales, false],
                        ['Cost of Goods Sold', is.cogs, false],
                        ['Gross Profit', is.grossProfit, true],
                        ['General & Administrative Expenses', is.adminExpenses, false],
                        ['Selling Expenses', is.sellingExpenses, false],
                        ['Operating Profit', is.operatingProfit, true],
                        ['Add: Non-Operating Income & Other Comprehensive Income', is.nonOperatingIncome, false],
                        ['Financial Cost', is.financialCost, false],
                        ['Other Expenses', is.otherExpenses, false],
                        ['Net Profit before tax', is.netProfitBeforeTax, true],
                        ['Tax', is.tax, false],
                        ['Net Profit after tax', is.netProfitAfterTax, true],
                      ].map(([label, vals, bold]) => (
                        <tr key={String(label)} className={bold ? 'font-bold' : ''}>
                          <td>{label}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[0]}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[1]}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[2]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-0.5">• Cash flow analysis:</div>
                  <table className="memo-table text-[7.1pt]">
                    <thead>
                      <tr><th rowSpan={2} className="w-[49%] align-middle text-left">Particulars</th><th colSpan={3}>Amount in Million Taka</th></tr>
                      <tr><th className="text-right">{cfY[0]}</th><th className="text-right">{cfY[1]}</th><th className="text-right">{cfY[2]}</th></tr>
                    </thead>
                    <tbody>
                      {[
                        ['Net Cash from operating activities', cf.operating],
                        ['Net cash from Investing activities', cf.investing],
                        ['Net Cash from Financing Activities', cf.financing],
                        ['Net change in/(out) Cash Flow', cf.netChange],
                        ['Cash and bank balance as on previous year', cf.previousCash],
                        ['Closing cash and cash equivalent', cf.closingCash],
                      ].map(([label, vals]) => (
                        <tr key={String(label)}>
                          <td>{label}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[0]}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[1]}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[2]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold mb-0.5">
                    11. Projected Financials for year {v(memo.projectedFinancials.yearsLabel, '….')} Years: (By the client) Is it justifiable? If possible financial statement to be verified by a BB enlisted audit firm?
                  </div>
                  <table className="memo-table text-[7.1pt]">
                    <thead>
                      <tr><th>Year</th><th className="text-right">Gross Sales</th><th className="text-right">Gross Profit</th><th className="text-right">Net Profit</th><th className="text-right">Total Asset</th><th className="text-right">Total Liabilities</th><th className="text-right">Net Worth</th></tr>
                    </thead>
                    <tbody>
                      {memo.projectedFinancials.summary.map((s, i) => (
                        <tr key={i}><td className="text-center">{s.year}</td><td className="text-right tabular-nums">{s.grossSales}</td><td className="text-right tabular-nums">{s.grossProfit}</td><td className="text-right tabular-nums">{s.netProfit}</td><td className="text-right tabular-nums">{s.totalAsset}</td><td className="text-right tabular-nums">{s.totalLiabilities}</td><td className="text-right tabular-nums">{s.netWorth}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold mb-0.5">Projected Cash flow analysis :</div>
                  <table className="memo-table text-[7pt]">
                    <thead>
                      <tr><th className="text-left w-[49%]">Particulars</th><th className="text-right">{pcfY[0]}</th><th className="text-right">{pcfY[1]}</th><th className="text-right">{pcfY[2]}</th></tr>
                    </thead>
                    <tbody>
                      {[
                        ['Cash flows from Operating Activities', ['', '', ''], true],
                        ['Net Profit', pcf.netProfit, false],
                        ['Add: Non-Cash expenses (Depreciation)', pcf.depreciation, false],
                        ['Increase/Decrease in assets', pcf.changeAssets, false],
                        ['Increase/Decrease in Liabilities', pcf.changeLiabilities, false],
                        ['Net cash flow from operation', pcf.operatingNet, true],
                        ['Cash from Investing', pcf.investing, true],
                        ['Financing Cash Flow:', ['', '', ''], true],
                        ['Bank Overdraft', pcf.bankOverdraft, false],
                        ['Loan from director & others', pcf.directorLoan, false],
                        ['Loan from Bank & NBFIs', pcf.bankNbfiLoan, false],
                        ['Net Increase (decrease)', pcf.netIncrease, true],
                        ['Opening Cash Balance', pcf.openingCash, true],
                        ['Closing Cash Balance', pcf.closingCash, true],
                      ].map(([label, vals, bold]) => (
                        <tr key={String(label)} className={bold ? 'font-bold' : ''}>
                          <td>{label}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[0]}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[1]}</td>
                          <td className="text-right tabular-nums">{(vals as string[])[2]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <OfficialFooter page={4} />
            </div>
          )}

          {/* PAGE 5 */}
          {show(5) && (
            <div className="memo-page-sheet">
              <OfficialHeader tag={memo.header.memoTag} />
              <div className="space-y-2.5 text-[7.8pt]">
                <div className="font-bold">
                  Total yearly installment including the proposed would be [EMI: Existing: Tk.{' '}
                  {v(memo.projectedFinancials.existingMonthlyEmi, '….')} Million + Proposed (Tentative: Tk.{' '}
                  {v(memo.projectedFinancials.proposedMonthlyEmi, '…..')} Million = Total: Tk.{' '}
                  {v(memo.projectedFinancials.totalMonthlyEmi, '….')} Million X 12 = Tk.{' '}
                  {v(memo.projectedFinancials.totalAnnualInstallment, '………')} Million] that covers in the
                  financing activities of cash flow statement
                </div>

                <div>
                  <div className="font-bold underline mb-0.5">12. SEQUENCE OF HEAD OFFICE SANCTION(S):</div>
                  <table className="memo-table">
                    <thead>
                      <tr><th className="w-[6%]">SL</th><th>Sanction</th><th className="w-[16%]">Date</th><th className="w-[15%] text-right">Limit</th><th className="w-[23%]">Remarks</th></tr>
                    </thead>
                    <tbody>
                      {memo.sanctions.slice(0, 6).map((s, i) => (
                        <tr key={i}><td className="text-center">{String.fromCharCode(97 + i)}.</td><td>{s.sanction}</td><td className="text-center">{s.date}</td><td className="text-right tabular-nums">{s.limit}</td><td>{s.remarks}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-0.5">13. BRIEF PARTICULARS OF THE CLIENT:</div>
                  <table className="memo-table text-[7.2pt]">
                    <tbody>
                      {[
                        ['a.', 'Name of the Client', cp.name],
                        ['b.', 'Unique Customer ID', cp.uniqueCustomerId],
                        ['c.', 'AWCD/MSD Account with opening date', cp.awcdMsdAccount],
                        ['d.', 'Business Type/Nature', v(cp.businessType, 'Service/Trading/Manufacturing')],
                        ['e.', 'Business Management Type', v(cp.managementType, 'Proprietorship/Partnership/Limited Company')],
                        ['f.', 'Client Type', v(cp.clientType, 'CMSME/Corporate/Large/RMG/Others')],
                        ['g.', 'Key Person with Phone No.', cp.keyPersonPhone],
                        ['', 'Address', cp.address],
                        ['h.', 'Office/Business Address', cp.officeAddress],
                        ['', 'Factory Address', cp.factoryAddress],
                        ['i.', 'Company Related Document', ''],
                        ['', 'Registration (RJSC&F)', cp.rjsc],
                        ['', 'Tax Index Number (TIN)', cp.tin],
                        ['', 'Trade License', cp.tradeLicense],
                        ['', 'Import Registration Certificate (IRC)', cp.irc],
                        ['', 'Export Registration Certificate (ERC)', cp.erc],
                        ['', 'Phone & Fax Number of Office', cp.phoneFax],
                        ['', 'Environmental Clearance Certificate', cp.envClearance],
                        ['', 'BIN Details', cp.bin],
                        ['', 'Fire License', cp.fireLicense],
                        ['j.', 'Purpose of Investment', cp.purposeOfInvestment],
                        ['k.', 'Limit of Investment', cp.limitOfInvestment],
                        ['l.', 'Mode of Investment', cp.modeOfInvestment],
                        ['m.', 'Last Visit Date', cp.lastVisitDate],
                        ['n.', 'Stock Position', cp.stockPosition],
                        ['o.', 'Fixed Asset', cp.fixedAsset],
                        ['p.', 'Business Net Worth', cp.businessNetWorth],
                        ['q.', 'Insurance Coverage', cp.insuranceCoverage],
                        ['r.', 'Date of Original Investment', cp.originalInvestmentDate],
                        ['s.', 'Proposal recommending & Disbursing Manager', cp.recommendingManager],
                        ['t.', 'Date of Expiry', cp.expiryDate],
                        ['u.', 'Present Liability', cp.presentLiability],
                        ['v.', 'Classification Status', cp.classificationStatus],
                        ['w.', 'Reschedule Amount', cp.rescheduleAmount],
                      ].map(([code, label, val], idx) => (
                        <tr key={idx}>
                          <td className="w-[5%]">{code}</td><td className="w-[34%]">{label}</td><td className="w-[3%] text-center">:</td><td className="w-[58%]">{val}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <OfficialFooter page={5} />
            </div>
          )}

          {/* PAGE 6 */}
          {show(6) && (
            <div className="memo-page-sheet">
              <OfficialHeader tag={memo.header.memoTag} />
              <div className="space-y-2.5 text-[7.8pt]">
                <table className="memo-table text-[7.4pt]">
                  <tbody>
                    <tr><td className="w-[5%]">x.</td><td className="w-[34%]">Down-payment</td><td className="w-[3%] text-center">:</td><td className="w-[58%]">{cp.downPayment}</td></tr>
                    <tr><td>y.</td><td>Type of Rescheduling</td><td className="text-center">:</td><td>{cp.typeOfRescheduling}</td></tr>
                    <tr><td>z.</td><td>Waiver/ Compensation</td><td className="text-center">:</td><td>{cp.waiverCompensation}</td></tr>
                  </tbody>
                </table>

                <div>
                  <div className="font-bold underline mb-0.5">• Particular of the Proprietor/Partner/Directors:</div>
                  <table className="memo-table text-[7.2pt]">
                    <thead>
                      <tr><th>Name of the Directors</th><th>Age</th><th>Education</th><th>Designation</th><th>Share (%)</th><th>Experience</th><th className="text-right">Net worth</th></tr>
                    </thead>
                    <tbody>
                      {(memo.directors.length > 0 ? memo.directors : [{ name: '', age: '', education: '', designation: '', sharePct: '', experience: '', netWorth: '' }]).map((d, i) => (
                        <tr key={i}><td>{d.name}</td><td className="text-center">{d.age}</td><td>{d.education}</td><td>{d.designation}</td><td className="text-center">{d.sharePct}</td><td>{d.experience}</td><td className="text-right tabular-nums">{d.netWorth}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-0.5">• Remarks: Director of any Bank/ FI/ Insurance company; if yes</div>
                  <table className="memo-table text-[7.2pt]">
                    <thead>
                      <tr><th>Name of the Director</th><th>Name of the bank/NBFIs</th><th>Designation/Position</th><th>Percentage of Shares</th><th>Number of Shares</th></tr>
                    </thead>
                    <tbody>
                      {(memo.bankDirectorships.length > 0 ? memo.bankDirectorships : [{ directorName: '', bankName: '', designation: '', sharePct: '', numShares: '' }]).map((d, i) => (
                        <tr key={i}><td>{d.directorName}</td><td>{d.bankName}</td><td>{d.designation}</td><td>{d.sharePct}</td><td>{d.numShares}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-0.5">14. CREDIT RATING: {v(memo.creditRating.ratedBy, '…………….')} :</div>
                  <table className="memo-table text-[7.2pt]">
                    <thead>
                      <tr><th rowSpan={2}>Credit rating by</th><th rowSpan={2}>Date of Rating</th><th colSpan={2}>Rating</th><th rowSpan={2}>Outlook</th><th rowSpan={2}>Validity</th></tr>
                      <tr><th>Long Term</th><th>Short Term</th></tr>
                    </thead>
                    <tbody>
                      <tr className="text-center"><td>{memo.creditRating.ratedBy}</td><td>{memo.creditRating.dateOfRating}</td><td>{memo.creditRating.longTerm}</td><td>{memo.creditRating.shortTerm}</td><td>{memo.creditRating.outlook}</td><td>{memo.creditRating.validity}</td></tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-0.5">15. IIRR: [Based on Audited Financial Statement on {v(memo.iirr.financialsDate, '…………')}]</div>
                  <table className="memo-table text-[7.1pt]">
                    <thead>
                      <tr><th>Quantitative Score</th><th>Qualitative Score</th><th>Total Score</th><th>Date of Financials (Audited/unaudited)</th><th>Date of Analysis</th><th>Grade</th></tr>
                    </thead>
                    <tbody>
                      <tr className="text-center"><td>{memo.iirr.quantitativeScore}</td><td>{memo.iirr.qualitativeScore}</td><td className="font-bold">{memo.iirr.totalScore}</td><td>{memo.iirr.financialsDate}</td><td>{memo.iirr.analysisDate}</td><td className="font-bold">{memo.iirr.grade}</td></tr>
                      <tr><td colSpan={6}>Criteria: Unacceptable, Assessment Criteria: Greater than or equal to 80%= Excellent; 70%-80%= Good; 60%-70%= Marginal; Less than 60%= Unacceptable. Attached BRPD Circular Letter No. 18, Date: 19.08.2025 in support of unacceptable investment client.</td></tr>
                    </tbody>
                  </table>
                </div>

                <div className="space-y-1 text-[7.6pt]">
                  <div><strong className="underline">16. Contents of The Client&rsquo;s Prayer:</strong> The client applied for the following vide letter dated {v(memo.narratives.clientPrayerRefDate, '…….')} {memo.narratives.clientPrayer && <p className="mt-0.5">{memo.narratives.clientPrayer}</p>}</div>
                  <div><strong className="underline">17. Recommendation of The Branch:</strong> The Branch Recommended the following vide Proposal Ref: {v(memo.narratives.branchProposalRef, '………….')} dated {v(memo.narratives.branchProposalDate, '….')} {memo.narratives.branchRecommendation && <p className="mt-0.5">{memo.narratives.branchRecommendation}</p>}</div>
                  <div><strong className="underline">18. Branch Visit Report:</strong> {memo.narratives.branchVisitReport && <p className="mt-0.5">{memo.narratives.branchVisitReport}</p>}</div>
                  <div><strong className="underline">19. Recommendation of Internal Control &amp; Compliance Division:</strong> <strong>If Necessary</strong> {memo.narratives.iccdRecommendation && <p className="mt-0.5">{memo.narratives.iccdRecommendation}</p>}</div>
                  <div><strong className="underline">20. Recommendation of Risk Management Division:</strong> <strong>If Necessary</strong> {memo.narratives.rmdRecommendation && <p className="mt-0.5">{memo.narratives.rmdRecommendation}</p>}</div>
                  <div><strong className="underline">21. Observation and Recommendation of IM&amp;RD:</strong> {memo.narratives.imrdObservation && <p className="mt-0.5">{memo.narratives.imrdObservation}</p>}</div>
                </div>

                <div>
                  <div className="font-bold underline mb-0.5">22. Rescheduling information for Department of Offsite Supervision (DOS), BB</div>
                  <table className="memo-table memo-table-solid text-[7.3pt]">
                    <thead>
                      <tr><th colSpan={2} className="text-left">Table: Rescheduling information (As per DOS (RS) 1161/EXIM/2012-142, dated: 31/05/2012, Enclosure &ldquo;KA&rdquo;)</th></tr>
                      <tr><th className="w-[58%] text-left">Particulars</th><th className="w-[42%]" /></tr>
                    </thead>
                    <tbody>
                      {[
                        ['Types of investment Account', di.investmentAccountType],
                        ['Total outstanding in investment Account', di.totalOutstanding],
                        ['Overdue amount', di.overdueAmount],
                        ['Rescheduling times', di.reschedulingTimes],
                        ['Extension of validity period & reason', di.extensionValidityReason],
                        ['Required down payment amount as per BRPD circular No. 16 dated 18/07/2022', di.requiredDownPayment],
                        ['Recovered down payment amount in cash', di.recoveredDownPaymentCash],
                        ['Recent/current CIB report', di.recentCibReport],
                        ['Compliance status of all rescheduling circulars of Bangladesh Bank', di.complianceStatus],
                      ].map(([label, val]) => (
                        <tr key={label}><td>{label}</td><td>{val}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <OfficialFooter page={6} />
            </div>
          )}

          {/* PAGE 7 */}
          {show(7) && (
            <div className="memo-page-sheet">
              <OfficialHeader tag={memo.header.memoTag} />
              <div className="space-y-3 text-[8.4pt]">
                <div>
                  <div className="font-bold underline mb-1">23. Particulars of the facility:</div>
                  <table className="memo-table text-[8pt]">
                    <tbody>
                      <tr><td className="w-[5%]">1.</td><td className="w-[24%] font-bold">Facility</td><td>{v(fp.facility, `1st Time/2nd Time/3rd Time/Special Rescheduling under BRPD No. ${v(memo.keyPoints.brpdNo, '……')} dated ${v(memo.keyPoints.brpdDate, '……….')} and subsequent amendment Letter No. ${v(memo.keyPoints.amendmentLetterNo, '……')} dated ${v(memo.keyPoints.amendmentDate, '…..')}`)}</td></tr>
                      <tr><td>2.</td><td className="font-bold">Outstanding</td><td>{v(fp.outstanding, `Tk. ${v(memo.mainTable.grandTotalOS, '…………')} million as on ${v(memo.mainTable.asOnDate, '……………….')}`)}</td></tr>
                      <tr><td>3.</td><td className="font-bold">Down Payment</td><td>{v(fp.downPayment, `Down-payment of Tk. ${v(memo.downPayment.paidAmount, '…………')} Million is kept in A/C ${v(memo.downPayment.accountNo, '………………………..')}`)}</td></tr>
                      <tr><td>4.</td><td className="font-bold">Tenor</td><td>{v(fp.tenor, '……… Years')}</td></tr>
                      <tr><td>5.</td><td className="font-bold">Gestation</td><td>{v(fp.gestation, '……… Years Gestation Period. [Mention Gestation rent to be served or not]')}</td></tr>
                      <tr><td>6.</td><td className="font-bold">Rate of Return</td><td>{v(fp.rateOfReturn, `@ ${v(memo.specialTermsRate, '……')}% Rent/Compensation on Principal amount`)}</td></tr>
                      <tr><td>7.</td><td className="font-bold">Repayment Method</td><td>{v(fp.repaymentMethod, 'Equal Monthly/Quarterly Installment basis')}</td></tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-bold underline mb-1">24. Special Term(s) &amp; Condition(s):</div>
                  <div className="pl-5 mb-1.5">If the proposal approved, the branch is advised to comply the following special terms and conditions:</div>
                  <ol className="space-y-1.5 pl-6 text-justify text-[8pt] leading-[1.28]" style={{ listStyleType: 'lower-roman' }}>
                    <li>Rescheduling of HPSM liabilities into new/ fresh HPSM (Principal &amp; Profit amount separately as mode/ deal wise) and Baim (TR), MPI-TR, Baim-CMSME liabilities into new/fresh Term (Principal &amp; Profit amount separately as mode/deal wise) charging {v(memo.specialTermsRate, '…….')}% p.a. as Profit/rent/compensation subject to changes that may be made by Regulatory Authority or Bank from time to time and subsequent amendment (if any) on rescheduled principal amount during the rescheduling tenure. A separate deal will be created for rest amount other than principal amount under same mode/product prefix. As both the Investment Account shall be created from the single account so installments due and repaid shall be count jointly. In this case Installment to be paid by the client with adjusted to profit deals first. [As per Section- 07 (e) of BRPD Circular-15, dated 27.11.2024 and SAMD Circular No. /HO/SAMD/2026/615, dated {v(memo.samdCircularDate, '         ')}].</li>
                    <li>Branch is hereby advised to block the respective mode of investment facility equivalent to rescheduled principal amount keeping unchanged all other terms &amp; conditions of approved limit under original sanction advice.</li>
                    <li>Branch is advised to conduct up to date valuation by the Branch, AVC of the Bank and Bank&rsquo;s Enlisted Surveyor.</li>
                    <li>Branch must ensure to generate repayment schedule with installment size for each deal and respective recovery from those deals.</li>
                    <li>The amount will be rescheduled with up-to-date profit of proposed the deals at the date of execution of the sanction advice.</li>
                    <li>A fresh set of usual charge documents &amp; required number of postdated cheques with forwarding letters and debit instruction to adjust liability from the client to be obtained.</li>
                    <li>The final rescheduling amount shall be determined at the date of execution of rescheduling considering up-to-date liability position.</li>
                    <li>If the client fails to repay 06 (Six) monthly installments the total rescheduled investment liability will be classified as BL and therefore, rescheduling facility will be cancelled for the client.</li>
                    <li>All other terms and conditions of the original and subsequent sanction advise issued by the approval authority will remain unchanged and in force.</li>
                    <li>Branch is advised to comply all other terms &amp; guideline of our Bank Investment Policy as well as related Bangladesh Bank&rsquo;s Circulars issued from time to time.</li>
                    <li>All formalities &amp; documentation should be completed before execution of rescheduling facility. After completion of all documentation formalities as per terms &amp; conditions of the sanction, the branch has to obtain Limit Tree Verification from Investment Administration Division, Head Office, Dhaka.</li>
                    <li>Branch is also hereby advised to comply/rectify all the audit objections and take an undertaking for obtaining of required documents against IC &amp; CD Audit objections (if any).</li>
                    <li>Branch must ensure meticulous compliance of BRPD Circular No. 16/2022, dated 18.07.2022, BRPD Circular Letter No. 33, dated 03.08.2022 and subsequent amendment (if any). As the Head of the Branch, you are fully authorized to protect the bank&rsquo;s interests, which includes the authority to control, manage, or stop fund disbursements as and when necessary whether due to incomplete documentation, concerns about fund usage, or any other valid reason based on your professional judgment, even after this approval.</li>
                  </ol>
                </div>

                <div className="pt-2 space-y-2">
                  <div>
                    <strong className="underline">25. Recommendation of Investment Committee:</strong>
                    {memo.narratives.investmentCommitteeRecommendation && (
                      <p className="mt-0.5">{memo.narratives.investmentCommitteeRecommendation}</p>
                    )}
                  </div>
                  <div><strong className="underline">26. Management Executive Committee&rsquo;s (MEC) Recommendation:</strong></div>
                </div>
              </div>
              <OfficialFooter page={7} />
            </div>
          )}

          {/* PAGE 8 */}
          {show(8) && (
            <div className="memo-page-sheet">
              <OfficialHeader tag={memo.header.memoTag} />
              <div className="mt-2 space-y-6 text-[9pt]">
                <div className="border border-dotted border-black p-2.5 font-bold text-justify leading-[1.35]">
                  Management Executive Committee&rsquo;s (MEC) Recommendation:{' '}
                  {v(
                    memo.narratives.mecRecommendation,
                    `The proposal was placed before the Head Office Investment Committee (HOIC) dated ${v(memo.narratives.mecHoicDate, '………………..')} & Management Executive Committee (MEC) meeting dated ${v(memo.narratives.mecMeetingDate, '……………..')} and after details discussion; both Committees recommended to place the proposal before the Board meeting for decision.`
                  )}
                </div>

                <div className="font-bold leading-[1.3]">
                  <div>{v(memo.header.unitNameFooter, 'Union Bank Unit')}</div>
                  <div>Special Asset Management Division</div>
                </div>

                <div className="text-center font-bold pt-6">Submitted for kind decision.</div>

                <div className="grid grid-cols-12 pt-10 text-[9pt]">
                  <div className="col-span-7 space-y-3">
                    <div>
                      <div className="font-bold">({memo.signatories.dmdName})</div>
                      <div>{memo.signatories.dmdTitle}</div>
                    </div>
                    <div>Sammilito Islami Bank PLC.</div>
                  </div>
                  <div className="col-span-5 space-y-1">
                    <div className="font-bold">({memo.signatories.amdName})</div>
                    <div>{memo.signatories.amdTitle}</div>
                    <div>Sammilito Islami Bank PLC.</div>
                  </div>
                </div>

                <div className="grid grid-cols-12 pt-20 text-[9pt]">
                  <div className="col-span-4" />
                  <div className="col-span-5 space-y-0.5 leading-[1.28]">
                    <div className="font-bold">({memo.signatories.mdName})</div>
                    <div>{memo.signatories.mdTitle}</div>
                    <div>Sammilito Islami Bank PLC.</div>
                    <div className="text-[8.6pt]">{memo.signatories.mdSubtitle}</div>
                  </div>
                </div>
              </div>
              <OfficialFooter page={8} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
