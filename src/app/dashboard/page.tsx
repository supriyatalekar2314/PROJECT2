'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Download,
  FileText,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { ReadinessGauge } from '@/components/ui/ReadinessGauge';
import { Toast, type ToastMessage } from '@/components/ui/Toast';
import { PROJECT_CHECKLISTS, PROJECT_TYPES } from '@/lib/checklists';
import { downloadMarkdownFile, downloadPdfFile } from '@/lib/export';
import { clearAllDrafts, deleteDraft, listDrafts } from '@/lib/storage';
import type { BriefDraft, ProjectType } from '@/lib/types';

export default function DashboardPage() {
  const [drafts, setDrafts] = useState<BriefDraft[]>([]);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ProjectType>('all');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    setDrafts(listDrafts());
    setMounted(true);
  }, []);

  const notify = (text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: `${Date.now()}`, text, tone });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return drafts.filter((d) => {
      if (typeFilter !== 'all' && d.projectType !== typeFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.clientName.toLowerCase().includes(q) ||
        PROJECT_CHECKLISTS[d.projectType].shortName.toLowerCase().includes(q)
      );
    });
  }, [drafts, query, typeFilter]);

  const stats = useMemo(() => {
    const count = drafts.length;
    const avgScore =
      count > 0
        ? Math.round(drafts.reduce((sum, d) => sum + d.readiness.score, 0) / count)
        : 0;
    const quotes = drafts.reduce((sum, d) => sum + d.readiness.verifiedQuotesCount, 0);
    const ready = drafts.filter((d) => d.readiness.score >= 85).length;
    return { count, avgScore, quotes, ready };
  }, [drafts]);

  const handleDelete = (id: string) => {
    deleteDraft(id);
    setDrafts(listDrafts());
    notify('Draft removed from browser storage.', 'info');
  };

  const handleClearAll = () => {
    if (drafts.length === 0) return;
    if (!window.confirm('Delete all local BriefReady drafts from this browser? This cannot be undone.')) {
      return;
    }
    clearAllDrafts();
    setDrafts([]);
    notify('All local drafts cleared.', 'info');
  };

  const handlePdf = async (draft: BriefDraft) => {
    try {
      await downloadPdfFile(draft);
      notify(`Exported PDF for "${draft.title}".`);
    } catch {
      notify('Could not export PDF.', 'warning');
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0f4c5c]">
              Local Drafts · No Account MVP
            </p>
            <h1 className="mt-1 font-serif-display text-4xl text-[#111827]">
              Brief Dashboard
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              All briefs are stored strictly in this browser&apos;s localStorage for maximum privacy.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/workspace?demo=bakery"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0f4c5c]/25 bg-[#0f4c5c]/5 px-4 py-2.5 text-sm font-semibold text-[#0f4c5c] hover:bg-[#0f4c5c]/10"
            >
              <Sparkles className="h-4 w-4" />
              Load Bakery Demo
            </Link>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0b3a47]"
            >
              <Plus className="h-4 w-4" />
              New Brief
            </Link>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-xs text-zinc-500">Saved Briefs</p>
            <p className="mt-1 text-2xl font-semibold font-mono-evidence text-[#111827]">
              {mounted ? stats.count : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-xs text-zinc-500">Avg. Readiness</p>
            <p className="mt-1 text-2xl font-semibold font-mono-evidence text-[#0f4c5c]">
              {mounted ? `${stats.avgScore}/100` : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-xs text-zinc-500">Evidence-Locked Quotes</p>
            <p className="mt-1 text-2xl font-semibold font-mono-evidence text-emerald-700">
              {mounted ? stats.quotes : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-xs text-zinc-500">Ready to Quote</p>
            <p className="mt-1 text-2xl font-semibold font-mono-evidence text-[#111827]">
              {mounted ? stats.ready : '—'}
            </p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search briefs by title, client, or project type…"
              className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#0f4c5c] focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/15"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | ProjectType)}
            className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-800 focus:border-[#0f4c5c] focus:outline-none"
          >
            <option value="all">All project types</option>
            {PROJECT_TYPES.map((pt) => (
              <option key={pt} value={pt}>
                {PROJECT_CHECKLISTS[pt].shortName}
              </option>
            ))}
          </select>
          {drafts.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
            >
              Clear All Local Data
            </button>
          )}
        </div>

        {/* Drafts grid */}
        {!mounted ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm text-zinc-500">
            Loading browser drafts…
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
            <Lock className="mx-auto h-8 w-8 text-[#0f4c5c]/60 mb-3" />
            <h2 className="text-lg font-semibold text-[#111827]">
              {drafts.length === 0 ? 'No local briefs yet' : 'No matching briefs'}
            </h2>
            <p className="mt-1 text-sm text-zinc-500 max-w-md mx-auto">
              {drafts.length === 0
                ? 'Start with the official bakery demo request or paste any real client email to lock your first evidence-backed brief.'
                : 'Try adjusting your search query or project type filter.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/workspace?demo=bakery"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3a47]"
              >
                <Sparkles className="h-4 w-4" />
                Try Bakery Demo
              </Link>
              <Link
                href="/workspace"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                Create Blank Brief
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((draft) => (
              <div
                key={draft.id}
                className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs hover:border-[#0f4c5c]/40 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                      {PROJECT_CHECKLISTS[draft.projectType].shortName}
                    </span>
                    <h2 className="mt-2 text-base font-semibold text-[#111827] truncate">
                      {draft.title}
                    </h2>
                    <p className="text-xs text-zinc-500">{draft.clientName}</p>
                  </div>
                  <ReadinessGauge readiness={draft.readiness} size="sm" />
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-800">
                    {draft.readiness.confirmedCount + draft.readiness.userEditedCount} confirmed
                  </span>
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-800">
                    {draft.readiness.vagueCount} vague
                  </span>
                  <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-rose-800">
                    {draft.readiness.missingCount} missing
                  </span>
                </div>

                <p className="mt-3 text-[11px] text-zinc-400">
                  {draft.sources.length} source(s) · Updated{' '}
                  {new Date(draft.updatedAt).toLocaleDateString()}
                </p>

                <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-zinc-100 mt-4">
                  <Link
                    href={`/workspace/${draft.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c5c] hover:underline"
                  >
                    Open Workspace
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => downloadMarkdownFile(draft)}
                      aria-label={`Export Markdown for ${draft.title}`}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePdf(draft)}
                      aria-label={`Export PDF for ${draft.title}`}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                    >
                      <FileText className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(draft.id)}
                      aria-label={`Delete ${draft.title}`}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Footer />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
