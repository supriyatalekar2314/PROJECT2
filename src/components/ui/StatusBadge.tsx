import React from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, PenLine } from 'lucide-react';
import type { FieldStatus, PriorityLevel } from '@/lib/types';

export function FieldStatusBadge({ status }: { status: FieldStatus }) {
  switch (status) {
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          Evidence-Locked
        </span>
      );
    case 'user_edited':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-800 whitespace-nowrap">
          <PenLine className="h-3 w-3 shrink-0" />
          User Edited
        </span>
      );
    case 'vague':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 whitespace-nowrap">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          Vague
        </span>
      );
    case 'to_be_confirmed':
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-800 whitespace-nowrap">
          <HelpCircle className="h-3 w-3 shrink-0" />
          To be confirmed
        </span>
      );
  }
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  const styles =
    priority === 'critical'
      ? 'border-rose-200 bg-rose-50 text-rose-800'
      : priority === 'high'
      ? 'border-amber-200 bg-amber-50 text-amber-800'
      : 'border-zinc-200 bg-zinc-100 text-zinc-700';

  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider font-mono-evidence ${styles}`}
    >
      {priority}
    </span>
  );
}
