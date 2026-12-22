import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface FloatingDeveloperPanelProps {
  photoSrc: string;
  variant?: 'dark' | 'light';
}

/**
 * Persistent light translucent glassmorphism floating panel displaying the developer
 * photograph (preserving original aspect ratio) and software name
 * "Reschedule with Tuhin" across every screen and section.
 */
export const FloatingDeveloperPanel: React.FC<FloatingDeveloperPanelProps> = ({
  photoSrc,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      aria-label="Reschedule with Tuhin Developer Panel"
      className={`no-print fixed bottom-4 right-4 z-40 rounded-2xl transition-all duration-300 animate-fade-in-up glass-floating-light text-[#3B0764] ${
        collapsed ? 'p-2' : 'p-2.5 pr-3.5 max-w-[290px]'
      }`}
    >
      <div className="flex items-center gap-3">
        {/* Developer Photograph — natural aspect ratio preserved, never distorted */}
        <div
          className={`shrink-0 rounded-xl overflow-hidden flex items-center justify-center border border-fuchsia-300/60 bg-white shadow-sm ${
            collapsed ? 'w-11 h-12' : 'w-12 h-14'
          }`}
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
            <div className="font-display text-[13px] font-bold leading-tight tracking-tight truncate bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#C026D3] bg-clip-text text-transparent">
              Reschedule with Tuhin
            </div>
            <div className="text-[11px] font-semibold truncate mt-0.5 text-[#4C1D95]">
              Mohammad Towhidul Akbar Tuhin
            </div>
            <div className="text-[10px] truncate text-[#0369A1]">
              Officer · Sammilito Islami Bank PLC
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand developer panel' : 'Minimize developer panel'}
          title={collapsed ? 'Expand' : 'Minimize'}
          className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer bg-fuchsia-100/70 hover:bg-fuchsia-200/80 text-[#A21CAF]"
        >
          {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
};
