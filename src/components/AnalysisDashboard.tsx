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
      <div className="glass-card rounded-2xl p-12 text-center animate-fade-in-up">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 via-purple-600 to-red-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg">
          <FileSearch className="w-7 h-7" />
        </div>
        <h2 className="font-display text-xl font-bold text-[#1E3A8A]">
          No Documents Uploaded Yet
        </h2>
        <p className="text-sm text-blue-950/75 mt-1.5 max-w-md mx-auto">
          Upload customer outstanding reports, performance reports, CIB reports, valuation reports,
          financials, branch proposals, or other supporting documents to begin scrutiny.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="crystal-btn crystal-btn-primary mt-5 px-5 py-2.5 text-sm"
        >
          <span>Go to Upload Documents</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 animate-fade-in-up">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold bg-gradient-to-r from-[#1E3A8A] via-[#6D28D9] to-[#DC2626] bg-clip-text text-transparent tracking-tight">
            AI Document Scrutiny &amp; Analysis
          </h1>
          <p className="text-sm text-blue-950/75 mt-1">
            Review AI-detected document categories (including Other Supporting Documents), extracted
            account records, multi-section relevance, and unreadable items before synthesis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGoToExtracted}
            className="crystal-btn crystal-btn-ghost px-4 py-2.5 text-sm whitespace-nowrap"
          >
            View Extracted Data
          </button>
          <button
            type="button"
            onClick={onSynthesizeMemo}
            disabled={isSynthesizing || isAnalyzing}
            className="crystal-btn crystal-btn-primary px-5 py-2.5 text-sm whitespace-nowrap"
          >
            {isSynthesizing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Synthesizing Memo...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Synthesize Full Memo</span>
              </>
            )}
          </button>
        </div>
      </div>

      {(isAnalyzing || isSynthesizing) && (
        <div className="glass-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#1E3A8A]">
            <span>
              {isAnalyzing
                ? 'Scrutinizing uploaded documents and extracting structured tables...'
                : 'Cross-referencing all documents and building memo sections...'}
            </span>
            <span className="text-purple-700">In progress</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill w-4/5" />
          </div>
        </div>
      )}

      {analysisError && (
        <div className="p-4 rounded-xl border border-red-300 bg-red-50/95 text-red-900 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <span>{analysisError}</span>
        </div>
      )}

      {discrepancies.filter((d) => !d.resolved).length > 0 && (
        <div className="p-4 rounded-xl border border-red-300 bg-gradient-to-r from-red-50/90 to-purple-50/80 text-red-950 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
            <span>
              <strong>{discrepancies.filter((d) => !d.resolved).length} discrepancy item(s)</strong>{' '}
              identified across uploaded documents. Review both values and sources before final
              export.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToExtracted}
            className="text-xs font-bold text-red-700 underline whitespace-nowrap cursor-pointer"
          >
            Inspect Discrepancies
          </button>
        </div>
      )}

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
              className="glass-card rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-purple-100 pb-4">
                <div className="min-w-0 space-y-1">
                  <h3 className="font-display text-base font-bold text-[#1E3A8A] break-all">
                    {doc.name}
                  </h3>
                  <p className="text-xs text-blue-950/70 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>
                      Status:{' '}
                      <strong
                        className={
                          doc.status === 'analyzed'
                            ? 'text-blue-700'
                            : doc.status === 'error'
                              ? 'text-red-700'
                              : 'text-purple-700'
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
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold bg-white/90 cursor-pointer ${
                      needsConfirm
                        ? 'border-red-400 text-red-900 bg-red-50'
                        : 'border-purple-300 text-[#1E3A8A]'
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
                    className="crystal-btn crystal-btn-ghost px-3 py-2 text-xs"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${doc.status === 'analyzing' ? 'animate-spin' : ''}`}
                    />
                    <span>Re-extract</span>
                  </button>
                </div>
              </div>

              {needsConfirm && doc.status === 'analyzed' && (
                <div className="text-xs text-red-900 bg-red-50/90 border border-red-200 rounded-xl px-3 py-2 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-600" />
                  <span>Please confirm the document category in the dropdown above.</span>
                </div>
              )}

              {doc.summary && (
                <p className="text-sm text-blue-950/85 leading-relaxed">{doc.summary}</p>
              )}

              {doc.multiSectionRelevance && doc.multiSectionRelevance.length > 0 && (
                <div className="text-xs text-purple-900">
                  <span className="font-semibold">Relevant Memo Sections: </span>
                  <span>{doc.multiSectionRelevance.join(' · ')}</span>
                </div>
              )}

              {(doc.customerName || (doc.accountNumbers && doc.accountNumbers.length > 0) || doc.branchName) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 text-xs">
                  <div>
                    <span className="text-purple-700/75 block">Identified Customer</span>
                    <span className="font-semibold text-[#1E3A8A]">
                      {doc.customerName || 'Not identified'}
                    </span>
                  </div>
                  <div>
                    <span className="text-purple-700/75 block">Account Number(s)</span>
                    <span className="font-mono font-semibold text-[#1E3A8A]">
                      {doc.accountNumbers && doc.accountNumbers.length > 0
                        ? doc.accountNumbers.join(', ')
                        : 'Not identified'}
                    </span>
                  </div>
                  <div>
                    <span className="text-purple-700/75 block">Branch</span>
                    <span className="font-semibold text-[#1E3A8A]">
                      {doc.branchName || 'Not identified'}
                    </span>
                  </div>
                </div>
              )}

              {doc.keyFinancialFindings && doc.keyFinancialFindings.length > 0 && (
                <div className="overflow-x-auto border border-purple-200/70 rounded-xl bg-white/75">
                  <table className="w-full text-xs">
                    <thead className="bg-gradient-to-r from-blue-50 via-purple-50 to-red-50 text-[#1E3A8A] border-b border-purple-200/70">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">Extracted Item</th>
                        <th className="text-right px-3 py-2 font-semibold">Value (Raw)</th>
                        <th className="text-left px-3 py-2 font-semibold">Source Field</th>
                        <th className="text-left px-3 py-2 font-semibold">Total Type</th>
                        <th className="text-left px-3 py-2 font-semibold">Page</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-purple-100/70">
                      {doc.keyFinancialFindings.map((f, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-medium text-[#131B3A]">{f.label}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-blue-900">
                            {f.value}
                          </td>
                          <td className="px-3 py-2 text-purple-900/80">{f.sourceField || '—'}</td>
                          <td className="px-3 py-2 text-blue-950/75">{f.totalType || '—'}</td>
                          <td className="px-3 py-2 text-purple-700/75">{f.pageRef || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {doc.missingOrUnreadable && doc.missingOrUnreadable.length > 0 && (
                <div className="text-xs text-red-950/85 bg-red-50/70 border border-red-200/80 rounded-xl px-3.5 py-2.5">
                  <span className="font-semibold text-red-800 block mb-1">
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
