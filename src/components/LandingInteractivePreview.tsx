'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Lock, AlertTriangle, HelpCircle } from 'lucide-react';
import { BAKERY_DEMO_TEXT } from '@/lib/demo';
import { runRuleOnlyAnalysis } from '@/lib/engine/ruleAnalyser';
import type { EvidenceCitation } from '@/lib/types';

export function LandingInteractivePreview() {
  const analysis = useMemo(
    () => runRuleOnlyAnalysis(BAKERY_DEMO_TEXT, 'website', { sourceId: 'SRC-0' }),
    []
  );
  const [selectedId, setSelectedId] = useState<string>('pages_features');

  const selectedField = analysis.fields.find((f) => f.id === selectedId) ?? analysis.fields[0];
  const activeCitation: EvidenceCitation | null = selectedField?.evidence[0] ?? null;

  const highlightedMessage = useMemo(() => {
    if (!activeCitation) {
      return <span>{BAKERY_DEMO_TEXT}</span>;
    }
    const { start, end } = activeCitation;
    return (
      <>
        <span>{BAKERY_DEMO_TEXT.slice(0, start)}</span>
        <mark
          className={`rounded px-1 py-0.5 font-medium transition-colors ${
            selectedField.status === 'vague'
              ? 'bg-amber-200 text-amber-950 ring-1 ring-amber-400'
              : 'bg-emerald-200 text-emerald-950 ring-1 ring-emerald-500/60'
          }`}
        >
          {BAKERY_DEMO_TEXT.slice(start, end)}
        </mark>
        <span>{BAKERY_DEMO_TEXT.slice(end)}</span>
      </>
    );
  }, [activeCitation, selectedField]);

  const previewFieldIds = [
    'business_goal',
    'pages_features',
    'cms_editing',
    'timeline',
    'media_assets',
    'budget',
    'ordering_payments',
  ];
  const previewFields = previewFieldIds
    .map((id) => analysis.fields.find((f) => f.id === id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f));

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white shadow-xl shadow-zinc-900/5 overflow-hidden">
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
          </div>
          <span className="ml-2 text-xs font-medium text-zinc-600 font-mono-evidence">
            bakery-demo.briefready
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
            <Lock className="h-3 w-3" />
            Evidence Lock ON
          </span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold font-mono-evidence text-amber-900">
            Score {analysis.readiness.score}/100
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Source Panel */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-zinc-200 bg-[#faf9f6] p-5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Raw Client Message · SRC-0
              </span>
              <span className="text-[11px] font-mono-evidence text-zinc-400">
                {BAKERY_DEMO_TEXT.length} chars
              </span>
            </div>
            <p className="rounded-xl border border-zinc-200 bg-white p-4 text-[15px] leading-7 text-zinc-800 shadow-xs">
              &ldquo;{highlightedMessage}&rdquo;
            </p>

            {activeCitation ? (
              <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-950 p-3 text-[11px] font-mono-evidence text-zinc-200">
                <div className="text-zinc-400">// Exact character slice verified</div>
                <div className="mt-1 break-all">
                  SRC-0.slice({activeCitation.start}, {activeCitation.end}) ==={' '}
                  <span className="text-emerald-400">&quot;{activeCitation.quote}&quot;</span>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <span className="font-semibold">No quote found in source.</span> BriefReady keeps
                &ldquo;{selectedField.label}&rdquo; strictly as <strong>To be confirmed</strong>.
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Click any field on the right to inspect its proof.</span>
            <Link
              href="/workspace?demo=bakery"
              className="inline-flex items-center gap-1 font-semibold text-[#0f4c5c] hover:underline shrink-0"
            >
              Open full demo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Fields Panel */}
        <div className="lg:col-span-7 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Extracted Brief (Interactive)
            </span>
            <span className="text-[11px] text-zinc-500">
              {analysis.readiness.confirmedCount} confirmed · {analysis.readiness.vagueCount} vague ·{' '}
              {analysis.readiness.missingCount} missing
            </span>
          </div>
          <div className="space-y-1.5">
            {previewFields.map((field) => {
              const isSelected = field.id === selectedId;
              const Icon =
                field.status === 'confirmed'
                  ? CheckCircle2
                  : field.status === 'vague'
                  ? AlertTriangle
                  : HelpCircle;
              const badgeColor =
                field.status === 'confirmed'
                  ? 'text-emerald-700'
                  : field.status === 'vague'
                  ? 'text-amber-700'
                  : 'text-rose-700';

              return (
                <button
                  key={field.id}
                  type="button"
                  onClick={() => setSelectedId(field.id)}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                    isSelected
                      ? 'border-[#0f4c5c] bg-[#0f4c5c]/[0.04] ring-1 ring-[#0f4c5c]/20'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${badgeColor}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111827]">{field.label}</p>
                      <p className="text-xs text-zinc-600 truncate">
                        {field.value ?? 'To be confirmed'}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {field.evidence[0] ? (
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-mono-evidence text-zinc-600">
                        [{field.evidence[0].start}–{field.evidence[0].end}]
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-rose-700">No quote</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
