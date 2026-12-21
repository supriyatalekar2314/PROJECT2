'use client';

import React from 'react';
import { History, RotateCcw, ArrowRight, Sparkles, AlertTriangle, CheckCircle2, PenLine } from 'lucide-react';
import type { ChangeLogEntry, EvidenceCitation } from '@/lib/types';

export function ChangeLogPanel({
  entries,
  canUndo,
  undoLabel,
  onUndo,
  onInspectCitation,
}: {
  entries: ChangeLogEntry[];
  canUndo: boolean;
  undoLabel?: string;
  onUndo: () => void;
  onInspectCitation?: (citation: EvidenceCitation, fieldLabel: string) => void;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#0f4c5c]" />
          <h4 className="text-sm font-semibold text-[#111827]">Change Log & Audit Trail</h4>
          <span className="rounded-full bg-zinc-200/80 px-2 py-0.5 text-[11px] font-mono-evidence text-zinc-700">
            {entries.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 shadow-xs transition-colors hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed"
          title={undoLabel ? `Undo back to: ${undoLabel}` : 'No previous snapshot to undo'}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Undo Last Change
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="p-6 text-center text-sm text-zinc-500">
          No changes recorded yet. Submit a client reply or edit a field to track updates here.
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100 max-h-96 overflow-y-auto">
          {entries.map((entry) => {
            const Icon =
              entry.type === 'vague_resolved' || entry.type === 'confirmed'
                ? CheckCircle2
                : entry.type === 'vague_added'
                ? AlertTriangle
                : entry.type === 'field_edited'
                ? PenLine
                : Sparkles;
            const iconColor =
              entry.type === 'vague_resolved' || entry.type === 'confirmed'
                ? 'text-emerald-600'
                : entry.type === 'vague_added'
                ? 'text-amber-600'
                : entry.type === 'field_edited'
                ? 'text-sky-600'
                : 'text-[#0f4c5c]';

            return (
              <li key={entry.id} className="px-4 py-3 text-sm hover:bg-zinc-50/70 transition-colors">
                <div className="flex items-start gap-2.5">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#111827]">{entry.fieldLabel}</span>
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium font-mono-evidence text-zinc-600">
                        {entry.sourceLabel}
                      </span>
                      <span className="ml-auto text-[11px] text-zinc-400">
                        {new Date(entry.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-600">{entry.summary}</p>
                    {(entry.previousValue !== null || entry.newValue !== null) && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-mono-evidence">
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700 line-through">
                          {entry.previousValue ?? 'To be confirmed'}
                        </span>
                        <ArrowRight className="h-3 w-3 text-zinc-400" />
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">
                          {entry.newValue ?? 'To be confirmed'}
                        </span>
                      </div>
                    )}
                    {entry.evidence && onInspectCitation && (
                      <button
                        type="button"
                        onClick={() => onInspectCitation(entry.evidence!, entry.fieldLabel)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-mono-evidence text-[#0f4c5c] hover:underline"
                      >
                        Proof {entry.evidence.sourceId} [{entry.evidence.start}–{entry.evidence.end}]
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
