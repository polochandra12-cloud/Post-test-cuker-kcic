import React from 'react';

export const BrandLogoDark: React.FC = () => (
  <div className="flex items-center gap-3 select-none">
    <div className="flex items-center gap-2.5">
      <div className="h-9 w-16 rounded-lg bg-white border border-white/25 shadow-sm flex items-center justify-center shrink-0 overflow-hidden px-1">
        <img
          src="/assets/aistudio/WHOOSH_ff6432c1.png"
          alt="Whoosh Logo"
          width={225}
          height={225}
          decoding="async"
          className="w-full h-full object-contain"
        />
      </div>
      <div className="leading-tight">
        <div className="text-sm font-extrabold tracking-tight text-white whitespace-nowrap">
          CUKER EMU TA.2026
        </div>
        <div className="text-[11px] font-semibold text-blue-200 tracking-wide whitespace-nowrap">
          KAI Services &amp; KCIC
        </div>
      </div>
    </div>
  </div>
);

export const BrandLogoLight: React.FC = () => (
  <div className="flex items-center gap-3 select-none">
    <div className="h-10 w-24 rounded-xl bg-white border border-[#E2E8F0] dark:border-[#293957] shadow-sm flex items-center justify-center shrink-0 overflow-hidden px-1">
      <img
        src="/assets/aistudio/WHOOSH_ff6432c1.png"
        alt="Whoosh Logo"
        width={225}
        height={225}
        decoding="async"
        className="w-full h-full object-contain"
      />
    </div>
    <div className="leading-tight">
      <div className="text-sm sm:text-base font-extrabold tracking-tight text-[#071B49] dark:text-[#F4F7FF] whitespace-nowrap transition-colors">
        CUKER EMU TA.2026
      </div>
      <div className="text-xs text-[#64748B] dark:text-[#94A6C4] font-semibold whitespace-nowrap transition-colors">
        Post Test Competency &amp; Psychotest
      </div>
    </div>
  </div>
);

export const BrandMarkCompact: React.FC = () => (
  <div
    className="relative h-10 w-11 rounded-xl bg-white border border-white/25 shadow-md flex items-center justify-center shrink-0 overflow-hidden px-0.5 select-none transition-transform duration-200 hover:scale-105"
    title="CUKER EMU TA.2026 — KAI Services & KCIC"
  >
    <img
      src="/assets/aistudio/WHOOSH_ff6432c1.png"
      alt="KCIC Whoosh"
      width={225}
      height={225}
      decoding="async"
      className="w-full h-full object-contain"
    />
    <span
      aria-hidden="true"
      className="absolute bottom-0 inset-x-0 h-0.5 bg-gradient-to-r from-[#1455B8] via-[#E31837] to-[#1455B8]"
    />
  </div>
);

export const BrandLogoSidebar: React.FC = () => (
  <div className="flex items-center gap-2.5 select-none min-w-0">
    <div className="relative h-9 w-14 rounded-xl bg-white border border-white/25 shadow-md flex items-center justify-center shrink-0 overflow-hidden px-1">
      <img
        src="/assets/aistudio/WHOOSH_ff6432c1.png"
        alt="Whoosh Logo"
        width={225}
        height={225}
        decoding="async"
        className="w-full h-full object-contain"
      />
      <span
        aria-hidden="true"
        className="absolute bottom-0 inset-x-0 h-0.5 bg-[#E31837]"
      />
    </div>
    <div className="leading-tight min-w-0">
      <div className="text-[13px] font-extrabold tracking-tight text-white whitespace-nowrap truncate">
        CUKER EMU TA.2026
      </div>
      <div className="text-[10px] font-semibold text-blue-200/85 tracking-wide whitespace-nowrap truncate">
        KAI Services &amp; KCIC
      </div>
    </div>
  </div>
);

export const TrainSidebarBanner: React.FC = () => (
  <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#1455B8]/65 via-[#0B2559]/80 to-[#040E29]/90 border border-white/12 shadow-md p-3.5 text-white">
    <div className="relative z-10 mb-5">
      <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-200/90 mb-1">
        <span className="w-1.5 h-1.5 rounded-full bg-[#E31837]" />
        KCIC Enterprise
      </div>
      <p className="text-[11px] font-semibold leading-snug text-white/95">
        Bersama Membangun Pelayanan Terbaik
      </p>
    </div>
    <svg
      viewBox="0 0 240 86"
      className="w-full h-12 -mb-2 -mr-2"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="railGlow" x1="0" y1="0" x2="240" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3678F6" stopOpacity="0.2" />
          <stop offset="50%" stopColor="#E31837" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      <path d="M0 78L240 58" stroke="url(#railGlow)" strokeWidth="2.5" />
      <path d="M0 84L240 66" stroke="#3678F6" strokeWidth="1.5" strokeOpacity="0.6" />
      <path
        d="M28 65C42 54 68 42 104 38L235 28V52L96 63C68 65 44 67 28 65Z"
        fill="#F4F7FF"
      />
      <path
        d="M28 65C44 59 68 53 102 49L235 39V44L102 54C68 57 44 62 28 65Z"
        fill="#E31837"
      />
      <path d="M55 52C64 46 77 43 92 42L87 48L55 52Z" fill="#071B49" />
      <path d="M104 42L225 33V38L104 47V42Z" fill="#101C36" />
    </svg>
  </div>
);
