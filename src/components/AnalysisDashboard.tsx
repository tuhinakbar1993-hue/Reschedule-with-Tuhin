import React from 'react';
import { RefreshCw, AlertTriangle, CheckCircle2, FileSearch, ArrowRight } from 'lucide-react';
import {
  DOCUMENT_CATEGORIES,
  DocumentCategory,
  DiscrepancyItem,
  UploadedDocument,
} from '../types/memo';

interface AnalysisDashboardProps {
  documents: UploadedDocument[];
  discrepancies: DiscrepancyItem[];
  isAnalyzing: boolean;
  isSynthesizing: boolean;
  analysisError: string | null;
  onConfirmCategory: (docId: string, category: DocumentCategory) => void;
  onReExtractDoc: (docId: string) => Promise<void>;
  onSynthesizeMemo: () => Promise<void>;
  onGoToUpload: () => void;
  onGoToExtracted: () => void;
}

export const AnalysisDashboard: React.FC<AnalysisDashboardProps> = ({
  documents,
  discrepancies,
  isAnalyzing,
  isSynthesizing,
  analysisError,
  onConfirmCategory,
  onReExtractDoc,
  onSynthesizeMemo,
  onGoToUpload,
  onGoToExtracted,
}) => {
  if (documents.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <div className="w-12 h-12 rounded-xl bg-[#F4F6F9] flex items-center justify-center mx-auto mb-3">
          <FileSearch className="w-6 h-6 text-[#0F1F38]" />
        </div>
        <h2 className="font-serif text-xl font-semibold text-[#0F1F38]">
          No Documents Uploaded Yet
        </h2>
        <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
          Upload customer outstanding reports, performance reports, CIB reports, valuation reports,
          financials, or branch proposals to begin automated scrutiny.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F1F38] hover:bg-[#1a3154] text-white text-sm font-medium cursor-pointer"
        >
          <span>Go to Upload Documents</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#0F1F38] tracking-tight">
            Document Scrutiny &amp; Analysis
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review AI-detected document categories, extracted customer/account records, key
            financial findings, and unreadable items before synthesizing the eight-page memo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGoToExtracted}
            className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-[#0F1F38] whitespace-nowrap cursor-pointer"
          >
            View Extracted Data
          </button>
          <button
            type="button"
            onClick={onSynthesizeMemo}
            disabled={isSynthesizing || isAnalyzing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#005B4A] hover:bg-[#004538] disabled:bg-slate-300 text-white text-sm font-semibold whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            {isSynthesizing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Synthesizing Memo...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Synthesize Full 8-Page Memo</span>
              </>
            )}
          </button>
        </div>
      </div>

      {analysisError && (
        <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-900 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{analysisError}</span>
        </div>
      )}

      {/* Conflicting info banner */}
      {discrepancies.filter((d) => !d.resolved).length > 0 && (
        <div className="p-4 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
            <span>
              <strong>{discrepancies.filter((d) => !d.resolved).length} discrepancy item(s)</strong>{' '}
              identified across uploaded documents. Review both values and sources before final
              export.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToExtracted}
            className="text-xs font-semibold text-amber-900 underline whitespace-nowrap cursor-pointer"
          >
            Inspect Discrepancies
          </button>
        </div>
      )}

      {/* Per-document analysis cards */}
      <div className="space-y-4">
        {documents.map((doc) => {
          const activeCategory =
            doc.confirmedCategory || doc.detectedCategory || doc.userCategory || 'Unclassified / Needs Confirmation';
          const needsConfirm =
            doc.needsCategoryConfirmation ||
            (doc.confidence !== undefined && doc.confidence < 75) ||
            activeCategory === 'Unclassified / Needs Confirmation';

          return (
            <div
              key={doc.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="min-w-0 space-y-1">
                  <h3 className="text-base font-semibold text-[#0F1F38] break-all">{doc.name}</h3>
                  <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>
                      Status:{' '}
                      <strong
                        className={
                          doc.status === 'analyzed'
                            ? 'text-[#005B4A]'
                            : doc.status === 'error'
                              ? 'text-red-700'
                              : 'text-slate-700'
                        }
                      >
                        {doc.status === 'analyzed'
                          ? 'Extracted'
                          : doc.status === 'analyzing'
                            ? 'Analyzing...'
                            : doc.status === 'error'
                              ? 'Failed'
                              : 'Ready to Analyze'}
                      </strong>
                    </span>
                    {doc.confidence !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Confidence: {Math.round(doc.confidence)}%</span>
                      </>
                    )}
                    {doc.documentDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Report Date: {doc.documentDate}</span>
                      </>
                    )}
                    {doc.currencyUnitDetected && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Unit: {doc.currencyUnitDetected}</span>
                      </>
                    )}
                    {doc.pageCountDetected && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Pages: {doc.pageCountDetected}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label={`Category for ${doc.name}`}
                    value={activeCategory}
                    onChange={(e) =>
                      onConfirmCategory(doc.id, e.target.value as DocumentCategory)
                    }
                    className={`px-3 py-2 rounded-lg border text-xs font-medium bg-white cursor-pointer ${
                      needsConfirm
                        ? 'border-amber-400 text-amber-900 bg-amber-50'
                        : 'border-slate-300 text-[#0F1F38]'
                    }`}
                  >
                    {DOCUMENT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortTitle}
                      </option>
                    ))}
                    <option value="Unclassified / Needs Confirmation">
                      Unclassified / Needs Confirmation
                    </option>
                  </select>

                  <button
                    type="button"
                    onClick={() => onReExtractDoc(doc.id)}
                    disabled={isAnalyzing || doc.status === 'analyzing'}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-[#0F1F38] cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${doc.status === 'analyzing' ? 'animate-spin' : ''}`}
                    />
                    <span>Re-extract</span>
                  </button>
                </div>
              </div>

              {needsConfirm && doc.status === 'analyzed' && (
                <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Please confirm the document category in the dropdown above.</span>
                </div>
              )}

              {doc.summary && (
                <p className="text-sm text-slate-700 leading-relaxed">{doc.summary}</p>
              )}

              {(doc.customerName || (doc.accountNumbers && doc.accountNumbers.length > 0) || doc.branchName) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 text-xs">
                  <div>
                    <span className="text-slate-400 block">Identified Customer</span>
                    <span className="font-medium text-[#0F1F38]">
                      {doc.customerName || 'Not identified'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Account Number(s)</span>
                    <span className="font-mono font-medium text-[#0F1F38]">
                      {doc.accountNumbers && doc.accountNumbers.length > 0
                        ? doc.accountNumbers.join(', ')
                        : 'Not identified'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Branch</span>
                    <span className="font-medium text-[#0F1F38]">
                      {doc.branchName || 'Not identified'}
                    </span>
                  </div>
                </div>
              )}

              {doc.keyFinancialFindings && doc.keyFinancialFindings.length > 0 && (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8FAFC] text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">Extracted Item</th>
                        <th className="text-right px-3 py-2 font-semibold">Value (Raw)</th>
                        <th className="text-left px-3 py-2 font-semibold">Source Field</th>
                        <th className="text-left px-3 py-2 font-semibold">Total Type</th>
                        <th className="text-left px-3 py-2 font-semibold">Page</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {doc.keyFinancialFindings.map((f, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-medium text-[#111E32]">{f.label}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-[#0F1F38]">
                            {f.value}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{f.sourceField || '—'}</td>
                          <td className="px-3 py-2 text-slate-600">{f.totalType || '—'}</td>
                          <td className="px-3 py-2 text-slate-500">{f.pageRef || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {doc.missingOrUnreadable && doc.missingOrUnreadable.length > 0 && (
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
                  <span className="font-semibold text-slate-800 block mb-1">
                    Missing / Unreadable Notes:
                  </span>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {doc.missingOrUnreadable.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
