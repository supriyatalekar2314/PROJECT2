'use client';

import React, { useEffect } from 'react';
import { CheckCircle2, Lock, X, AlertCircle } from 'lucide-react';
import type { EvidenceCitation, SourceSegment } from '@/lib/types';

export function EvidenceModal({
  citation,
  fieldLabel,
  sources,
  onClose,
}: {
  citation: EvidenceCitation | null;
  fieldLabel?: string;
  sources: SourceSegment[];
  onClose: () => void;
}) {
  useEffect(() => {
    if (!citation) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [citation, onClose]);

  if (!citation) return null;

  const source = sources.find((s) => s.id === citation.sourceId);
  const sliced = source ? source.text.slice(citation.start, citation.end) : '';
  const exactMatch = Boolean(source && sliced === citation.quote);

  const before = source ? source.text.slice(Math.max(0, citation.start - 50), citation.start) : '';
  const after = source ? source.text.slice(citation.end, Math.min(source.text.length, citation.end + 50)) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f4c5c]/10 text-[#0f4c5c]">
              <Lock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 id="evidence-modal-title" className="text-base font-semibold text-[#111827]">
                Evidence Lock Proof
              </h3>
              <p className="text-xs text-zinc-500">
                {fieldLabel ? `Field: ${fieldLabel}` : 'Character-level citation verification'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evidence proof dialog"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <p className="text-zinc-500">Source ID</p>
            <p className="mt-1 font-mono-evidence font-semibold text-[#111827]">
              {citation.sourceId}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <p className="text-zinc-500">Character Offsets</p>
            <p className="mt-1 font-mono-evidence font-semibold text-[#111827]">
              [{citation.start}–{citation.end}]
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <p className="text-zinc-500">Slice Check</p>
            <p
              className={`mt-1 inline-flex items-center gap-1 font-semibold ${
                exactMatch ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {exactMatch ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Exact Match
                </>
              ) : (
                <>
                  <AlertCircle className="h-3.5 w-3.5" /> Mismatch
                </>
              )}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-xs font-medium text-zinc-500 mb-1.5">
            In-context source slice
          </p>
          <div className="rounded-xl border border-zinc-200 bg-[#faf9f6] p-4 text-sm leading-relaxed text-zinc-600">
            {before && <span>…{before}</span>}
            <mark className="rounded bg-emerald-200/80 px-1 py-0.5 font-medium text-emerald-950 ring-1 ring-emerald-400/50">
              {sliced || citation.quote}
            </mark>
            {after && <span>{after}…</span>}
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-950 p-3 text-xs font-mono-evidence text-zinc-200 overflow-x-auto">
          <span className="text-zinc-500">// Deterministic assertion</span>
          <br />
          <span>
            source.slice({citation.start}, {citation.end}) === &quot;{citation.quote}&quot;{' '}
          </span>
          <span className={exactMatch ? 'text-emerald-400' : 'text-rose-400'}>
            // {String(exactMatch)}
          </span>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0f4c5c] px-4 py-2 text-sm font-medium text-white hover:bg-[#0b3a47]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
