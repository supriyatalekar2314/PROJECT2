'use client';

import React from 'react';
import type { ReadinessBreakdown } from '@/lib/types';

export function ReadinessGauge({
  readiness,
  size = 'md',
}: {
  readiness: ReadinessBreakdown;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim = size === 'sm' ? 68 : size === 'lg' ? 124 : 96;
  const stroke = size === 'sm' ? 6 : size === 'lg' ? 10 : 8;
  const radius = (dim - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, readiness.score));
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 85
      ? '#0f766e'
      : clamped >= 70
      ? '#0f4c5c'
      : clamped >= 45
      ? '#b45309'
      : '#9f1239';

  return (
    <div className="inline-flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: dim, height: dim }}>
        <svg className="-rotate-90" width={dim} height={dim} viewBox={`0 0 ${dim} ${dim}`}>
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke="#e4e4e7"
            strokeWidth={stroke}
          />
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`font-semibold tracking-tight font-mono-evidence text-[#111827] ${
              size === 'sm' ? 'text-base' : size === 'lg' ? 'text-3xl' : 'text-xl'
            }`}
          >
            {clamped}
          </span>
          <span className="text-[10px] text-zinc-500 font-mono-evidence">/100</span>
        </div>
      </div>

      {size !== 'sm' && (
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Readiness Score
          </p>
          <p className="text-base font-semibold text-[#111827] truncate">
            {readiness.label}
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              {readiness.confirmedCount + readiness.userEditedCount} confirmed
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              {readiness.vagueCount} vague
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700">
              <span className="h-2 w-2 rounded-full bg-rose-600" />
              {readiness.missingCount} missing
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
