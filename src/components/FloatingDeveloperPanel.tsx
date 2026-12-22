import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface FloatingDeveloperPanelProps {
  photoSrc: string;
  variant?: 'dark' | 'light';
}

/**
 * Persistent translucent glassmorphism floating panel displaying the developer
 * photograph (preserving original aspect ratio) and software name
 * "Reschedule with Tuhin" across every screen and section.
 */
export const FloatingDeveloperPanel: React.FC<FloatingDeveloperPanelProps> = ({
  photoSrc,
  variant = 'light',
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      aria-label="Reschedule with Tuhin Developer Panel"
      className={`no-print fixed bottom-4 right-4 z-40 rounded-2xl transition-all duration-300 animate-fade-in-up ${
        variant === 'dark' ? 'glass-panel-dark text-white' : 'glass-floating-light text-[#131B3A]'
      } ${collapsed ? 'p-2' : 'p-2.5 pr-3.5 max-w-[280px]'}`}
    >
      <div className="flex items-center gap-3">
        {/* Developer Photograph — natural aspect ratio preserved, never distorted */}
        <div
          className={`shrink-0 rounded-xl overflow-hidden flex items-center justify-center border ${
            variant === 'dark'
              ? 'border-purple-300/45 bg-blue-950/60'
              : 'border-purple-400/35 bg-white'
          } ${collapsed ? 'w-11 h-12' : 'w-12 h-14'}`}
        >
          <img
            src={photoSrc}
            alt="Mohammad Towhidul Akbar Tuhin"
            className="w-full h-full object-contain block"
            referrerPolicy="no-referrer"
          />
        </div>

        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div
              className={`font-display text-[13px] font-bold leading-tight tracking-tight truncate ${
                variant === 'dark'
                  ? 'text-white'
                  : 'bg-gradient-to-r from-[#1E3A8A] via-[#6D28D9] to-[#DC2626] bg-clip-text text-transparent'
              }`}
            >
              Reschedule with Tuhin
            </div>
            <div
              className={`text-[11px] font-medium truncate mt-0.5 ${
                variant === 'dark' ? 'text-blue-100/90' : 'text-blue-950/85'
              }`}
            >
              Mohammad Towhidul Akbar Tuhin
            </div>
            <div
              className={`text-[10px] truncate ${
                variant === 'dark' ? 'text-purple-200/80' : 'text-purple-800/75'
              }`}
            >
              Officer · Sammilito Islami Bank PLC
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand developer panel' : 'Minimize developer panel'}
          title={collapsed ? 'Expand' : 'Minimize'}
          className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            variant === 'dark'
              ? 'hover:bg-white/15 text-purple-200'
              : 'hover:bg-purple-600/12 text-purple-700'
          }`}
        >
          {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
};
