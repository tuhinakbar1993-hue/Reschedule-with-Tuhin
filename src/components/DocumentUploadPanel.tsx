import React, { useRef, useState } from 'react';
import {
  Upload,
  FileText,
  Trash2,
  Eye,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  X,
  FolderUp,
  FileSpreadsheet,
  Image as ImageIcon,
} from 'lucide-react';
import { DOCUMENT_CATEGORIES, DocumentCategory, UploadedDocument } from '../types/memo';
import { formatBytes, isSupportedFile } from '../lib/fileParser';

interface DocumentUploadPanelProps {
  documents: UploadedDocument[];
  isAnalyzing: boolean;
  onAddFiles: (files: File[], userCategory?: DocumentCategory) => Promise<void>;
  onRemoveDoc: (id: string) => void;
  onReplaceDoc: (id: string, file: File) => Promise<void>;
  onAnalyzeAll: () => Promise<void>;
  onGoToAnalysis: () => void;
}

export const DocumentUploadPanel: React.FC<DocumentUploadPanelProps> = ({
  documents,
  isAnalyzing,
  onAddFiles,
  onRemoveDoc,
  onReplaceDoc,
  onAnalyzeAll,
}) => {
  const bulkInputRef = useRef<HTMLInputElement>(null);
  const categoryInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const replaceInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [dragActive, setDragActive] = useState(false);
  const [activeCategoryDrop, setActiveCategoryDrop] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<UploadedDocument | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleBulkFiles = async (fileList: FileList | null, category?: DocumentCategory) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const arr = Array.from(fileList);
    const unsupported = arr.filter((f) => !isSupportedFile(f));
    const valid = arr.filter((f) => isSupportedFile(f));
    if (unsupported.length > 0) {
      setUploadError(
        `Unsupported format skipped: ${unsupported.map((f) => f.name).join(', ')}. Supported: PDF, DOCX, DOC, XLSX, XLS, JPG, JPEG, PNG.`
      );
    }
    if (valid.length > 0) {
      await onAddFiles(valid, category);
    }
  };

  const getDocsForCategory = (catId: DocumentCategory) =>
    documents.filter(
      (d) => (d.confirmedCategory || d.detectedCategory || d.userCategory) === catId
    );

  const getFileIcon = (ext: string) => {
    if (ext === 'xlsx' || ext === 'xls') return <FileSpreadsheet className="w-4 h-4 text-[#005B4A]" />;
    if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') return <ImageIcon className="w-4 h-4 text-[#1F3B68]" />;
    return <FileText className="w-4 h-4 text-[#0F1F38]" />;
  };

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#0F1F38] tracking-tight">
            Upload Supporting Documents
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-[68ch]">
            Upload any combination of the 12 document categories below—none are mandatory. The AI
            automatically identifies document types even when filenames are generic, reads scanned
            tables, and flags duplicate uploads.
          </p>
        </div>

        <button
          type="button"
          onClick={onAnalyzeAll}
          disabled={documents.length === 0 || isAnalyzing}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F1F38] hover:bg-[#1a3154] disabled:bg-slate-300 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {isAnalyzing ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Analyzing Documents...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Analyze &amp; Build Memo ({documents.length})</span>
            </>
          )}
        </button>
      </div>

      {uploadError && (
        <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="flex-1">{uploadError}</div>
          <button type="button" onClick={() => setUploadError(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bulk Drag-and-Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          void handleBulkFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl border border-dashed p-8 text-center transition-colors ${
          dragActive
            ? 'border-[#005B4A] bg-[#005B4A]/5'
            : 'border-slate-300 bg-white hover:border-[#0F1F38]/40'
        }`}
      >
        <div className="w-12 h-12 rounded-xl bg-[#F4F6F9] border border-slate-200 flex items-center justify-center mx-auto mb-3">
          <FolderUp className="w-6 h-6 text-[#0F1F38]" />
        </div>
        <h2 className="text-base font-semibold text-[#0F1F38]">
          Upload All Available Documents at Once
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Drag and drop multiple files here, or browse from your computer. Supported: PDF, DOCX, DOC,
          XLSX, XLS, JPG, JPEG, PNG.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => bulkInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#005B4A] hover:bg-[#004538] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Select Files</span>
          </button>
        </div>
        <input
          ref={bulkInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.doc,.xlsx,.xls,.jpg,.jpeg,.png"
          onChange={(e) => {
            void handleBulkFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>

      {/* Recently Uploaded Queue */}
      {documents.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
            <h3 className="text-sm font-semibold text-[#0F1F38]">
              Uploaded Files ({documents.length})
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {documents.filter((d) => d.status === 'analyzed').length} analyzed ·{' '}
              {documents.filter((d) => d.isDuplicateOf).length} duplicate alert(s)
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 shrink-0">{getFileIcon(doc.extension)}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111E32] truncate">{doc.name}</p>
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                      <span>{doc.extension.toUpperCase()}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatBytes(doc.size)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {doc.confirmedCategory ||
                          doc.detectedCategory ||
                          doc.userCategory ||
                          'Pending auto-categorization'}
                      </span>
                      {doc.status === 'analyzing' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#005B4A] font-medium">Processing...</span>
                        </>
                      )}
                      {doc.status === 'analyzed' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#005B4A] font-medium">Extracted</span>
                        </>
                      )}
                      {doc.status === 'error' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-red-700 font-medium">Error</span>
                        </>
                      )}
                    </p>
                    {doc.isDuplicateOf && (
                      <p className="text-xs text-amber-800 mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Duplicate content detected — matches &ldquo;{doc.isDuplicateOf}&rdquo;</span>
                      </p>
                    )}
                    {doc.errorMessage && (
                      <p className="text-xs text-red-700 mt-1">{doc.errorMessage}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="p-2 rounded-lg text-slate-600 hover:bg-slate-200/60 hover:text-[#0F1F38] transition-colors cursor-pointer"
                    title="Preview document"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => replaceInputRefs.current[doc.id]?.click()}
                    className="p-2 rounded-lg text-slate-600 hover:bg-slate-200/60 hover:text-[#0F1F38] transition-colors cursor-pointer"
                    title="Replace file"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <input
                    ref={(el) => {
                      replaceInputRefs.current[doc.id] = el;
                    }}
                    type="file"
                    accept=".pdf,.docx,.doc,.xlsx,.xls,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onReplaceDoc(doc.id, f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveDoc(doc.id)}
                    className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                    title="Delete file"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 12 Separate Labelled Category Upload Cards */}
      <div>
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="font-serif text-lg font-semibold text-[#0F1F38]">
            Document Categories (Optional)
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {DOCUMENT_CATEGORIES.filter((c) => getDocsForCategory(c.id).length > 0).length} of 12 categories attached
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {DOCUMENT_CATEGORIES.map((cat, idx) => {
            const catDocs = getDocsForCategory(cat.id);
            const isOver = activeCategoryDrop === cat.id;
            return (
              <div
                key={cat.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setActiveCategoryDrop(cat.id);
                }}
                onDragLeave={() => setActiveCategoryDrop(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setActiveCategoryDrop(null);
                  void handleBulkFiles(e.dataTransfer.files, cat.id);
                }}
                className={`rounded-xl border bg-white p-4 flex flex-col justify-between gap-3 transition-colors ${
                  isOver
                    ? 'border-[#005B4A] bg-[#005B4A]/5'
                    : catDocs.length > 0
                      ? 'border-[#005B4A]/40'
                      : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {catDocs.length > 0 ? `${catDocs.length} attached` : 'Optional'}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#0F1F38] mt-1 leading-snug">
                    {cat.shortTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{cat.hint}</p>

                  {catDocs.length > 0 && (
                    <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
                      {catDocs.map((d) => (
                        <li
                          key={d.id}
                          className="flex items-center justify-between gap-2 text-xs text-slate-700"
                        >
                          <span className="truncate font-medium">{d.name}</span>
                          <button
                            type="button"
                            onClick={() => onRemoveDoc(d.id)}
                            className="text-slate-400 hover:text-red-700 cursor-pointer shrink-0"
                            title="Remove"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => categoryInputRefs.current[cat.id]?.click()}
                    className="w-full py-2 px-3 rounded-lg border border-slate-200 hover:border-[#0F1F38] hover:bg-slate-50 text-xs font-medium text-[#0F1F38] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{catDocs.length > 0 ? 'Add / Replace File' : 'Upload Document'}</span>
                  </button>
                  <input
                    ref={(el) => {
                      categoryInputRefs.current[cat.id] = el;
                    }}
                    type="file"
                    multiple
                    accept=".pdf,.docx,.doc,.xlsx,.xls,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      void handleBulkFiles(e.target.files, cat.id);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-[#0A1526]/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-[#0F1F38] truncate">
                  {previewDoc.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {previewDoc.extension.toUpperCase()} · {formatBytes(previewDoc.size)}
                  {previewDoc.sheetNames ? ` · Sheets: ${previewDoc.sheetNames.join(', ')}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-auto flex-1 bg-[#F8FAFC]">
              {previewDoc.previewDataUrl ? (
                <img
                  src={previewDoc.previewDataUrl}
                  alt={previewDoc.name}
                  className="max-w-full mx-auto h-auto rounded border border-slate-200 bg-white"
                  referrerPolicy="no-referrer"
                />
              ) : previewDoc.extension === 'pdf' && previewDoc.base64Data ? (
                <iframe
                  title={previewDoc.name}
                  src={`data:application/pdf;base64,${previewDoc.base64Data}`}
                  className="w-full h-[65vh] rounded border border-slate-200 bg-white"
                />
              ) : previewDoc.extractedText ? (
                <pre className="text-xs font-mono whitespace-pre-wrap text-slate-800 bg-white p-4 rounded border border-slate-200 overflow-x-auto leading-relaxed">
                  {previewDoc.extractedText.slice(0, 40000)}
                </pre>
              ) : (
                <p className="text-sm text-slate-500 text-center py-12">
                  Binary preview is unavailable after session reload. Re-upload the original file to
                  preview or re-extract.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
