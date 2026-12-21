import React from 'react';

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconClass = size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7';
  const textClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`${iconClass} inline-flex items-center justify-center rounded-lg bg-[#0f4c5c] text-white shadow-sm ring-1 ring-inset ring-white/10`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7V5a1 1 0 0 1 1-1h2" />
          <path d="M17 4h2a1 1 0 0 1 1 1v2" />
          <path d="M20 17v2a1 1 0 0 1-1 1h-2" />
          <path d="M7 20H5a1 1 0 0 1-1-1v-2" />
          <path d="m8.5 12.2 2.4 2.4 4.8-5.1" />
        </svg>
      </span>
      <span className={`${textClass} font-semibold tracking-tight text-[#111827]`}>
        Brief<span className="text-[#0f4c5c]">Ready</span>
      </span>
    </span>
  );
}
