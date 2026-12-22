import React, { useRef } from 'react';
import { ArrowRight, Upload, RotateCcw, Building2, GraduationCap, ShieldCheck, Palette } from 'lucide-react';

interface DeveloperProfileScreenProps {
  developerPhoto: string;
  hasCustomPhoto: boolean;
  onUploadPhoto: (dataUrl: string) => void;
  onResetPhoto: () => void;
  onStart?: () => void;
  onOpenThemes?: () => void;
  activeThemeName?: string;
  isEmbedded?: boolean;
}

export const DeveloperProfileScreen: React.FC<DeveloperProfileScreenProps> = ({
  developerPhoto,
  hasCustomPhoto,
  onUploadPhoto,
  onResetPhoto,
  onStart,
  onOpenThemes,
  activeThemeName,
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
          : 'min-h-screen w-full bg-palette-hero th-ink flex flex-col justify-between relative overflow-x-hidden'
      }
    >
      {/* Subtle animated crystal refraction ambient orbs */}
      {!isEmbedded && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <div className="orb-1 absolute -top-28 -left-24 w-[480px] h-[480px] rounded-full" />
          <div className="orb-2 absolute top-1/4 -right-28 w-[520px] h-[520px] rounded-full" />
          <div className="orb-3 absolute -bottom-28 right-1/4 w-[460px] h-[460px] rounded-full" />
          <div className="orb-4 absolute -bottom-28 left-1/6 w-[420px] h-[420px] rounded-full" />
        </div>
      )}

      {!isEmbedded && (
        <header className="relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 py-5 flex items-center justify-between gap-6 border-b th-border glass-card rounded-none border-x-0 border-t-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/extracted/sib_logo.jpg"
              alt="Sammilito Islami Bank PLC Logo"
              className="h-10 w-auto rounded-lg bg-white p-0.5 shrink-0 object-contain shadow-sm ring-1 ring-[var(--th-border-strong)]"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight th-heading-grad whitespace-nowrap shrink-0">
              Reschedule with Tuhin
            </span>
          </div>
          <nav className="hidden lg:flex items-center gap-5 text-sm th-ink-muted font-medium">
            <span className="whitespace-nowrap shrink-0">Union Bank Unit</span>
            <span aria-hidden="true" className="th-ink-metallic">·</span>
            <span className="whitespace-nowrap shrink-0 th-ink">Special Asset Management Division</span>
            <span aria-hidden="true" className="th-ink-metallic">·</span>
            <span className="whitespace-nowrap shrink-0 th-ink-secondary">Head Office, Dhaka</span>
          </nav>
          <div className="flex items-center gap-2.5 shrink-0">
            {onOpenThemes && (
              <button
                type="button"
                onClick={onOpenThemes}
                className="crystal-btn crystal-btn-ghost px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                title="Open Crystal & Classic Theme Gallery"
              >
                <Palette className="w-3.5 h-3.5 th-ink-secondary" />
                <span className="hidden sm:inline">{activeThemeName ? `Themes · ${activeThemeName}` : 'Themes'}</span>
              </button>
            )}
            {onStart && (
              <button
                onClick={onStart}
                className="crystal-btn crystal-btn-primary px-4 py-2 text-sm whitespace-nowrap shrink-0"
              >
                Open Workspace
              </button>
            )}
          </div>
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
            isEmbedded ? 'glass-card rounded-3xl p-8 md:p-10 th-ink' : ''
          }`}
        >
          {/* Left column: Application Title + Exact Developer Identity */}
          <div className="lg:col-span-7 space-y-6 animate-fade-in-up">
            <div className="text-xs font-semibold tracking-[0.14em] th-ink-secondary">
              Sammilito Islami Bank PLC · Loan Rescheduling Automation
            </div>

            <h1
              className={`font-display font-bold leading-[1.08] tracking-tight th-heading-grad ${
                isEmbedded ? 'text-3xl md:text-4xl' : 'text-4xl md:text-[3.45rem]'
              }`}
              style={{ textWrap: 'balance' }}
            >
              Reschedule with Tuhin
            </h1>

            <p className="text-base leading-relaxed max-w-[60ch] th-ink-muted">
              Intelligently scrutinize customer outstanding statements, performance reports, CIB
              reports, audited financials, valuation reports, branch proposals, and any additional
              supporting records to generate the complete editable Word (.docx) rescheduling memo.
            </p>

            {/* Exact Developer Details Panel (Crystal Glassmorphism) */}
            <div className="glass-panel-palette rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 border-b pb-3 th-border">
                <h2 className="font-display text-2xl font-bold th-ink">
                  Mohammad Towhidul Akbar Tuhin
                </h2>
                <span className="text-xs font-bold tracking-wide th-ink-secondary">
                  Developer &amp; Architect
                </span>
              </div>

              <div className="space-y-2.5 text-sm leading-relaxed">
                <div className="flex items-start gap-3">
                  <Building2 className="w-4 h-4 mt-1 shrink-0 th-ink-primary" />
                  <div>
                    <p className="font-semibold th-ink">
                      Officer, Sammilito Islami Bank PLC
                    </p>
                    <p className="th-ink-muted">
                      (Transferee of Assets &amp; Liabilities of Union Bank PLC)
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <GraduationCap className="w-4 h-4 mt-1 shrink-0 th-ink-accent" />
                  <div className="th-ink">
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
                <Upload className="w-4 h-4 th-ink-secondary" />
                <span>Replace Developer Photo</span>
              </button>

              {hasCustomPhoto && (
                <button
                  type="button"
                  onClick={onResetPhoto}
                  className="crystal-btn crystal-btn-burnt px-3.5 py-2.5 text-sm"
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
              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium th-ink-muted">
                <span className="inline-flex items-center gap-1.5 th-ink">
                  <ShieldCheck className="w-3.5 h-3.5 th-ink-primary" />
                  Browser-based processing
                </span>
                <span aria-hidden="true" className="th-ink-metallic">·</span>
                <span className="th-ink-secondary">Dynamic Sample DOCX support</span>
                <span aria-hidden="true" className="th-ink-metallic">·</span>
                <span>Million BDT (4 decimals)</span>
              </div>
            )}
          </div>

          {/* Right column: Developer Portrait Frame (natural aspect ratio strictly preserved) */}
          <div className="lg:col-span-5 flex flex-col items-center animate-float-gentle">
            <div className="w-full max-w-[360px] rounded-3xl p-3.5 glass-panel-palette">
              <div className="w-full rounded-2xl overflow-hidden bg-white flex items-center justify-center shadow-sm ring-1 ring-[var(--th-border-strong)]">
                <img
                  src={developerPhoto}
                  alt="Mohammad Towhidul Akbar Tuhin"
                  className="w-full h-auto max-h-[460px] object-contain block"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            <p className="mt-3 text-xs text-center font-medium th-ink-secondary">
              Mohammad Towhidul Akbar Tuhin · Reschedule with Tuhin
            </p>
          </div>
        </div>
      </main>

      {!isEmbedded && (
        <footer className="relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 py-5 border-t th-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-medium th-ink-muted">
          <span>Reschedule with Tuhin · Developed by Mohammad Towhidul Akbar Tuhin</span>
          <span className="th-ink-secondary">Supports PDF, DOCX, DOC, XLSX, XLS, JPG, JPEG &amp; PNG</span>
        </footer>
      )}
    </div>
  );
};
