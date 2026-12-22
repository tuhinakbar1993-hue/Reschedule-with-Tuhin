import React, { useRef } from 'react';
import { ArrowRight, Upload, RotateCcw, Building2, GraduationCap, ShieldCheck } from 'lucide-react';

interface DeveloperProfileScreenProps {
  developerPhoto: string;
  hasCustomPhoto: boolean;
  onUploadPhoto: (dataUrl: string) => void;
  onResetPhoto: () => void;
  onStart?: () => void;
  isEmbedded?: boolean;
}

export const DeveloperProfileScreen: React.FC<DeveloperProfileScreenProps> = ({
  developerPhoto,
  hasCustomPhoto,
  onUploadPhoto,
  onResetPhoto,
  onStart,
  isEmbedded = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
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
          ? 'w-full pb-20 animate-fade-in-up'
          : 'min-h-screen w-full bg-dark-banking text-white flex flex-col justify-between relative overflow-x-hidden'
      }
    >
      {/* Subtle animated abstract Aurora Orbs (Blue / Purple / Red only) */}
      {!isEmbedded && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <div className="aurora-orb-blue absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full" />
          <div className="aurora-orb-purple absolute top-1/4 -right-28 w-[520px] h-[520px] rounded-full" />
          <div className="aurora-orb-red absolute -bottom-32 left-1/3 w-[440px] h-[440px] rounded-full" />
        </div>
      )}

      {!isEmbedded && (
        <header className="relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 py-6 flex items-center justify-between gap-8 border-b border-purple-200/15">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/extracted/sib_logo.jpg"
              alt="Sammilito Islami Bank PLC Logo"
              className="h-10 w-auto rounded-lg bg-white p-0.5 shrink-0 object-contain shadow-md"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight bg-gradient-to-r from-blue-200 via-purple-200 to-red-200 bg-clip-text text-transparent whitespace-nowrap shrink-0">
              Reschedule with Tuhin
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-blue-100/80">
            <span className="whitespace-nowrap shrink-0">Union Bank Unit</span>
            <span aria-hidden="true" className="text-purple-300/40">·</span>
            <span className="whitespace-nowrap shrink-0">Special Asset Management Division</span>
            <span aria-hidden="true" className="text-purple-300/40">·</span>
            <span className="whitespace-nowrap shrink-0">Head Office, Dhaka</span>
          </nav>
          {onStart && (
            <button
              onClick={onStart}
              className="crystal-btn crystal-btn-primary px-4 py-2 text-sm whitespace-nowrap shrink-0"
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
            : 'relative z-10 flex-1 w-full max-w-[1260px] mx-auto px-6 md:px-10 py-10 md:py-14 pb-24 flex items-center'
        }
      >
        <div
          className={`w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center ${
            isEmbedded ? 'glass-card rounded-2xl p-8 md:p-10 text-[#131B3A]' : ''
          }`}
        >
          {/* Left column: Application Title + Exact Developer Identity */}
          <div className="lg:col-span-7 space-y-6 animate-fade-in-up">
            <div
              className={`text-xs font-semibold tracking-[0.16em] uppercase ${
                isEmbedded ? 'text-purple-700' : 'text-purple-200'
              }`}
            >
              Sammilito Islami Bank PLC · Loan Rescheduling Automation
            </div>

            <h1
              className={`font-display font-bold leading-[1.08] tracking-tight ${
                isEmbedded
                  ? 'text-3xl md:text-4xl bg-gradient-to-r from-[#1E3A8A] via-[#6D28D9] to-[#DC2626] bg-clip-text text-transparent'
                  : 'text-4xl md:text-[3.35rem] text-white'
              }`}
              style={{ textWrap: 'balance' }}
            >
              Reschedule with Tuhin
            </h1>

            <p
              className={`text-base leading-relaxed max-w-[60ch] ${
                isEmbedded ? 'text-blue-950/80' : 'text-blue-100/85'
              }`}
            >
              Intelligently scrutinize customer outstanding statements, performance reports, CIB
              reports, audited financials, valuation reports, branch proposals, and any additional
              supporting records to generate the complete editable Word (.docx) rescheduling memo.
            </p>

            {/* Exact Developer Details Panel */}
            <div
              className={`rounded-2xl p-6 space-y-4 ${
                isEmbedded
                  ? 'bg-gradient-to-br from-blue-50/80 via-purple-50/75 to-red-50/60 border border-purple-300/35'
                  : 'glass-panel-dark'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 border-b pb-3 border-current/15">
                <h2
                  className={`font-display text-2xl font-bold ${
                    isEmbedded ? 'text-[#1E3A8A]' : 'text-white'
                  }`}
                >
                  Mohammad Towhidul Akbar Tuhin
                </h2>
                <span
                  className={`text-xs font-semibold tracking-wide ${
                    isEmbedded ? 'text-red-700' : 'text-red-200'
                  }`}
                >
                  Developer &amp; Architect
                </span>
              </div>

              <div className="space-y-2.5 text-sm leading-relaxed">
                <div className="flex items-start gap-3">
                  <Building2
                    className={`w-4 h-4 mt-1 shrink-0 ${
                      isEmbedded ? 'text-blue-700' : 'text-blue-300'
                    }`}
                  />
                  <div>
                    <p className={`font-semibold ${isEmbedded ? 'text-[#1E3A8A]' : 'text-white'}`}>
                      Officer, Sammilito Islami Bank PLC
                    </p>
                    <p className={isEmbedded ? 'text-blue-950/75' : 'text-blue-100/80'}>
                      (Transferee of Assets &amp; Liabilities of Union Bank PLC)
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <GraduationCap
                    className={`w-4 h-4 mt-1 shrink-0 ${
                      isEmbedded ? 'text-purple-700' : 'text-purple-300'
                    }`}
                  />
                  <div className={isEmbedded ? 'text-purple-950/85' : 'text-purple-100/90'}>
                    <p>BBA, Heriot Watt University, UK</p>
                    <p>MBA, University of Chittagong</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Crystal Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              {!isEmbedded && onStart && (
                <button
                  onClick={onStart}
                  className="crystal-btn crystal-btn-primary px-7 py-3.5 text-base"
                >
                  <span>Start Preparing Memo</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`crystal-btn px-4 py-2.5 text-sm ${
                  isEmbedded ? 'crystal-btn-ghost' : 'crystal-btn-dark-ghost'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Replace Developer Photo</span>
              </button>

              {hasCustomPhoto && (
                <button
                  type="button"
                  onClick={onResetPhoto}
                  className={`crystal-btn px-3.5 py-2.5 text-sm ${
                    isEmbedded ? 'crystal-btn-red' : 'crystal-btn-dark-ghost'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restore Default Photo</span>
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
              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-blue-100/75">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-300" />
                  Browser-based processing
                </span>
                <span aria-hidden="true">·</span>
                <span>Dynamic Sample DOCX support</span>
                <span aria-hidden="true">·</span>
                <span>Million BDT (4 decimals)</span>
              </div>
            )}
          </div>

          {/* Right column: Developer Portrait Frame (natural aspect ratio strictly preserved) */}
          <div className="lg:col-span-5 flex flex-col items-center animate-float-gentle">
            <div
              className={`w-full max-w-[360px] rounded-3xl p-3.5 ${
                isEmbedded
                  ? 'bg-gradient-to-br from-blue-600/20 via-purple-600/20 to-red-600/20 border border-purple-400/35 shadow-xl'
                  : 'glass-panel-dark'
              }`}
            >
              <div className="w-full rounded-2xl overflow-hidden bg-white flex items-center justify-center shadow-inner">
                <img
                  src={developerPhoto}
                  alt="Mohammad Towhidul Akbar Tuhin"
                  className="w-full h-auto max-h-[460px] object-contain block"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <p
              className={`mt-3 text-xs text-center ${
                isEmbedded ? 'text-purple-900/75' : 'text-blue-100/80'
              }`}
            >
              Mohammad Towhidul Akbar Tuhin · Reschedule with Tuhin
            </p>
          </div>
        </div>
      </main>

      {!isEmbedded && (
        <footer className="relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 py-5 border-t border-purple-200/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-blue-100/70">
          <span>Reschedule with Tuhin · Developed by Mohammad Towhidul Akbar Tuhin</span>
          <span>Supports PDF, DOCX, DOC, XLSX, XLS, JPG, JPEG &amp; PNG</span>
        </footer>
      )}
    </div>
  );
};
