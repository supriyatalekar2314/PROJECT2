'use client';

import React, { useMemo } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import type { EvidenceCitation, SourceSegment, VagueFlag } from '@/lib/types';

interface HighlightSpan {
  start: number;
  end: number;
  kind: 'confirmed' | 'vague' | 'active';
  label: string;
  citation: EvidenceCitation;
}

export function SourceHighlighter({
  source,
  fieldCitations,
  vagueFlags,
  activeCitation,
  showMasked,
  onToggleMasked,
  onSelectCitation,
}: {
  source: SourceSegment;
  fieldCitations: Array<{ citation: EvidenceCitation; fieldLabel: string; isVague?: boolean }>;
  vagueFlags: VagueFlag[];
  activeCitation: EvidenceCitation | null;
  showMasked: boolean;
  onToggleMasked?: () => void;
  onSelectCitation?: (citation: EvidenceCitation, label: string) => void;
}) {
  const rendered = useMemo(() => {
    const text = source.text;
    const spans: HighlightSpan[] = [];

    for (const fc of fieldCitations) {
      if (fc.citation.sourceId !== source.id) continue;
      const isActive =
        activeCitation?.sourceId === fc.citation.sourceId &&
        activeCitation?.start === fc.citation.start &&
        activeCitation?.end === fc.citation.end;
      spans.push({
        start: Math.max(0, fc.citation.start),
        end: Math.min(text.length, fc.citation.end),
        kind: isActive ? 'active' : fc.isVague ? 'vague' : 'confirmed',
        label: fc.fieldLabel,
        citation: fc.citation,
      });
    }

    for (const vf of vagueFlags) {
      if (vf.resolved || vf.citation.sourceId !== source.id) continue;
      const isActive =
        activeCitation?.sourceId === vf.citation.sourceId &&
        activeCitation?.start === vf.citation.start &&
        activeCitation?.end === vf.citation.end;
      spans.push({
        start: Math.max(0, vf.citation.start),
        end: Math.min(text.length, vf.citation.end),
        kind: isActive ? 'active' : 'vague',
        label: `Vague: "${vf.term}"`,
        citation: vf.citation,
      });
    }

    // Prioritize active > confirmed > vague when resolving overlaps
    const priority = { active: 3, vague: 2, confirmed: 1 };
    spans.sort((a, b) => a.start - b.start || priority[b.kind] - priority[a.kind]);

    const nonOverlapping: HighlightSpan[] = [];
    let cursor = 0;
    for (const sp of spans) {
      if (sp.end <= cursor) continue;
      const start = Math.max(sp.start, cursor);
      if (sp.end <= start) continue;
      nonOverlapping.push({ ...sp, start });
      cursor = sp.end;
    }

    const parts: React.ReactNode[] = [];
    let pos = 0;
    nonOverlapping.forEach((sp, i) => {
      if (sp.start > pos) {
        parts.push(<span key={`t-${i}`}>{text.slice(pos, sp.start)}</span>);
      }
      const cls =
        sp.kind === 'active'
          ? 'bg-[#0f4c5c] text-white ring-2 ring-[#0f4c5c]/40 rounded px-0.5 cursor-pointer'
          : sp.kind === 'vague'
          ? 'bg-amber-200/75 text-amber-950 border-b-2 border-amber-500 rounded-xs px-0.5 cursor-pointer hover:bg-amber-200'
          : 'bg-emerald-100/90 text-emerald-950 border-b-2 border-emerald-500 rounded-xs px-0.5 cursor-pointer hover:bg-emerald-200/80';

      parts.push(
        <button
          key={`h-${i}`}
          type="button"
          title={`${sp.label} [${sp.citation.start}–${sp.citation.end}] — click to inspect proof`}
          onClick={() => onSelectCitation?.(sp.citation, sp.label)}
          className={`inline text-left font-medium transition-colors ${cls}`}
        >
          {text.slice(sp.start, sp.end)}
        </button>
      );
      pos = sp.end;
    });
    if (pos < text.length) {
      parts.push(<span key="t-end">{text.slice(pos)}</span>);
    }
    return parts;
  }, [source, fieldCitations, vagueFlags, activeCitation, onSelectCitation]);

  return (
    <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50/80 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#0f4c5c]/10 px-2 py-0.5 text-[11px] font-semibold font-mono-evidence text-[#0f4c5c]">
            {source.id}
          </span>
          <span className="text-xs font-medium text-zinc-700">{source.label}</span>
          <span className="text-[11px] text-zinc-400 font-mono-evidence">
            {source.text.length} chars
          </span>
        </div>
        {onToggleMasked && (
          <button
            type="button"
            onClick={onToggleMasked}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {showMasked ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            {showMasked ? 'View original' : 'View masked payload'}
          </button>
        )}
      </div>

      <div className="p-4 text-[14.5px] leading-7 text-zinc-800 whitespace-pre-wrap break-words">
        {showMasked ? (
          <div>
            <p className="mb-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#0f4c5c]">
              <Lock className="h-3 w-3" />
              Sanitized payload sent to AI provider (PII/secrets masked)
            </p>
            <div className="font-mono-evidence text-[13px] text-zinc-700">{source.maskedText}</div>
          </div>
        ) : (
          rendered
        )}
      </div>

      {!showMasked && (
        <div className="flex flex-wrap items-center gap-4 border-t border-zinc-100 bg-[#faf9f6] px-4 py-2 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-200 border-b-2 border-emerald-500" />
            Verified quote
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-200 border-b-2 border-amber-500" />
            Vague phrase
          </span>
          <span className="ml-auto hidden sm:inline">Click any highlight for offset proof</span>
        </div>
      )}
    </div>
  );
}
