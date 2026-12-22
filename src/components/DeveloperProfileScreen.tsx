import React, { useRef } from 'react';
import { ArrowRight, Upload, Trash2, Building2, GraduationCap, ShieldCheck } from 'lucide-react';

interface DeveloperProfileScreenProps {
  developerPhoto: string | null;
  onUploadPhoto: (dataUrl: string) => void;
  onRemovePhoto: () => void;
  onStart?: () => void;
  isEmbedded?: boolean;
}

export const DeveloperProfileScreen: React.FC<DeveloperProfileScreenProps> = ({
  developerPhoto,
  onUploadPhoto,
  onRemovePhoto,
  onStart,
  isEmbedded = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className={
        isEmbedded
          ? 'w-full'
          : 'min-h-screen w-full bg-[#0A1526] text-white flex flex-col justify-between relative overflow-x-hidden'
      }
    >
      {!isEmbedded && (
        <header className="w-full max-w-[1240px] mx-auto px-6 md:px-10 py-6 flex items-center justify-between gap-8 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/extracted/sib_logo.jpg"
              alt="Sammilito Islami Bank PLC Logo"
              className="h-10 w-auto rounded bg-white p-0.5 shrink-0 object-contain"
              referrerPolicy="no-referrer"
            />
            <span className="font-serif text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
              SIB Rescheduling Memo Studio
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
            <span className="whitespace-nowrap shrink-0">Union Bank Unit</span>
            <span aria-hidden="true" className="text-white/25">·</span>
            <span className="whitespace-nowrap shrink-0">Special Asset Management Division</span>
            <span aria-hidden="true" className="text-white/25">·</span>
            <span className="whitespace-nowrap shrink-0">Head Office, Dhaka</span>
          </nav>
          {onStart && (
            <button
              onClick={onStart}
              className="px-4 py-2 rounded-lg bg-[#A8833A] hover:bg-[#b89246] text-[#0A1526] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Workspace
            </button>
          )}
        </header>
      )}

      <main
        className={
          isEmbedded
            ? 'max-w-[1040px] mx-auto'
            : 'flex-1 w-full max-w-[1240px] mx-auto px-6 md:px-10 py-10 md:py-14 flex items-center'
        }
      >
        <div
          className={`w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center ${
            isEmbedded
              ? 'bg-white border border-slate-200 rounded-xl p-8 md:p-10 text-[#111E32]'
              : ''
          }`}
        >
          {/* Left column: Application Title + Developer Identity */}
          <div className="lg:col-span-7 space-y-6">
            <div
              className={`text-xs font-medium tracking-[0.14em] uppercase ${
                isEmbedded ? 'text-[#005B4A]' : 'text-[#D6B87A]'
              }`}
            >
              Sammilito Islami Bank PLC · Loan Rescheduling Automation
            </div>

            <h1
              className={`font-serif font-semibold leading-[1.12] tracking-tight ${
                isEmbedded
                  ? 'text-3xl md:text-4xl text-[#0F1F38]'
                  : 'text-4xl md:text-[3.15rem] text-white'
              }`}
              style={{ textWrap: 'balance' }}
            >
              {isEmbedded
                ? 'About the Developer'
                : 'AI-Powered Loan Rescheduling Memo Generator'}
            </h1>

            <p
              className={`text-base leading-relaxed max-w-[60ch] ${
                isEmbedded ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              Scrutinize customer outstanding statements, performance reports, CIB reports, audited
              financials, valuation reports, and branch proposals collectively to complete and export
              the official editable eight-page Microsoft Word rescheduling memo.
            </p>

            {/* Exact Developer Details Card */}
            <div
              className={`rounded-xl p-6 border space-y-4 ${
                isEmbedded
                  ? 'bg-[#F8FAFC] border-slate-200'
                  : 'bg-[#10203A] border-white/12'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 border-b pb-3 border-current/10">
                <h2
                  className={`font-serif text-2xl font-semibold ${
                    isEmbedded ? 'text-[#0F1F38]' : 'text-white'
                  }`}
                >
                  Mohammad Towhidul Akbar Tuhin
                </h2>
                <span
                  className={`text-xs tracking-wide ${
                    isEmbedded ? 'text-slate-500' : 'text-[#D6B87A]'
                  }`}
                >
                  Developer &amp; Architect
                </span>
              </div>

              <div className="space-y-2.5 text-sm leading-relaxed">
                <div className="flex items-start gap-3">
                  <Building2
                    className={`w-4 h-4 mt-1 shrink-0 ${
                      isEmbedded ? 'text-[#005B4A]' : 'text-[#D6B87A]'
                    }`}
                  />
                  <div>
                    <p className={`font-medium ${isEmbedded ? 'text-[#111E32]' : 'text-white'}`}>
                      Officer, Sammilito Islami Bank PLC
                    </p>
                    <p className={isEmbedded ? 'text-slate-600' : 'text-slate-300'}>
                      (Transferee of Assets &amp; Liabilities of Union Bank PLC)
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <GraduationCap
                    className={`w-4 h-4 mt-1 shrink-0 ${
                      isEmbedded ? 'text-[#005B4A]' : 'text-[#D6B87A]'
                    }`}
                  />
                  <div className={isEmbedded ? 'text-slate-700' : 'text-slate-200'}>
                    <p>BBA, Heriot Watt University, UK</p>
                    <p>MBA, University of Chittagong</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              {!isEmbedded && onStart && (
                <button
                  onClick={onStart}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#A8833A] hover:bg-[#ba9345] text-[#0A1526] text-base font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B87A]"
                >
                  <span>Start Preparing Memo</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                  isEmbedded
                    ? 'border-slate-300 text-slate-700 hover:bg-slate-50'
                    : 'border-white/20 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>{developerPhoto ? 'Replace Developer Photo' : 'Upload Developer Photo'}</span>
              </button>

              {developerPhoto && (
                <button
                  type="button"
                  onClick={onRemovePhoto}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer ${
                    isEmbedded
                      ? 'text-red-700 hover:bg-red-50'
                      : 'text-red-300 hover:bg-white/5'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove</span>
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>

            {!isEmbedded && (
              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D6B87A]" />
                  Browser-based document processing
                </span>
                <span aria-hidden="true">·</span>
                <span>Exact 8-page A4 Word (.docx) export</span>
                <span aria-hidden="true">·</span>
                <span>Million BDT (4 decimals)</span>
              </div>
            )}
          </div>

          {/* Right column: Developer Portrait Frame (preserves exact original aspect ratio) */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div
              className={`w-full max-w-[380px] rounded-2xl p-3 border ${
                isEmbedded
                  ? 'bg-[#F4F6F9] border-slate-200'
                  : 'bg-[#10203A] border-[#A8833A]/40'
              }`}
            >
              {developerPhoto ? (
                <div className="w-full rounded-xl overflow-hidden bg-slate-900/5 flex items-center justify-center">
                  <img
                    src={developerPhoto}
                    alt="Mohammad Towhidul Akbar Tuhin"
                    className="w-full h-auto max-h-[460px] object-contain block"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`w-full aspect-[3/4] rounded-xl border border-dashed flex flex-col items-center justify-center p-8 text-center transition-colors cursor-pointer ${
                    isEmbedded
                      ? 'border-slate-300 bg-white hover:border-[#005B4A]'
                      : 'border-white/25 bg-[#0D1A30] hover:border-[#D6B87A]'
                  }`}
                >
                  <div
                    className={`w-24 h-24 rounded-full flex items-center justify-center font-serif text-3xl font-semibold tracking-wider mb-5 border ${
                      isEmbedded
                        ? 'bg-[#0F1F38] text-[#D6B87A] border-slate-300'
                        : 'bg-[#162B4D] text-[#D6B87A] border-[#A8833A]/50'
                    }`}
                  >
                    MT
                  </div>
                  <p
                    className={`font-serif text-lg font-semibold ${
                      isEmbedded ? 'text-[#0F1F38]' : 'text-white'
                    }`}
                  >
                    Mohammad Towhidul Akbar Tuhin
                  </p>
                  <p
                    className={`text-xs mt-1.5 max-w-[240px] leading-relaxed ${
                      isEmbedded ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    Click to attach the developer photograph (original aspect ratio is preserved without cropping or distortion).
                  </p>
                  <span
                    className={`mt-5 inline-flex items-center gap-1.5 text-xs font-semibold ${
                      isEmbedded ? 'text-[#005B4A]' : 'text-[#D6B87A]'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Select Photograph
                  </span>
                </button>
              )}
            </div>
            <p
              className={`mt-3 text-xs text-center ${
                isEmbedded ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              Sammilito Islami Bank PLC · Special Asset Management Division
            </p>
          </div>
        </div>
      </main>

      {!isEmbedded && (
        <footer className="w-full max-w-[1240px] mx-auto px-6 md:px-10 py-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>SIB Rescheduling Memo Studio · Prepared by Mohammad Towhidul Akbar Tuhin</span>
          <span>Supports PDF, DOCX, DOC, XLSX, XLS, JPG, JPEG &amp; PNG</span>
        </footer>
      )}
    </div>
  );
};
