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
  FolderPlus,
} from 'lucide-react';
import { DOCUMENT_CATEGORIES, DocumentCategory, UploadedDocument } from '../types/memo';
import { formatBytes, isSupportedFile } from '../lib/fileParser';
import { SampleDocxProfile } from '../lib/sampleTemplate';
import { SampleTemplateCard } from './SampleTemplateCard';

interface DocumentUploadPanelProps {
  documents: UploadedDocument[];
  isAnalyzing: boolean;
  sampleTemplate: SampleDocxProfile | null;
  onSetSampleTemplate: (profile: SampleDocxProfile | null) => void;
  onAddFiles: (files: File[], userCategory?: DocumentCategory) => Promise<void>;
  onRemoveDoc: (id: string) => void;
  onReplaceDoc: (id: string, file: File) => Promise<void>;
  onAnalyzeAll: () => Promise<void>;
  onGoToAnalysis: () => void;
}

export const DocumentUploadPanel: React.FC<DocumentUploadPanelProps> = ({
  documents,
  isAnalyzing,
  sampleTemplate,
  onSetSampleTemplate,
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
    if (ext === 'xlsx' || ext === 'xls') return <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />;
    if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') return <ImageIcon className="w-4 h-4 text-[#0284C7]" />;
    return <FileText className="w-4 h-4 text-[#DC2626]" />;
  };

  const otherCat = DOCUMENT_CATEGORIES.find((c) => c.id === 'Other Supporting Documents')!;
  const primaryCats = DOCUMENT_CATEGORIES.filter((c) => c.id !== 'Other Supporting Documents');
  const otherDocs = getDocsForCategory('Other Supporting Documents');

  return (
    <div className="space-y-7 pb-20 animate-fade-in-up">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#C026D3] bg-clip-text text-transparent tracking-tight">
            Upload Supporting Documents
          </h1>
          <p className="text-sm text-[#4C1D95]/80 mt-1 max-w-[68ch]">
            Upload any combination of the 12 core categories plus any additional records under{' '}
            <strong className="text-[#A21CAF]">Other Supporting Documents</strong>. Reschedule
            with Tuhin reads scanned pages, cross-references every file, and flags duplicates.
          </p>
        </div>

        <button
          type="button"
          onClick={onAnalyzeAll}
          disabled={documents.length === 0 || isAnalyzing}
          className="crystal-btn crystal-btn-primary px-5 py-2.5 text-sm whitespace-nowrap shrink-0"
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
        <div className="p-3.5 rounded-xl border border-red-300 bg-red-50/90 text-red-900 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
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
        className={`glass-card rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
          dragActive
            ? 'border-[#C026D3] bg-fuchsia-50/80 scale-[1.005]'
            : 'border-sky-400/60 bg-gradient-to-br from-sky-50/65 via-white/75 to-fuchsia-50/60 hover:border-[#7C3AED]/70'
        }`}
      >
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0284C7] via-[#7C3AED] to-[#C026D3] text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-purple-300/50">
          <FolderUp className="w-7 h-7" />
        </div>
        <h2 className="font-display text-lg font-bold text-[#4C1D95]">
          Upload All Available Documents at Once
        </h2>
        <p className="text-sm text-[#0369A1]/85 mt-1">
          Drag and drop multiple files here or browse from your device. Supported: PDF, DOCX, DOC,
          XLSX, XLS, JPG, JPEG, PNG.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => bulkInputRef.current?.click()}
            className="crystal-btn crystal-btn-sky px-5 py-2.5 text-sm"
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

      {/* Uploadable Sample Output Format (.docx) */}
      <SampleTemplateCard
        sampleTemplate={sampleTemplate}
        onSetTemplate={onSetSampleTemplate}
        compact
      />

      {/* Uploaded Queue */}
      {documents.length > 0 && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-fuchsia-200/70 flex items-center justify-between gap-4 bg-gradient-to-r from-sky-50/80 via-fuchsia-50/70 to-green-50/65">
            <h3 className="font-display text-sm font-bold text-[#4C1D95]">
              Uploaded Files ({documents.length})
            </h3>
            <span className="text-xs font-medium text-[#15803D] tabular-nums">
              {documents.filter((d) => d.status === 'analyzed').length} analyzed ·{' '}
              <span className="text-[#B91C1C]">
                {documents.filter((d) => d.isDuplicateOf).length} duplicate alert(s)
              </span>
            </span>
          </div>
          {isAnalyzing && (
            <div className="px-5 py-2 border-b border-fuchsia-200/50 bg-sky-50/50">
              <div className="progress-track">
                <div className="progress-fill w-3/4" />
              </div>
            </div>
          )}
          <div className="divide-y divide-fuchsia-100/80">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-fuchsia-50/35 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 shrink-0">{getFileIcon(doc.extension)}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#3B0764] truncate">{doc.name}</p>
                    <p className="text-xs text-[#5B21B6]/70 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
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
                          <span className="text-[#A21CAF] font-semibold">Processing...</span>
                        </>
                      )}
                      {doc.status === 'analyzed' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#15803D] font-semibold">Extracted</span>
                        </>
                      )}
                      {doc.status === 'error' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#DC2626] font-semibold">Error</span>
                        </>
                      )}
                    </p>
                    {doc.isDuplicateOf && (
                      <p className="text-xs text-red-700 mt-1 flex items-center gap-1">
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
                    className="crystal-btn crystal-btn-ghost p-2 rounded-lg"
                    title="Preview document"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => replaceInputRefs.current[doc.id]?.click()}
                    className="crystal-btn crystal-btn-ghost p-2 rounded-lg"
                    title="Replace file"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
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
                    className="crystal-btn crystal-btn-red p-2 rounded-lg"
                    title="Delete file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prominent "Other Supporting Documents" Card */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setActiveCategoryDrop(otherCat.id);
        }}
        onDragLeave={() => setActiveCategoryDrop(null)}
        onDrop={(e) => {
          e.preventDefault();
          setActiveCategoryDrop(null);
          void handleBulkFiles(e.dataTransfer.files, otherCat.id);
        }}
        className={`glass-card rounded-2xl p-6 border-2 border-dashed transition-all ${
          activeCategoryDrop === otherCat.id
            ? 'border-[#DC2626] bg-red-50/75'
            : 'border-fuchsia-400/60 bg-gradient-to-br from-fuchsia-50/75 via-purple-50/65 to-green-50/65'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#C026D3] via-[#7C3AED] to-[#16A34A] text-white flex items-center justify-center shrink-0 shadow-md">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#4C1D95]">
                Other Supporting Documents
              </h2>
              <p className="text-xs md:text-sm text-[#5B21B6]/80 mt-0.5 max-w-[66ch]">
                {otherCat.hint}. Our AI automatically categorizes these files, maps relevant facts
                into the right memo sections, cross-checks them against primary reports, and flags
                any conflicts without overwriting verified numbers.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => categoryInputRefs.current[otherCat.id]?.click()}
            className="crystal-btn crystal-btn-orchid px-5 py-2.5 text-sm whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Additional Files</span>
          </button>
          <input
            ref={(el) => {
              categoryInputRefs.current[otherCat.id] = el;
            }}
            type="file"
            multiple
            accept=".pdf,.docx,.doc,.xlsx,.xls,.jpg,.jpeg,.png"
            onChange={(e) => {
              void handleBulkFiles(e.target.files, otherCat.id);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>

        {otherDocs.length > 0 && (
          <ul className="mt-4 pt-3 border-t border-fuchsia-200/70 grid grid-cols-1 md:grid-cols-2 gap-2">
            {otherDocs.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-2 text-xs bg-white/85 rounded-lg px-3 py-2 border border-fuchsia-200/70"
              >
                <span className="truncate font-semibold text-[#4C1D95]">{d.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveDoc(d.id)}
                  className="text-[#DC2626] hover:text-[#991B1B] cursor-pointer shrink-0"
                  title="Remove"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 12 Core Category Upload Cards */}
      <div>
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-[#4C1D95]">
            Standard Document Categories (Optional)
          </h2>
          <span className="text-xs font-semibold text-[#15803D] tabular-nums">
            {primaryCats.filter((c) => getDocsForCategory(c.id).length > 0).length} of 12 attached
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {primaryCats.map((cat, idx) => {
            const catDocs = getDocsForCategory(cat.id);
            const isOver = activeCategoryDrop === cat.id;
            const accents = [
              'border-t-[#0284C7]',
              'border-t-[#16A34A]',
              'border-t-[#7C3AED]',
              'border-t-[#C026D3]',
              'border-t-[#DC2626]',
            ];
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
                className={`glass-card rounded-2xl border-t-4 ${accents[idx % accents.length]} p-4 flex flex-col justify-between gap-3 transition-all ${
                  isOver
                    ? 'border-[#C026D3] bg-fuchsia-50/80 scale-[1.01]'
                    : catDocs.length > 0
                      ? 'bg-green-50/60 border-green-300/70'
                      : 'hover:bg-white/90'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-[#A21CAF] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className={`text-xs tabular-nums ${catDocs.length > 0 ? 'text-[#15803D] font-semibold' : 'text-[#0369A1]/65'}`}>
                      {catDocs.length > 0 ? `${catDocs.length} attached` : 'Optional'}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#4C1D95] mt-1 leading-snug">
                    {cat.shortTitle}
                  </h3>
                  <p className="text-xs text-[#5B21B6]/75 mt-1 leading-relaxed">{cat.hint}</p>

                  {catDocs.length > 0 && (
                    <ul className="mt-3 space-y-1.5 border-t border-fuchsia-200/60 pt-2.5">
                      {catDocs.map((d) => (
                        <li
                          key={d.id}
                          className="flex items-center justify-between gap-2 text-xs text-[#0369A1]"
                        >
                          <span className="truncate font-semibold">{d.name}</span>
                          <button
                            type="button"
                            onClick={() => onRemoveDoc(d.id)}
                            className="text-[#DC2626] hover:text-[#991B1B] cursor-pointer shrink-0"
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
                    className="crystal-btn crystal-btn-ghost w-full py-2 px-3 text-xs"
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

      {/* Preview Modal (Light Frosted Backdrop) */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 modal-backdrop-light flex items-center justify-center p-4 animate-fade-in-up">
          <div className="bg-white/95 rounded-2xl border border-fuchsia-300/70 max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl shadow-purple-300/40">
            <div className="px-5 py-4 border-b border-fuchsia-200 flex items-center justify-between gap-4 bg-gradient-to-r from-sky-50 via-fuchsia-50 to-green-50">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-[#4C1D95] truncate">
                  {previewDoc.name}
                </h3>
                <p className="text-xs text-[#0369A1] mt-0.5">
                  {previewDoc.extension.toUpperCase()} · {formatBytes(previewDoc.size)}
                  {previewDoc.sheetNames ? ` · Sheets: ${previewDoc.sheetNames.join(', ')}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="crystal-btn crystal-btn-red p-2 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-auto flex-1 bg-gradient-to-br from-sky-50/40 via-white to-fuchsia-50/35">
              {previewDoc.previewDataUrl ? (
                <img
                  src={previewDoc.previewDataUrl}
                  alt={previewDoc.name}
                  className="max-w-full mx-auto h-auto rounded-lg border border-fuchsia-200 bg-white"
                  referrerPolicy="no-referrer"
                />
              ) : previewDoc.extension === 'pdf' && previewDoc.base64Data ? (
                <iframe
                  title={previewDoc.name}
                  src={`data:application/pdf;base64,${previewDoc.base64Data}`}
                  className="w-full h-[65vh] rounded-lg border border-fuchsia-200 bg-white"
                />
              ) : previewDoc.extractedText ? (
                <pre className="text-xs font-mono whitespace-pre-wrap text-[#3B0764] bg-white p-4 rounded-lg border border-fuchsia-200 overflow-x-auto leading-relaxed">
                  {previewDoc.extractedText.slice(0, 40000)}
                </pre>
              ) : (
                <p className="text-sm text-[#6D28D9]/80 text-center py-12">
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
