'use client';

import React, { useEffect } from 'react';
import { CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'success' | 'info' | 'warning';
}

export function Toast({
  toast,
  onClose,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 3600);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;

  const toneClass =
    toast.tone === 'warning'
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : toast.tone === 'info'
      ? 'border-zinc-200 bg-white text-zinc-900'
      : 'border-emerald-200 bg-emerald-50 text-emerald-900';

  const Icon =
    toast.tone === 'warning'
      ? AlertTriangle
      : toast.tone === 'info'
      ? Info
      : CheckCircle2;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${toneClass}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{toast.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="ml-1 rounded p-0.5 opacity-60 hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
