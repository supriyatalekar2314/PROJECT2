import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  FileDown,
  Globe,
  Layers,
  Lock,
  MessageSquarePlus,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Webhook,
  Palette,
  AlertTriangle,
} from 'lucide-react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { LandingInteractivePreview } from '@/components/LandingInteractivePreview';

const WORKFLOW_STEPS = [
  { num: '01', title: 'Paste', desc: 'Drop any raw email, Slack message, or discovery note. Local-first—no account needed.' },
  { num: '02', title: 'Analyse', desc: 'Zod validation, prompt-injection scan, PII masking, and AI with deterministic fallback.' },
  { num: '03', title: 'Verify', desc: 'Evidence Lock verifies every quote verbatim at exact UTF-16 character offsets.' },
  { num: '04', title: 'Review', desc: 'Weighted readiness score across six project-type checklists plus Client Reply Loop.' },
  { num: '05', title: 'Edit', desc: 'Refine scope inline with User Edited badges, audit trail, and one-click Undo.' },
  { num: '06', title: 'Ask', desc: 'Send at most 7 prioritised client questions and export clean Markdown or PDF.' },
];

const PROJECT_TYPES_DISPLAY = [
  { icon: Globe, name: 'Website & Marketing', count: '10 checks', desc: 'Pages, CMS edits, media, ordering, domain & launch.' },
  { icon: ShoppingBag, name: 'E-commerce Store', count: '8 checks', desc: 'SKUs, platform, gateways, shipping, taxes & policies.' },
  { icon: Layers, name: 'Web App / SaaS', count: '8 checks', desc: 'Roles, auth, data model, integrations & compliance.' },
  { icon: Smartphone, name: 'Mobile App', count: '7 checks', desc: 'iOS/Android, backend API, offline, sensors & stores.' },
  { icon: Webhook, name: 'API & Integration', count: '7 checks', desc: 'Sync direction, creds, rate limits, SLA & hosting.' },
  { icon: Palette, name: 'Branding & Design', count: '7 checks', desc: 'Deliverables, audience, references, sign-off & formats.' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative bg-paper-grid border-b border-zinc-200/80 overflow-hidden">
          <div className="mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-24 lg:pb-24">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#0f4c5c]/20 bg-white/90 px-3.5 py-1 text-xs font-medium text-[#0f4c5c] shadow-xs mb-6">
                <Lock className="h-3.5 w-3.5" />
                Deterministic Evidence Lock · Privacy-first MVP
              </div>

              <h1 className="font-serif-display text-5xl sm:text-6xl lg:text-7xl tracking-tight text-[#111827] leading-[1.03]">
                Clarity Before Code.{' '}
                <span className="italic text-[#0f4c5c]">No Quote, No Claim.</span>
              </h1>

              <p className="mt-6 text-lg text-zinc-600 leading-relaxed max-w-2xl mx-auto">
                Turn vague client emails into verified, quote-ready project briefs. BriefReady locks
                every confirmed fact to an exact source quotation and character offset—keeping
                guesses strictly marked <strong>To be confirmed</strong>.
              </p>

              <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/workspace?demo=bakery"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f4c5c] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#0f4c5c]/15 transition-all hover:bg-[#0b3a47]"
                >
                  <Sparkles className="h-4 w-4" />
                  Run the Bakery Demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/workspace"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-6 py-3.5 text-sm font-semibold text-zinc-900 shadow-xs transition-all hover:bg-zinc-50"
                >
                  Paste a Client Message
                </Link>
                <Link
                  href="/dashboard"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-medium text-zinc-600 hover:text-[#0f4c5c]"
                >
                  Open Dashboard
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  No account required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Works offline / rule-only fallback
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  PII masked before AI calls
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Markdown &amp; PDF export
                </span>
              </div>
            </div>

            {/* Interactive Bakery Evidence Lock Preview */}
            <div className="mt-14 mx-auto max-w-5xl">
              <LandingInteractivePreview />
            </div>
          </div>
        </section>

        {/* Why BriefReady: 3 Pillars */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-4">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold text-[#111827]">Deterministic Evidence Lock</h2>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                Every claim is verified programmatically with{' '}
                <code className="font-mono-evidence text-xs bg-zinc-100 px-1 py-0.5 rounded">
                  source.slice(start, end) === quote
                </code>
                . Any AI output without an exact verbatim match is rejected before you ever see it.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 mb-4">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold text-[#111827]">Vague &amp; Missing Detection</h2>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                Flags slippery terms like <em>&ldquo;ASAP&rdquo;</em>, <em>&ldquo;modern&rdquo;</em>,{' '}
                <em>&ldquo;simple&rdquo;</em>, and <em>&ldquo;next week&rdquo;</em> with exact
                offsets—and separates real gaps like budget or payment gateways into actionable
                follow-ups.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f4c5c]/10 text-[#0f4c5c] mb-4">
                <MessageSquarePlus className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold text-[#111827]">Client Reply Loop + Undo</h2>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                Paste the client&apos;s reply to resolve open items with new source citations (
                <code className="font-mono-evidence text-xs bg-zinc-100 px-1 py-0.5 rounded">
                  REPLY-1
                </code>
                ), review an itemized Change Log, and roll back any step with one-click Undo.
              </p>
            </div>
          </div>
        </section>

        {/* Six-Step Workflow */}
        <section className="border-y border-zinc-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0f4c5c]">
                Six-Step Workflow
              </p>
              <h2 className="mt-2 font-serif-display text-4xl text-[#111827]">
                From messy email to quote-ready scope in minutes.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {WORKFLOW_STEPS.map((s) => (
                <div
                  key={s.num}
                  className="rounded-2xl border border-zinc-200 bg-[#faf9f6] p-5 hover:border-[#0f4c5c]/40 transition-colors"
                >
                  <span className="font-mono-evidence text-xs font-semibold text-[#0f4c5c]">
                    STEP {s.num}
                  </span>
                  <h3 className="mt-2 text-lg font-semibold text-[#111827]">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Six Project-Type Checklists */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0f4c5c]">
                Readiness Checklists
              </p>
              <h2 className="mt-2 font-serif-display text-4xl text-[#111827]">
                Weighted scoring for six project types.
              </h2>
            </div>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f4c5c] hover:underline"
            >
              Start a brief
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PROJECT_TYPES_DISPLAY.map(({ icon: Icon, name, count, desc }) => (
              <div
                key={name}
                className="rounded-2xl border border-zinc-200 bg-white p-5 flex items-start gap-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-[#0f4c5c]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#111827]">{name}</h3>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-mono-evidence text-zinc-600">
                      {count}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-600 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy & Security Banner */}
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-[#0f4c5c] p-8 sm:p-12 text-white relative overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-100 mb-4">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Security &amp; Privacy Architecture
                </span>
                <h2 className="font-serif-display text-4xl leading-tight">
                  Built for real agency client data—with zero accounts or hidden storage.
                </h2>
                <p className="mt-3 text-sm text-white/80 leading-relaxed max-w-2xl">
                  Drafts stay in your browser. API routes enforce Zod validation, per-IP rate
                  limiting, reversible PII masking, XML delimiter prompt-injection defense, and
                  automatic rule-only fallback when no AI key is configured.
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-col gap-3">
                <Link
                  href="/workspace?demo=bakery"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#0f4c5c] hover:bg-zinc-100 transition-colors"
                >
                  Try Bakery Demo Now
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors"
                >
                  <FileDown className="h-4 w-4" />
                  View Local Drafts
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
