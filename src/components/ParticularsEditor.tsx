import React, { useState } from 'react';
import { Calculator, RefreshCw, Plus, Trash2, Lock, Unlock } from 'lucide-react';
import { CIB_STATUS_ROWS, ReschedulingMemoData } from '../types/memo';
import { getCibTotals, getLiabilityTotals, getValuationTotals } from '../lib/calculations';

interface ParticularsEditorProps {
  memo: ReschedulingMemoData;
  onChange: (updater: (prev: ReschedulingMemoData) => ReschedulingMemoData) => void;
  onRecalculate: () => void;
  onRegenerateSection: (sectionKey: string, label: string) => Promise<void>;
  regeneratingKey: string | null;
  onGoToPreview: () => void;
}

type EditorTab =
  | 'main'
  | 'security'
  | 'financials'
  | 'client'
  | 'compliance'
  | 'narratives'
  | 'terms';

const TABS: Array<{ id: EditorTab; label: string }> = [
  { id: 'main', label: 'Page 1 & Main Table' },
  { id: 'security', label: 'Security & Valuation' },
  { id: 'financials', label: 'Financials & Projections' },
  { id: 'client', label: 'Client & Directors' },
  { id: 'compliance', label: 'CIB, Legal, Audit & DOS' },
  { id: 'narratives', label: 'Narratives (AI)' },
  { id: 'terms', label: 'Terms & Signatories' },
];

export const ParticularsEditor: React.FC<ParticularsEditorProps> = ({
  memo,
  onChange,
  onRecalculate,
  onRegenerateSection,
  regeneratingKey,
  onGoToPreview,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('main');

  const isLocked = (key: string) => memo.lockedSections.includes(key);
  const toggleLock = (key: string) => {
    onChange((prev) => ({
      ...prev,
      lockedSections: prev.lockedSections.includes(key)
        ? prev.lockedSections.filter((k) => k !== key)
        : [...prev.lockedSections, key],
    }));
  };

  const liabTotals = getLiabilityTotals(memo);
  const cibTotals = getCibTotals(memo);
  const valTotals = getValuationTotals(memo);

  const inputCls =
    'w-full px-2.5 py-1.5 rounded-lg border border-fuchsia-200/80 bg-white/90 text-sm text-[#3B0764] focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-fuchsia-400/20 transition-colors';
  const numCls = `${inputCls} text-right font-mono tabular-nums`;
  const labelCls = 'block text-xs font-medium text-[#5B21B6]/80 mb-1';

  return (
    <div className="space-y-6 pb-24 animate-fade-in-up">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#C026D3] bg-clip-text text-transparent tracking-tight">
            Rescheduling Particulars Editor
          </h1>
          <p className="text-sm text-[#4C1D95]/80 mt-1">
            Review and adjust extracted values before export. All monetary figures are in{' '}
            <strong className="text-[#0369A1]">Million BDT (up to 4 decimal places)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRecalculate}
            className="crystal-btn crystal-btn-green px-3.5 py-2 text-xs"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Recalculate Totals</span>
          </button>
          <button
            type="button"
            onClick={onGoToPreview}
            className="crystal-btn crystal-btn-primary px-4 py-2 text-xs"
          >
            Preview 8-Page Memo
          </button>
        </div>
      </div>

      {/* Tab strip */}
      <div className="glass-card rounded-2xl p-1.5 flex flex-wrap items-center gap-1.5">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#C026D3] text-white shadow-md shadow-purple-300/40'
                : 'text-[#5B21B6]/80 hover:bg-fuchsia-100/70 hover:text-[#0369A1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB: PAGE 1 & MAIN TABLE */}
      {activeTab === 'main' && (
        <div className="space-y-6">
          <section className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-purple-200/50 pb-3">
              <h2 className="text-sm font-semibold text-[#4C1D95]">
                Memo Header &amp; Subject Identification
              </h2>
              <button
                type="button"
                onClick={() => toggleLock('header')}
                className="inline-flex items-center gap-1 text-xs text-[#6D28D9] hover:text-[#4C1D95] cursor-pointer"
              >
                {isLocked('header') ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{isLocked('header') ? 'Locked' : 'Lock section'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Agenda No.</label>
                <input
                  className={inputCls}
                  value={memo.header.agendaNo}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, agendaNo: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>BOD Memo No.</label>
                <input
                  className={inputCls}
                  value={memo.header.bodMemoNo}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, bodMemoNo: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Memo Date</label>
                <input
                  className={inputCls}
                  value={memo.header.date}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, date: e.target.value } }))}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>Account Name (A/C)</label>
                <input
                  className={inputCls}
                  value={memo.header.accountName}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, accountName: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Branch</label>
                <input
                  className={inputCls}
                  value={memo.header.branchName}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, branchName: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Rescheduling Frequency / Type</label>
                <input
                  className={inputCls}
                  value={memo.header.reschedulingOrdinal}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, reschedulingOrdinal: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Account Number</label>
                <input
                  className={`${inputCls} font-mono`}
                  value={memo.header.accountNo}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, accountNo: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Conversion Mode</label>
                <input
                  className={inputCls}
                  value={memo.header.conversionMode}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, conversionMode: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>BRPD Circular No.</label>
                <input
                  className={inputCls}
                  value={memo.header.brpdCircularNo}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, brpdCircularNo: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>BRPD Circular Date</label>
                <input
                  className={inputCls}
                  value={memo.header.brpdCircularDate}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, brpdCircularDate: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Header Box Label</label>
                <input
                  className={inputCls}
                  value={memo.header.memoTag}
                  onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, memoTag: e.target.value } }))}
                />
              </div>
            </div>
          </section>

          {/* Main Rescheduling Liability Table */}
          <section className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-200/50 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#4C1D95]">
                  Main Rescheduling Liability Table (Exact Mapping · Million BDT)
                </h2>
                <p className="text-xs text-[#6D28D9]/80 mt-0.5">
                  Grand Total for Princ Out, Charge, Profit Out, Compensation, Unapplied Pro &amp;
                  NET Out. Product Total for Recovery Amt.
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleLock('mainTable')}
                className="inline-flex items-center gap-1 text-xs text-[#6D28D9] hover:text-[#4C1D95] cursor-pointer"
              >
                {isLocked('mainTable') ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{isLocked('mainTable') ? 'Locked' : 'Lock section'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>Mode (Product Name)</label>
                <input
                  className={inputCls}
                  value={memo.mainTable.mode}
                  onChange={(e) => onChange((p) => ({ ...p, mainTable: { ...p.mainTable, mode: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Limit — Original</label>
                <input
                  className={numCls}
                  value={memo.mainTable.limitOriginal}
                  onChange={(e) => onChange((p) => ({ ...p, mainTable: { ...p.mainTable, limitOriginal: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Limit — RSD</label>
                <input
                  className={numCls}
                  value={memo.mainTable.limitRsd}
                  onChange={(e) => onChange((p) => ({ ...p, mainTable: { ...p.mainTable, limitRsd: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>O/S As On Date (Performance Report)</label>
                <input
                  className={inputCls}
                  value={memo.mainTable.asOnDate}
                  onChange={(e) => onChange((p) => ({ ...p, mainTable: { ...p.mainTable, asOnDate: e.target.value } }))}
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-purple-200/70 rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-gradient-to-r from-sky-50/90 via-fuchsia-50/85 to-green-50/80 border-b border-purple-200/70 text-[#4C1D95]">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Particulars</th>
                    <th className="text-left px-3 py-2 font-semibold">Source Column Rule</th>
                    <th className="text-right px-3 py-2 font-semibold w-40">O/S as on (01)</th>
                    <th className="text-right px-3 py-2 font-semibold w-40">To be rescheduled (02)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100/80">
                  {[
                    { label: 'Principal', rule: 'Grand Total: Princ Out', osKey: 'principalOS' as const, rsdKey: 'principalRsd' as const },
                    { label: 'Charges (Legal & Others)', rule: 'Grand Total: Charge', osKey: 'chargesOS' as const, rsdKey: 'chargesRsd' as const },
                    { label: 'Gestation Rent', rule: 'Kept Blank per Template', osKey: null, rsdKey: null },
                    { label: 'Charged Profit', rule: 'Grand Total: Profit Out', osKey: 'chargedProfitOS' as const, rsdKey: 'chargedProfitRsd' as const },
                    { label: 'Compensation', rule: 'Grand Total: Compensation', osKey: 'compensationOS' as const, rsdKey: 'compensationRsd' as const },
                    { label: 'Uncharged Compensation', rule: 'Grand Total: Unapplied Pro', osKey: 'unchargedCompensationOS' as const, rsdKey: 'unchargedCompensationRsd' as const },
                    { label: 'Uncharged Profit (for IBB)', rule: 'Kept Blank per Template', osKey: null, rsdKey: null },
                    { label: 'Repayment till date', rule: 'Product Total: Recovery Amt.', osKey: 'repaymentTillDateOS' as const, rsdKey: null },
                    { label: 'Grand-Total', rule: 'Grand Total: NET Out', osKey: 'grandTotalOS' as const, rsdKey: 'grandTotalRsd' as const, bold: true },
                  ].map((row) => (
                    <tr key={row.label} className={row.bold ? 'bg-fuchsia-50/60 font-semibold text-[#4C1D95]' : ''}>
                      <td className="px-3 py-2 text-[#3B0764]">{row.label}</td>
                      <td className="px-3 py-2 text-[#6D28D9]/80">{row.rule}</td>
                      <td className="px-3 py-1.5">
                        {row.osKey ? (
                          <input
                            className={numCls}
                            placeholder="0.0000"
                            value={memo.mainTable[row.osKey]}
                            onChange={(e) =>
                              onChange((p) => ({
                                ...p,
                                mainTable: { ...p.mainTable, [row.osKey!]: e.target.value },
                              }))
                            }
                          />
                        ) : (
                          <span className="block text-right text-purple-400 pr-2">—</span>
                        )}
                      </td>
                      <td className="px-3 py-1.5">
                        {row.rsdKey ? (
                          <input
                            className={numCls}
                            placeholder="0.0000"
                            value={memo.mainTable[row.rsdKey]}
                            onChange={(e) =>
                              onChange((p) => ({
                                ...p,
                                mainTable: { ...p.mainTable, [row.rsdKey!]: e.target.value },
                              }))
                            }
                          />
                        ) : (
                          <span className="block text-right text-purple-400 pr-2">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
              <div>
                <label className={labelCls}>Security Value — MV</label>
                <input
                  className={numCls}
                  value={memo.mainTable.securityMV}
                  onChange={(e) => onChange((p) => ({ ...p, mainTable: { ...p.mainTable, securityMV: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Security Value — FSV</label>
                <input
                  className={numCls}
                  value={memo.mainTable.securityFSV}
                  onChange={(e) => onChange((p) => ({ ...p, mainTable: { ...p.mainTable, securityFSV: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Required Down Payment</label>
                <input
                  className={numCls}
                  value={memo.downPayment.requiredAmount}
                  onChange={(e) => onChange((p) => ({ ...p, downPayment: { ...p.downPayment, requiredAmount: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Paid Down Payment ({memo.downPayment.percentage || '—'}%)</label>
                <input
                  className={numCls}
                  value={memo.downPayment.paidAmount}
                  onChange={(e) => onChange((p) => ({ ...p, downPayment: { ...p.downPayment, paidAmount: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Down Payment Date</label>
                <input
                  className={inputCls}
                  value={memo.downPayment.asOnDate}
                  onChange={(e) => onChange((p) => ({ ...p, downPayment: { ...p.downPayment, asOnDate: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelCls}>Down Payment A/C No.</label>
                <input
                  className={`${inputCls} font-mono`}
                  value={memo.downPayment.accountNo}
                  onChange={(e) => onChange((p) => ({ ...p, downPayment: { ...p.downPayment, accountNo: e.target.value } }))}
                />
              </div>
              <div className="md:col-span-2 flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#4C1D95] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={memo.downPayment.isBalanceOnlyNotDeposited}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        downPayment: { ...p.downPayment, isBalanceOnlyNotDeposited: e.target.checked },
                      }))
                    }
                  />
                  <span>Account balance evidenced only (flag deposit confirmation pending)</span>
                </label>
              </div>
            </div>
          </section>

          {/* Liability Positions (Page 2 Section 4) */}
          <section className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#4C1D95]">
                4. Liability Position (Client &amp; Sister Concerns)
              </h2>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    liabilityPositions: [
                      ...p.liabilityPositions,
                      { concernName: '', mode: '', limit: '', outstanding: '', validity: '', overdue: '', recovery: '', category: 'Funded' },
                    ],
                  }))
                }
                className="crystal-btn crystal-btn-sky px-3 py-1.5 text-xs"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gradient-to-r from-sky-50/90 via-fuchsia-50/85 to-green-50/80 border-y border-purple-200/70 text-[#4C1D95]">
                  <tr>
                    <th className="px-2 py-2 text-left">Concern</th>
                    <th className="px-2 py-2 text-left">Mode</th>
                    <th className="px-2 py-2 text-left">Type</th>
                    <th className="px-2 py-2 text-right">Limit</th>
                    <th className="px-2 py-2 text-right">O/S</th>
                    <th className="px-2 py-2 text-center">Validity</th>
                    <th className="px-2 py-2 text-right">Overdue</th>
                    <th className="px-2 py-2 text-right">Recovery</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100/80">
                  {memo.liabilityPositions.map((row, idx) => (
                    <tr key={idx}>
                      <td className="p-1"><input className={inputCls} value={row.concernName} onChange={(e) => onChange((p) => { const next = [...p.liabilityPositions]; next[idx] = { ...next[idx], concernName: e.target.value }; return { ...p, liabilityPositions: next }; })} /></td>
                      <td className="p-1"><input className={inputCls} value={row.mode} onChange={(e) => onChange((p) => { const next = [...p.liabilityPositions]; next[idx] = { ...next[idx], mode: e.target.value }; return { ...p, liabilityPositions: next }; })} /></td>
                      <td className="p-1">
                        <select className={inputCls} value={row.category} onChange={(e) => onChange((p) => { const next = [...p.liabilityPositions]; next[idx] = { ...next[idx], category: e.target.value as 'Funded' | 'Non Funded' }; return { ...p, liabilityPositions: next }; })}>
                          <option value="Funded">Funded</option>
                          <option value="Non Funded">Non Funded</option>
                        </select>
                      </td>
                      <td className="p-1"><input className={numCls} value={row.limit} onChange={(e) => onChange((p) => { const next = [...p.liabilityPositions]; next[idx] = { ...next[idx], limit: e.target.value }; return { ...p, liabilityPositions: next }; })} /></td>
                      <td className="p-1"><input className={numCls} value={row.outstanding} onChange={(e) => onChange((p) => { const next = [...p.liabilityPositions]; next[idx] = { ...next[idx], outstanding: e.target.value }; return { ...p, liabilityPositions: next }; })} /></td>
                      <td className="p-1"><input className={inputCls} value={row.validity} onChange={(e) => onChange((p) => { const next = [...p.liabilityPositions]; next[idx] = { ...next[idx], validity: e.target.value }; return { ...p, liabilityPositions: next }; })} /></td>
                      <td className="p-1"><input className={numCls} value={row.overdue} onChange={(e) => onChange((p) => { const next = [...p.liabilityPositions]; next[idx] = { ...next[idx], overdue: e.target.value }; return { ...p, liabilityPositions: next }; })} /></td>
                      <td className="p-1"><input className={numCls} value={row.recovery} onChange={(e) => onChange((p) => { const next = [...p.liabilityPositions]; next[idx] = { ...next[idx], recovery: e.target.value }; return { ...p, liabilityPositions: next }; })} /></td>
                      <td className="p-1 text-center">
                        <button type="button" onClick={() => onChange((p) => ({ ...p, liabilityPositions: p.liabilityPositions.filter((_, i) => i !== idx) }))} className="text-purple-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-fuchsia-50/60 font-semibold text-[#4C1D95]">
                    <td colSpan={3} className="px-2 py-2">Total (Calculated)</td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">{liabTotals.total.limit || '—'}</td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">{liabTotals.total.outstanding || '—'}</td>
                    <td />
                    <td className="px-2 py-2 text-right font-mono tabular-nums">{liabTotals.total.overdue || '—'}</td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">{liabTotals.total.recovery || '—'}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB: SECURITY & VALUATION */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <section className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#4C1D95]">
              8. Primary Security (Million BDT)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className={labelCls}>a) Hypothecation of Stock Value</label><input className={numCls} value={memo.primarySecurity.stockValue} onChange={(e) => onChange((p) => ({ ...p, primarySecurity: { ...p.primarySecurity, stockValue: e.target.value } }))} /></div>
              <div><label className={labelCls}>Stock As On Date</label><input className={inputCls} value={memo.primarySecurity.stockDate} onChange={(e) => onChange((p) => ({ ...p, primarySecurity: { ...p.primarySecurity, stockDate: e.target.value } }))} /></div>
              <div><label className={labelCls}>b) Hypothecation of Machinery</label><input className={numCls} value={memo.primarySecurity.machineryValue} onChange={(e) => onChange((p) => ({ ...p, primarySecurity: { ...p.primarySecurity, machineryValue: e.target.value } }))} /></div>
              <div><label className={labelCls}>c) Assignment of Bills against Work Order</label><input className={numCls} value={memo.primarySecurity.assignmentBillsValue} onChange={(e) => onChange((p) => ({ ...p, primarySecurity: { ...p.primarySecurity, assignmentBillsValue: e.target.value } }))} /></div>
              <div><label className={labelCls}>d) Margin held against LC &amp; BG</label><input className={numCls} value={memo.primarySecurity.marginValue} onChange={(e) => onChange((p) => ({ ...p, primarySecurity: { ...p.primarySecurity, marginValue: e.target.value } }))} /></div>
              <div><label className={labelCls}>Total Primary Security (Calculated)</label><input className={`${numCls} bg-fuchsia-50/60 font-semibold text-[#4C1D95]`} readOnly value={memo.primarySecurity.totalPrimarySecurity} /></div>
            </div>
          </section>

          <section className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#4C1D95]">Collateral Property Schedules</h2>
            <div className="space-y-3">
              {memo.collateralSchedules.map((sch, idx) => (
                <div key={sch.label}>
                  <label className={labelCls}>{sch.label} (Full schedule &amp; owner name as per Mortgage Deed)</label>
                  <textarea
                    rows={2}
                    className={inputCls}
                    value={sch.description}
                    onChange={(e) =>
                      onChange((p) => {
                        const next = [...p.collateralSchedules];
                        next[idx] = { ...next[idx], description: e.target.value };
                        return { ...p, collateralSchedules: next };
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#4C1D95]">
                Valuation Comparison Table (Lowest Security Value Coverage:{' '}
                <span className="font-mono text-[#6D28D9]">{memo.valuationMeta.coveragePct || '—'}%</span>)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead className="bg-gradient-to-r from-sky-50/90 via-fuchsia-50/85 to-green-50/80 border-y border-purple-200/70 text-[#4C1D95]">
                  <tr>
                    <th className="px-2 py-2 text-left">Schedule</th>
                    <th className="px-1 py-2 text-center" colSpan={2}>Orig Branch</th>
                    <th className="px-1 py-2 text-center" colSpan={2}>Orig Surveyor</th>
                    <th className="px-1 py-2 text-center" colSpan={2}>Pres Branch</th>
                    <th className="px-1 py-2 text-center" colSpan={2}>Pres Surveyor</th>
                    <th className="px-1 py-2 text-center" colSpan={2}>Pres AV Cell</th>
                  </tr>
                  <tr className="text-[10px] text-[#5B21B6]/75 border-b border-purple-200/70">
                    <th />
                    <th className="text-right px-1">MV</th><th className="text-right px-1">FSV</th>
                    <th className="text-right px-1">MV</th><th className="text-right px-1">FSV</th>
                    <th className="text-right px-1">MV</th><th className="text-right px-1">FSV</th>
                    <th className="text-right px-1">MV</th><th className="text-right px-1">FSV</th>
                    <th className="text-right px-1">MV</th><th className="text-right px-1">FSV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100/80">
                  {memo.valuationRows.map((vr, idx) => (
                    <tr key={vr.schedule}>
                      <td className="px-2 py-1 font-medium whitespace-nowrap">{vr.schedule}</td>
                      {(
                        [
                          'origBranchMV', 'origBranchFSV',
                          'origSurveyorMV', 'origSurveyorFSV',
                          'presBranchMV', 'presBranchFSV',
                          'presSurveyorMV', 'presSurveyorFSV',
                          'presAvcMV', 'presAvcFSV',
                        ] as const
                      ).map((field) => (
                        <td key={field} className="p-0.5">
                          <input
                            className="w-20 px-1 py-1 rounded-md border border-purple-200/80 bg-white/85 text-right font-mono tabular-nums text-[11px] focus:outline-none focus:border-[#7C3AED]"
                            value={vr[field]}
                            onChange={(e) =>
                              onChange((p) => {
                                const next = [...p.valuationRows];
                                next[idx] = { ...next[idx], [field]: e.target.value };
                                return { ...p, valuationRows: next };
                              })
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-fuchsia-50/60 font-semibold text-[#4C1D95] font-mono tabular-nums">
                    <td className="px-2 py-2 font-sans">Grand Total</td>
                    <td className="px-1 text-right">{valTotals.origBranchMV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.origBranchFSV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.origSurveyorMV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.origSurveyorFSV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.presBranchMV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.presBranchFSV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.presSurveyorMV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.presSurveyorFSV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.presAvcMV || '—'}</td>
                    <td className="px-1 text-right">{valTotals.presAvcFSV || '—'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {memo.valuationMeta.coverageBasisNote && (
              <p className="text-xs text-[#5B21B6]/85">
                Basis: <span className="font-mono">{memo.valuationMeta.coverageBasisNote}</span>
              </p>
            )}
          </section>
        </div>
      )}

      {/* TAB: FINANCIALS & PROJECTIONS */}
      {activeTab === 'financials' && (
        <div className="space-y-6">
          <section className="glass-card rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><label className={labelCls}>Balance Sheet Date</label><input className={inputCls} value={memo.financials.balanceSheetDate} onChange={(e) => onChange((p) => ({ ...p, financials: { ...p.financials, balanceSheetDate: e.target.value } }))} /></div>
              <div>
                <label className={labelCls}>Audit Status</label>
                <select className={inputCls} value={memo.financials.auditStatus} onChange={(e) => onChange((p) => ({ ...p, financials: { ...p.financials, auditStatus: e.target.value as 'Audited' | 'Un-Audited' | 'Not Provided' } }))}>
                  <option value="Audited">Audited</option>
                  <option value="Un-Audited">Un-Audited</option>
                  <option value="Not Provided">Not Provided</option>
                </select>
              </div>
              <div><label className={labelCls}>Audit Firm Name</label><input className={inputCls} value={memo.financials.auditFirm} onChange={(e) => onChange((p) => ({ ...p, financials: { ...p.financials, auditFirm: e.target.value } }))} /></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-purple-200/50">
              {(
                [
                  ['paidUpCapital', 'Paid up Capital'],
                  ['retainedEarnings', 'Retained Earnings'],
                  ['netProfitDuringYear', 'Net Profit (Year)'],
                  ['totalEquity', 'Total Equity (Auto)'],
                  ['shortTermLoan', 'Short Term Loan'],
                  ['termLiability', 'Term Liability'],
                  ['totalLiability', 'Total Liability (Auto)'],
                  ['netWorth', 'Net Worth (Auto)'],
                  ['cashBankBalance', 'Cash & Bank Balance'],
                  ['accountReceivables', 'Account Receivables'],
                  ['closingStock', 'Closing Stock'],
                  ['ppe', 'Property Plant & Equipment'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className={labelCls}>{label}</label>
                  <input
                    className={numCls}
                    value={memo.financials.balanceSheet[key]}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        financials: {
                          ...p.financials,
                          balanceSheet: { ...p.financials.balanceSheet, [key]: e.target.value },
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#4C1D95]">
              11. Projected Installment (EMI) Calculation (Million BDT)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div><label className={labelCls}>Existing Monthly EMI</label><input className={numCls} value={memo.projectedFinancials.existingMonthlyEmi} onChange={(e) => onChange((p) => ({ ...p, projectedFinancials: { ...p.projectedFinancials, existingMonthlyEmi: e.target.value } }))} /></div>
              <div><label className={labelCls}>Proposed Monthly EMI</label><input className={numCls} value={memo.projectedFinancials.proposedMonthlyEmi} onChange={(e) => onChange((p) => ({ ...p, projectedFinancials: { ...p.projectedFinancials, proposedMonthlyEmi: e.target.value } }))} /></div>
              <div><label className={labelCls}>Total Monthly EMI (Auto)</label><input className={`${numCls} bg-fuchsia-50/60 font-semibold text-[#4C1D95]`} readOnly value={memo.projectedFinancials.totalMonthlyEmi} /></div>
              <div><label className={labelCls}>Total Annual Installment × 12</label><input className={`${numCls} bg-fuchsia-50/60 font-semibold text-[#4C1D95]`} readOnly value={memo.projectedFinancials.totalAnnualInstallment} /></div>
            </div>
          </section>
        </div>
      )}

      {/* TAB: CLIENT & DIRECTORS */}
      {activeTab === 'client' && (
        <div className="space-y-6">
          <section className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#4C1D95]">
              13. Brief Particulars of the Client (a – z)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(Object.entries({
                name: 'a. Name of the Client',
                uniqueCustomerId: 'b. Unique Customer ID',
                awcdMsdAccount: 'c. AWCD/MSD A/C & Date',
                businessType: 'd. Business Type/Nature',
                managementType: 'e. Management Type',
                clientType: 'f. Client Type',
                keyPersonPhone: 'g. Key Person & Phone',
                address: 'g. Address',
                officeAddress: 'h. Office/Business Address',
                factoryAddress: 'h. Factory Address',
                rjsc: 'i. RJSC&F Registration',
                tin: 'i. TIN',
                tradeLicense: 'i. Trade License',
                irc: 'i. IRC',
                erc: 'i. ERC',
                bin: 'i. BIN Details',
                fireLicense: 'i. Fire License',
                envClearance: 'i. Env. Clearance',
                purposeOfInvestment: 'j. Purpose of Investment',
                limitOfInvestment: 'k. Limit of Investment',
                modeOfInvestment: 'l. Mode of Investment',
                lastVisitDate: 'm. Last Visit Date',
                classificationStatus: 'v. Classification Status',
                rescheduleAmount: 'w. Reschedule Amount',
                downPayment: 'x. Down-payment',
                typeOfRescheduling: 'y. Type of Rescheduling',
                waiverCompensation: 'z. Waiver/Compensation',
              }) as Array<[keyof typeof memo.clientParticulars, string]>).map(([k, label]) => (
                <div key={k}>
                  <label className={labelCls}>{label}</label>
                  <input
                    className={inputCls}
                    value={memo.clientParticulars[k]}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        clientParticulars: { ...p.clientParticulars, [k]: e.target.value },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#4C1D95]">Proprietor / Partner / Directors</h2>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    directors: [
                      ...p.directors,
                      { name: '', age: '', education: '', designation: '', sharePct: '', experience: '', netWorth: '' },
                    ],
                  }))
                }
                className="crystal-btn crystal-btn-sky px-3 py-1.5 text-xs"
              >
                <Plus className="w-3.5 h-3.5" /> Add Director
              </button>
            </div>
            {memo.directors.length === 0 ? (
              <p className="text-xs text-[#6D28D9]/80">No director rows added yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gradient-to-r from-sky-50/90 via-fuchsia-50/85 to-green-50/80 border-y border-purple-200/70 text-[#4C1D95]">
                    <tr>
                      <th className="px-2 py-2 text-left">Name</th>
                      <th className="px-2 py-2 text-center">Age</th>
                      <th className="px-2 py-2 text-left">Education</th>
                      <th className="px-2 py-2 text-left">Designation</th>
                      <th className="px-2 py-2 text-center">Share %</th>
                      <th className="px-2 py-2 text-left">Experience</th>
                      <th className="px-2 py-2 text-right">Net Worth</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {memo.directors.map((d, idx) => (
                      <tr key={idx} className="border-b border-purple-200/50">
                        {(['name', 'age', 'education', 'designation', 'sharePct', 'experience', 'netWorth'] as const).map((field) => (
                          <td key={field} className="p-1">
                            <input
                              className={field === 'netWorth' ? numCls : inputCls}
                              value={d[field]}
                              onChange={(e) =>
                                onChange((p) => {
                                  const next = [...p.directors];
                                  next[idx] = { ...next[idx], [field]: e.target.value };
                                  return { ...p, directors: next };
                                })
                              }
                            />
                          </td>
                        ))}
                        <td className="p-1">
                          <button type="button" onClick={() => onChange((p) => ({ ...p, directors: p.directors.filter((_, i) => i !== idx) }))} className="text-purple-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB: CIB, LEGAL, AUDIT & DOS */}
      {activeTab === 'compliance' && (
        <div className="space-y-6">
          <section className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#4C1D95]">5. CIB Status (Million BDT)</h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#5B21B6]">Report Date:</span>
                <input
                  className="px-2.5 py-1.5 rounded-lg border border-purple-200/80 bg-white/85 text-xs w-40 focus:outline-none focus:border-[#7C3AED]"
                  value={memo.cib.reportDate}
                  onChange={(e) => onChange((p) => ({ ...p, cib: { ...p.cib, reportDate: e.target.value } }))}
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gradient-to-r from-sky-50/90 via-fuchsia-50/85 to-green-50/80 border-y border-purple-200/70 text-[#4C1D95]">
                  <tr>
                    <th className="px-2 py-2 text-left">Status</th>
                    <th className="px-2 py-2 text-right">SIB Borrower</th>
                    <th className="px-2 py-2 text-right">SIB Guarantor</th>
                    <th className="px-2 py-2 text-right">Other Borrower</th>
                    <th className="px-2 py-2 text-right">Other Guarantor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100/80">
                  {CIB_STATUS_ROWS.map((st) => (
                    <tr key={st}>
                      <td className="px-2 py-1 font-medium">{st}</td>
                      {(['sibBorrower', 'sibGuarantor', 'otherBorrower', 'otherGuarantor'] as const).map((f) => (
                        <td key={f} className="p-1">
                          <input
                            className={numCls}
                            value={memo.cib.rows[st]?.[f] || ''}
                            onChange={(e) =>
                              onChange((p) => ({
                                ...p,
                                cib: {
                                  ...p.cib,
                                  rows: {
                                    ...p.cib.rows,
                                    [st]: { ...p.cib.rows[st], [f]: e.target.value },
                                  },
                                },
                              }))
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-fuchsia-50/60 font-semibold text-[#4C1D95] font-mono tabular-nums">
                    <td className="px-2 py-2 font-sans">TOTAL (Auto)</td>
                    <td className="px-2 py-2 text-right">{cibTotals.sibBorrower || '—'}</td>
                    <td className="px-2 py-2 text-right">{cibTotals.sibGuarantor || '—'}</td>
                    <td className="px-2 py-2 text-right">{cibTotals.otherBorrower || '—'}</td>
                    <td className="px-2 py-2 text-right">{cibTotals.otherGuarantor || '—'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="glass-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#4C1D95]">14. Credit Rating</h2>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls}>Rated By</label><input className={inputCls} value={memo.creditRating.ratedBy} onChange={(e) => onChange((p) => ({ ...p, creditRating: { ...p.creditRating, ratedBy: e.target.value } }))} /></div>
                <div><label className={labelCls}>Date</label><input className={inputCls} value={memo.creditRating.dateOfRating} onChange={(e) => onChange((p) => ({ ...p, creditRating: { ...p.creditRating, dateOfRating: e.target.value } }))} /></div>
                <div><label className={labelCls}>Long Term</label><input className={inputCls} value={memo.creditRating.longTerm} onChange={(e) => onChange((p) => ({ ...p, creditRating: { ...p.creditRating, longTerm: e.target.value } }))} /></div>
                <div><label className={labelCls}>Short Term</label><input className={inputCls} value={memo.creditRating.shortTerm} onChange={(e) => onChange((p) => ({ ...p, creditRating: { ...p.creditRating, shortTerm: e.target.value } }))} /></div>
                <div><label className={labelCls}>Outlook</label><input className={inputCls} value={memo.creditRating.outlook} onChange={(e) => onChange((p) => ({ ...p, creditRating: { ...p.creditRating, outlook: e.target.value } }))} /></div>
                <div><label className={labelCls}>Validity</label><input className={inputCls} value={memo.creditRating.validity} onChange={(e) => onChange((p) => ({ ...p, creditRating: { ...p.creditRating, validity: e.target.value } }))} /></div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#4C1D95]">15. IIRR</h2>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls}>Quantitative Score</label><input className={inputCls} value={memo.iirr.quantitativeScore} onChange={(e) => onChange((p) => ({ ...p, iirr: { ...p.iirr, quantitativeScore: e.target.value } }))} /></div>
                <div><label className={labelCls}>Qualitative Score</label><input className={inputCls} value={memo.iirr.qualitativeScore} onChange={(e) => onChange((p) => ({ ...p, iirr: { ...p.iirr, qualitativeScore: e.target.value } }))} /></div>
                <div><label className={labelCls}>Total Score</label><input className={inputCls} value={memo.iirr.totalScore} onChange={(e) => onChange((p) => ({ ...p, iirr: { ...p.iirr, totalScore: e.target.value } }))} /></div>
                <div><label className={labelCls}>Grade</label><input className={inputCls} value={memo.iirr.grade} onChange={(e) => onChange((p) => ({ ...p, iirr: { ...p.iirr, grade: e.target.value } }))} /></div>
                <div><label className={labelCls}>Financials Date</label><input className={inputCls} value={memo.iirr.financialsDate} onChange={(e) => onChange((p) => ({ ...p, iirr: { ...p.iirr, financialsDate: e.target.value } }))} /></div>
                <div><label className={labelCls}>Analysis Date</label><input className={inputCls} value={memo.iirr.analysisDate} onChange={(e) => onChange((p) => ({ ...p, iirr: { ...p.iirr, analysisDate: e.target.value } }))} /></div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB: NARRATIVES WITH PER-SECTION AI REGENERATION */}
      {activeTab === 'narratives' && (
        <div className="space-y-4">
          {([
            ['accountHistory', '1. Brief History of the A/C / Cause of Classification'],
            ['natureOfBusiness', '2. Nature of Business'],
            ['sourceOfRepayment', '9. Source of Repayment'],
            ['valuationReductionExplanation', '8. Note — Explanation of Valuation Reduction (if any)'],
            ['clientPrayer', "16. Contents of The Client's Prayer"],
            ['branchRecommendation', '17. Recommendation of The Branch'],
            ['branchVisitReport', '18. Branch Visit Report'],
            ['imrdObservation', '21. Observation and Recommendation of IM&RD'],
          ] as Array<[keyof typeof memo.narratives, string]>).map(([key, title]) => (
            <section key={key} className="glass-card rounded-2xl p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#4C1D95]">{title}</h3>
                <button
                  type="button"
                  onClick={() => onRegenerateSection(key, title)}
                  disabled={regeneratingKey === key}
                  className="crystal-btn crystal-btn-purple px-3 py-1.5 text-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${regeneratingKey === key ? 'animate-spin' : ''}`} />
                  <span>{regeneratingKey === key ? 'Regenerating...' : 'Regenerate Section'}</span>
                </button>
              </div>
              <textarea
                rows={4}
                className={`${inputCls} leading-relaxed`}
                value={memo.narratives[key]}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    narratives: { ...p.narratives, [key]: e.target.value },
                  }))
                }
              />
            </section>
          ))}
        </div>
      )}

      {/* TAB: TERMS & SIGNATORIES */}
      {activeTab === 'terms' && (
        <div className="space-y-6">
          <section className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#4C1D95]">
              23. Particulars of the Facility &amp; 24. Special Terms Rate
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className={labelCls}>Rate of Return (% p.a.)</label><input className={inputCls} value={memo.specialTermsRate} onChange={(e) => onChange((p) => ({ ...p, specialTermsRate: e.target.value }))} /></div>
              <div><label className={labelCls}>SAMD Circular Date (Clause i)</label><input className={inputCls} value={memo.samdCircularDate} onChange={(e) => onChange((p) => ({ ...p, samdCircularDate: e.target.value }))} /></div>
              <div><label className={labelCls}>Tenor</label><input className={inputCls} value={memo.facilityParticulars.tenor} onChange={(e) => onChange((p) => ({ ...p, facilityParticulars: { ...p.facilityParticulars, tenor: e.target.value } }))} /></div>
              <div><label className={labelCls}>Gestation (mention rent serviced or not)</label><input className={inputCls} value={memo.facilityParticulars.gestation} onChange={(e) => onChange((p) => ({ ...p, facilityParticulars: { ...p.facilityParticulars, gestation: e.target.value } }))} /></div>
              <div className="md:col-span-2"><label className={labelCls}>Repayment Method</label><input className={inputCls} value={memo.facilityParticulars.repaymentMethod} onChange={(e) => onChange((p) => ({ ...p, facilityParticulars: { ...p.facilityParticulars, repaymentMethod: e.target.value } }))} /></div>
            </div>
          </section>

          <section className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#4C1D95]">
              Page 8 Final Signatories &amp; Unit Label
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><label className={labelCls}>DMD &amp; CRO Name</label><input className={inputCls} value={memo.signatories.dmdName} onChange={(e) => onChange((p) => ({ ...p, signatories: { ...p.signatories, dmdName: e.target.value } }))} /></div>
              <div><label className={labelCls}>AMD &amp; COO Name</label><input className={inputCls} value={memo.signatories.amdName} onChange={(e) => onChange((p) => ({ ...p, signatories: { ...p.signatories, amdName: e.target.value } }))} /></div>
              <div><label className={labelCls}>Managing Director Name</label><input className={inputCls} value={memo.signatories.mdName} onChange={(e) => onChange((p) => ({ ...p, signatories: { ...p.signatories, mdName: e.target.value } }))} /></div>
              <div className="md:col-span-3"><label className={labelCls}>Division Unit Label (Above Signature Block)</label><input className={inputCls} value={memo.header.unitNameFooter} onChange={(e) => onChange((p) => ({ ...p, header: { ...p.header, unitNameFooter: e.target.value } }))} /></div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
