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
          ? 'w-full pb-24 animate-fade-in-up'
          : 'min-h-screen w-full bg-light-prism text-[#3B0764] flex flex-col justify-between relative overflow-x-hidden'
      }
    >
      {/* Subtle animated pastel Aurora Orbs (Sky Blue / Orchid / Purple / Green / Red) */}
      {!isEmbedded && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <div className="aurora-orb-sky absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full" />
          <div className="aurora-orb-orchid absolute top-1/4 -right-28 w-[520px] h-[520px] rounded-full" />
          <div className="aurora-orb-green absolute -bottom-28 right-1/4 w-[460px] h-[460px] rounded-full" />
          <div className="aurora-orb-red absolute -bottom-28 left-1/6 w-[400px] h-[400px] rounded-full" />
          <div className="aurora-orb-purple absolute top-1/2 left-1/3 w-[380px] h-[380px] rounded-full" />
        </div>
      )}

      {!isEmbedded && (
        <header className="relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 py-5 flex items-center justify-between gap-8 border-b border-fuchsia-300/35 bg-white/45 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/extracted/sib_logo.jpg"
              alt="Sammilito Islami Bank PLC Logo"
              className="h-10 w-auto rounded-lg bg-white p-0.5 shrink-0 object-contain shadow-sm ring-1 ring-fuchsia-200/70"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#C026D3] bg-clip-text text-transparent whitespace-nowrap shrink-0">
              Reschedule with Tuhin
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-[#0369A1] font-medium">
            <span className="whitespace-nowrap shrink-0">Union Bank Unit</span>
            <span aria-hidden="true" className="text-fuchsia-400">·</span>
            <span className="whitespace-nowrap shrink-0 text-[#6D28D9]">Special Asset Management Division</span>
            <span aria-hidden="true" className="text-fuchsia-400">·</span>
            <span className="whitespace-nowrap shrink-0 text-[#15803D]">Head Office, Dhaka</span>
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
            : 'relative z-10 flex-1 w-full max-w-[1260px] mx-auto px-6 md:px-10 py-10 md:py-14 pb-28 flex items-center'
        }
      >
        <div
          className={`w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center ${
            isEmbedded ? 'glass-card rounded-3xl p-8 md:p-10 text-[#3B0764]' : ''
          }`}
        >
          {/* Left column: Application Title + Exact Developer Identity */}
          <div className="lg:col-span-7 space-y-6 animate-fade-in-up">
            <div className="text-xs font-semibold tracking-[0.16em] uppercase text-[#A21CAF]">
              Sammilito Islami Bank PLC · Loan Rescheduling Automation
            </div>

            <h1
              className={`font-display font-bold leading-[1.08] tracking-tight bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#DC2626] bg-clip-text text-transparent ${
                isEmbedded ? 'text-3xl md:text-4xl' : 'text-4xl md:text-[3.45rem]'
              }`}
              style={{ textWrap: 'balance' }}
            >
              Reschedule with Tuhin
            </h1>

            <p className="text-base leading-relaxed max-w-[60ch] text-[#4C1D95]/85">
              Intelligently scrutinize customer outstanding statements, performance reports, CIB
              reports, audited financials, valuation reports, branch proposals, and any additional
              supporting records to generate the complete editable Word (.docx) rescheduling memo.
            </p>

            {/* Exact Developer Details Panel (Light Glassmorphism) */}
            <div className="glass-panel-prism rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 border-b pb-3 border-fuchsia-300/45">
                <h2 className="font-display text-2xl font-bold text-[#4C1D95]">
                  Mohammad Towhidul Akbar Tuhin
                </h2>
                <span className="text-xs font-semibold tracking-wide text-[#DC2626]">
                  Developer &amp; Architect
                </span>
              </div>

              <div className="space-y-2.5 text-sm leading-relaxed">
                <div className="flex items-start gap-3">
                  <Building2 className="w-4 h-4 mt-1 shrink-0 text-[#0284C7]" />
                  <div>
                    <p className="font-semibold text-[#0369A1]">
                      Officer, Sammilito Islami Bank PLC
                    </p>
                    <p className="text-[#5B21B6]/80">
                      (Transferee of Assets &amp; Liabilities of Union Bank PLC)
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <GraduationCap className="w-4 h-4 mt-1 shrink-0 text-[#C026D3]" />
                  <div className="text-[#5B21B6]">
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
                className="crystal-btn crystal-btn-ghost px-4 py-2.5 text-sm"
              >
                <Upload className="w-4 h-4 text-[#0284C7]" />
                <span>Replace Developer Photo</span>
              </button>

              {hasCustomPhoto && (
                <button
                  type="button"
                  onClick={onResetPhoto}
                  className="crystal-btn crystal-btn-red px-3.5 py-2.5 text-sm"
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
              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#5B21B6]/80">
                <span className="inline-flex items-center gap-1.5 text-[#15803D]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                  Browser-based processing
                </span>
                <span aria-hidden="true" className="text-fuchsia-400">·</span>
                <span className="text-[#0369A1]">Dynamic Sample DOCX support</span>
                <span aria-hidden="true" className="text-fuchsia-400">·</span>
                <span className="text-[#A21CAF]">Million BDT (4 decimals)</span>
              </div>
            )}
          </div>

          {/* Right column: Developer Portrait Frame (natural aspect ratio strictly preserved) */}
          <div className="lg:col-span-5 flex flex-col items-center animate-float-gentle">
            <div className="w-full max-w-[360px] rounded-3xl p-3.5 glass-panel-prism">
              <div className="w-full rounded-2xl overflow-hidden bg-white flex items-center justify-center shadow-sm ring-1 ring-fuchsia-200/70">
                <img
                  src={developerPhoto}
                  alt="Mohammad Towhidul Akbar Tuhin"
                  className="w-full h-auto max-h-[460px] object-contain block"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <p className="mt-3 text-xs text-center font-medium text-[#6D28D9]">
              Mohammad Towhidul Akbar Tuhin · Reschedule with Tuhin
            </p>
          </div>
        </div>
      </main>

      {!isEmbedded && (
        <footer className="relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 py-5 border-t border-fuchsia-300/35 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-medium text-[#5B21B6]/80">
          <span>Reschedule with Tuhin · Developed by Mohammad Towhidul Akbar Tuhin</span>
          <span className="text-[#0369A1]">Supports PDF, DOCX, DOC, XLSX, XLS, JPG, JPEG &amp; PNG</span>
        </footer>
      )}
    </div>
  );
};
