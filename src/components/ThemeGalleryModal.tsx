import React from 'react';
import { CheckCircle2, Palette, X } from 'lucide-react';
import { THEME_LIST, ThemeDefinition, ThemeId } from '../lib/themes';

interface ThemeGalleryModalProps {
  open: boolean;
  activeTheme: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
  onClose: () => void;
}

const ThemeCard: React.FC<{
  theme: ThemeDefinition;
  active: boolean;
  onApply: () => void;
}> = ({ theme, active, onApply }) => {
  const { dominant, supporting, accent, metallic, surface } = theme.swatches;

  return (
    <div
      className={`rounded-2xl p-4 flex flex-col gap-3 border transition-all ${
        active
          ? 'glass-panel-palette th-border-strong ring-2 ring-[var(--th-primary)]/40'
          : 'glass-card th-hover-tint'
      }`}
    >
      {/* Faceted Crystal Miniature Preview */}
      <div
        className="relative h-24 rounded-xl overflow-hidden border p-3 flex flex-col justify-between"
        style={{
          background: `linear-gradient(128deg, ${surface} 0%, ${supporting} 52%, ${metallic}55 100%)`,
          borderColor: metallic,
        }}
      >
        {/* Diagonal crystal facet refraction overlay */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.12) 44%, transparent 62%)',
          }}
        />
        <div className="relative flex items-center justify-between gap-2">
          <div
            className="h-2.5 w-20 rounded-full"
            style={{
              background: `linear-gradient(90deg, ${dominant} 0%, ${accent} 100%)`,
            }}
          />
          <div
            className="h-5 w-14 rounded-md border"
            style={{
              background: dominant,
              borderColor: 'rgba(255,255,255,0.55)',
            }}
          />
        </div>
        {/* 60-30-10 Proportion Bar */}
        <div
          className="relative h-3.5 w-full rounded-lg overflow-hidden flex border"
          style={{ borderColor: 'rgba(255,255,255,0.72)' }}
          aria-hidden="true"
        >
          <span className="h-full" style={{ width: '60%', background: surface }} />
          <span className="h-full" style={{ width: '30%', background: dominant }} />
          <span className="h-full" style={{ width: '10%', background: metallic }} />
        </div>
      </div>

      {/* Info */}
      <div className="space-y-1 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-bold th-ink">{theme.name}</h3>
          {active && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold th-ink-secondary whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Active
            </span>
          )}
        </div>
        <p className="text-xs th-ink-muted leading-relaxed">{theme.tagline}</p>
        <p className="text-[11px] font-mono th-ink-secondary pt-0.5">{theme.ratioLabel}</p>
      </div>

      {/* Exact Swatch Circles (unboxed, clean) */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t th-border">
        <div className="flex items-center gap-1.5" aria-label={`${theme.name} color swatches`}>
          {[dominant, supporting, accent, metallic, surface].map((hex, i) => (
            <span
              key={`${theme.id}-${i}`}
              title={hex}
              className="w-4 h-4 rounded-full border border-black/15 shadow-sm"
              style={{ background: hex }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onApply}
          className={`crystal-btn px-3.5 py-1.5 text-xs whitespace-nowrap ${
            active ? 'crystal-btn-ghost' : 'crystal-btn-primary'
          }`}
        >
          {active ? 'Applied' : 'Apply Theme'}
        </button>
      </div>
    </div>
  );
};

export const ThemeGalleryModal: React.FC<ThemeGalleryModalProps> = ({
  open,
  activeTheme,
  onSelectTheme,
  onClose,
}) => {
  if (!open) return null;

  const crystalThemes = THEME_LIST.filter((t) => t.group === 'crystal');
  const classicThemes = THEME_LIST.filter((t) => t.group === 'classic');

  return (
    <div
      className="no-print fixed inset-0 z-50 modal-backdrop-ivory flex items-center justify-center p-4 animate-fade-in-up"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Theme Gallery"
    >
      <div
        className="th-surface-strong rounded-3xl border max-w-5xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
        style={{
          borderColor: 'var(--th-border-strong)',
          boxShadow: 'var(--th-shadow-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b th-border th-table-head flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl th-icon-badge flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold th-heading-grad truncate">
                Crystal &amp; Classic Theme Gallery
              </h2>
              <p className="text-xs th-ink-muted truncate">
                Switch visual appearance anytime. Uploaded files, calculations, memo text, and DOCX formatting remain untouched.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="crystal-btn crystal-btn-ghost p-2 rounded-xl shrink-0"
            aria-label="Close theme gallery"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-7 bg-workspace-canvas flex-1">
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold th-ink">
                Crystal-Inspired Glass Palettes
              </h3>
              <span className="text-xs th-ink-muted">
                {crystalThemes.length} themes · Pure White &amp; faceted crystal palettes
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {crystalThemes.map((t) => (
                <ThemeCard
                  key={t.id}
                  theme={t}
                  active={activeTheme === t.id}
                  onApply={() => onSelectTheme(t.id)}
                />
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold th-ink">
                Preserved Previous Palettes
              </h3>
              <span className="text-xs th-ink-muted">
                Your earlier themes remain available anytime
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {classicThemes.map((t) => (
                <ThemeCard
                  key={t.id}
                  theme={t}
                  active={activeTheme === t.id}
                  onApply={() => onSelectTheme(t.id)}
                />
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
