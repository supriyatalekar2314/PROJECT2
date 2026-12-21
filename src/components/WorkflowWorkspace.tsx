'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileText,
  HelpCircle,
  Lock,
  MessageSquarePlus,
  PenLine,
  Printer,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PROJECT_CHECKLISTS, PROJECT_TYPES, getChecklist } from '@/lib/checklists';
import { DEMO_PRESETS, BAKERY_DEMO_TEXT, BAKERY_SAMPLE_REPLY } from '@/lib/demo';
import { calculateReadiness } from '@/lib/engine/scorer';
import { createBriefSnapshot, restoreLatestSnapshot } from '@/lib/engine/replyLoop';
import {
  downloadMarkdownFile,
  downloadPdfFile,
  formatBriefMarkdown,
  formatClientQuestionsMessage,
} from '@/lib/export';
import { detectPromptInjection } from '@/lib/security/injection';
import { maskSensitiveInput } from '@/lib/security/masking';
import { createDraftFromAnalysis, deleteDraft, getDraftById, saveDraft } from '@/lib/storage';
import type {
  AnalysisResponsePayload,
  BriefDraft,
  BriefField,
  EvidenceCitation,
  FieldStatus,
  ProjectType,
  ReplyResponsePayload,
  WorkflowStep,
} from '@/lib/types';
import { ChangeLogPanel } from './ChangeLogPanel';
import { EvidenceModal } from './EvidenceModal';
import { SourceHighlighter } from './SourceHighlighter';
import { ReadinessGauge } from './ui/ReadinessGauge';
import { FieldStatusBadge, PriorityBadge } from './ui/StatusBadge';
import { Toast, type ToastMessage } from './ui/Toast';

const STEPS: Array<{ step: WorkflowStep; label: string; shortDesc: string }> = [
  { step: 1, label: 'Paste', shortDesc: 'Client message' },
  { step: 2, label: 'Analyse', shortDesc: 'Security & extraction' },
  { step: 3, label: 'Verify', shortDesc: 'Evidence Lock' },
  { step: 4, label: 'Review', shortDesc: 'Checklist & Reply Loop' },
  { step: 5, label: 'Edit', shortDesc: 'Adjust brief fields' },
  { step: 6, label: 'Ask', shortDesc: 'Max 7 questions & export' },
];

const PIPELINE_STAGES = [
  'Validating input with Zod schema',
  'Scanning for prompt-injection patterns',
  'Masking emails, phones, tokens & keys',
  'Running structured AI or deterministic rule-only engine',
  'Enforcing Evidence Lock (exact quote & offset slice check)',
  'Scoring readiness checklist & prioritising up to 7 questions',
];

export function WorkflowWorkspace({
  draftId,
  initialDemo,
}: {
  draftId?: string;
  initialDemo?: string;
}) {
  const [step, setStep] = useState<WorkflowStep>(1);
  const [draft, setDraft] = useState<BriefDraft | null>(null);
  const [loadingDraft, setLoadingDraft] = useState<boolean>(Boolean(draftId));

  // Step 1 form state
  const [projectType, setProjectType] = useState<ProjectType>('website');
  const [titleInput, setTitleInput] = useState<string>('');
  const [clientNameInput, setClientNameInput] = useState<string>('');
  const [sourceText, setSourceText] = useState<string>('');
  const [maskingEnabled, setMaskingEnabled] = useState<boolean>(true);
  const [preferAi, setPreferAi] = useState<boolean>(true);
  const [showMaskedPaste, setShowMaskedPaste] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 2 analysis progress state
  const [isAnalysing, setIsAnalysing] = useState<boolean>(false);
  const [pipelineIndex, setPipelineIndex] = useState<number>(0);

  // Verify / Review interactive state
  const [activeCitation, setActiveCitation] = useState<EvidenceCitation | null>(null);
  const [modalEvidence, setModalEvidence] = useState<{
    citation: EvidenceCitation;
    fieldLabel: string;
  } | null>(null);
  const [showMaskedSources, setShowMaskedSources] = useState<boolean>(false);
  const [fieldFilter, setFieldFilter] = useState<'all' | FieldStatus>('all');
  const [rejectedClaims, setRejectedClaims] = useState<
    Array<{ fieldId: string; claimedValue: string; badQuote: string; reason: string }>
  >([]);

  // Client Reply Loop state
  const [replyText, setReplyText] = useState<string>('');
  const [isSubmittingReply, setIsSubmittingReply] = useState<boolean>(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  // Edit tab inline state
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [editStatus, setEditStatus] = useState<FieldStatus>('user_edited');
  const [editNote, setEditNote] = useState<string>('');

  // Server health info
  const [serverMode, setServerMode] = useState<'ai_verified' | 'rule_only'>('rule_only');
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: `${Date.now()}-${Math.random()}`, text, tone });
  }, []);

  // Load server mode (never exposes keys)
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.mode) setServerMode(data.mode);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load existing draft OR demo preset
  useEffect(() => {
    if (draftId) {
      const existing = getDraftById(draftId);
      if (existing) {
        setDraft(existing);
        setProjectType(existing.projectType);
        setTitleInput(existing.title);
        setClientNameInput(existing.clientName);
        setSourceText(existing.sources[0]?.text ?? '');
        setMaskingEnabled(existing.maskingEnabled);
        setStep(existing.currentStep >= 2 ? existing.currentStep : 3);
      } else {
        setErrorMsg('Draft not found in browser storage. Starting a fresh brief.');
      }
      setLoadingDraft(false);
      return;
    }

    if (initialDemo) {
      const preset =
        DEMO_PRESETS.find((p) => p.id.startsWith(initialDemo)) ?? DEMO_PRESETS[0];
      setProjectType(preset.projectType);
      setTitleInput(preset.title);
      setClientNameInput(preset.clientName);
      setSourceText(preset.text);
      setReplyText('');
    }
    setLoadingDraft(false);
  }, [draftId, initialDemo]);

  // Persist draft edits cleanly to browser localStorage
  const persistDraft = useCallback((next: BriefDraft) => {
    setDraft(next);
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => saveDraft(next), 150);
  }, []);

  // Live pre-analysis security preview
  const liveMaskPreview = useMemo(() => maskSensitiveInput(sourceText), [sourceText]);
  const liveInjectionPreview = useMemo(
    () => (sourceText.length > 0 ? detectPromptInjection(sourceText, 'SRC-0') : []),
    [sourceText]
  );

  const handleLoadPreset = (presetId: string) => {
    const preset = DEMO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setProjectType(preset.projectType);
    setTitleInput(preset.title);
    setClientNameInput(preset.clientName);
    setSourceText(preset.text);
    setErrorMsg(null);
    notify(`Loaded "${preset.label}"`, 'info');
  };

  const handleAnalyse = async () => {
    const trimmed = sourceText.trim();
    if (trimmed.length < 10) {
      setErrorMsg('Please paste at least 10 characters of client text to analyse.');
      return;
    }
    setErrorMsg(null);
    setStep(2);
    setIsAnalysing(true);
    setPipelineIndex(0);

    const stageTimer = setInterval(() => {
      setPipelineIndex((prev) => Math.min(PIPELINE_STAGES.length - 1, prev + 1));
    }, 180);

    try {
      const res = await fetch('/api/analyse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceText: trimmed,
          projectType,
          maskingEnabled,
          preferAi,
          sourceId: 'SRC-0',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        clearInterval(stageTimer);
        setIsAnalysing(false);
        setStep(1);
        setErrorMsg(data?.error ?? 'Analysis failed. Please check your input.');
        return;
      }

      const analysis = data as AnalysisResponsePayload;
      setRejectedClaims(analysis.rejectedClaims ?? []);

      const newDraft = createDraftFromAnalysis({
        id: draft?.id,
        title: titleInput.trim() || analysis.detectedTitle,
        clientName: clientNameInput.trim() || 'Client Prospect',
        projectType,
        sourceText: trimmed,
        maskingEnabled,
        analysis,
        currentStep: 3,
      });

      saveDraft(newDraft);
      setDraft(newDraft);
      setTitleInput(newDraft.title);
      setClientNameInput(newDraft.clientName);

      // Brief crisp visual beat so the user sees Evidence Lock complete
      await new Promise((r) => setTimeout(r, 420));
      clearInterval(stageTimer);
      setPipelineIndex(PIPELINE_STAGES.length);
      setIsAnalysing(false);
      setStep(3);
      notify(
        analysis.mode === 'ai_verified'
          ? 'Analysed with AI + Evidence Lock verification.'
          : 'Analysed with deterministic rule-only engine.'
      );
    } catch {
      clearInterval(stageTimer);
      setIsAnalysing(false);
      setStep(1);
      setErrorMsg('Network error reaching /api/analyse. Please try again.');
    }
  };

  const handleSubmitReply = async () => {
    if (!draft) return;
    const trimmed = replyText.trim();
    if (trimmed.length < 4) {
      setReplyError('Paste a client reply (at least 4 characters) before re-analysing.');
      return;
    }

    setReplyError(null);
    setIsSubmittingReply(true);

    try {
      const res = await fetch('/api/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          replyText: trimmed,
          projectType: draft.projectType,
          maskingEnabled: draft.maskingEnabled,
          preferAi,
          existingSources: draft.sources,
          existingFields: draft.fields,
          existingVagueFlags: draft.vagueFlags,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReplyError(data?.error ?? 'Could not process reply.');
        setIsSubmittingReply(false);
        return;
      }

      const payload = data as ReplyResponsePayload;
      const snapshot = createBriefSnapshot(
        draft,
        `Before ${payload.replySource.label}`
      );

      const updated: BriefDraft = {
        ...draft,
        sources: [...draft.sources, payload.replySource],
        fields: payload.fields,
        vagueFlags: payload.vagueFlags,
        questions: payload.questions,
        readiness: payload.readiness,
        injectionAlerts: [...draft.injectionAlerts, ...payload.injectionAlerts],
        maskedCount: draft.maskedCount + payload.maskedCount,
        changeLog: [...payload.changeEntries, ...draft.changeLog],
        history: [...draft.history, snapshot],
        briefStatus: payload.readiness.score >= 85 ? 'ready_to_quote' : draft.briefStatus,
        updatedAt: new Date().toISOString(),
      };

      saveDraft(updated);
      setDraft(updated);
      setReplyText('');
      setIsSubmittingReply(false);
      if (payload.rejectedClaims?.length) {
        setRejectedClaims((prev) => [...prev, ...payload.rejectedClaims]);
      }
      notify(
        `${payload.replySource.label} merged: ${payload.changeEntries.length} change(s) logged. Score ${draft.readiness.score} → ${payload.readiness.score}.`
      );
    } catch {
      setReplyError('Network error processing client reply.');
      setIsSubmittingReply(false);
    }
  };

  const handleUndo = () => {
    if (!draft) return;
    const reverted = restoreLatestSnapshot(draft);
    if (!reverted) return;
    saveDraft(reverted);
    setDraft(reverted);
    notify('Reverted to previous brief snapshot.', 'info');
  };

  const startEditField = (field: BriefField) => {
    setEditingFieldId(field.id);
    setEditValue(field.value ?? '');
    setEditStatus(field.status === 'to_be_confirmed' ? 'user_edited' : field.status);
    setEditNote(field.userNote ?? '');
  };

  const saveFieldEdit = (fieldId: string) => {
    if (!draft) return;
    const target = draft.fields.find((f) => f.id === fieldId);
    if (!target) return;

    const snapshot = createBriefSnapshot(draft, `Before editing "${target.label}"`);
    const cleaned = editValue.trim();
    const nextStatus: FieldStatus =
      cleaned.length === 0
        ? 'to_be_confirmed'
        : editStatus === 'to_be_confirmed'
        ? 'user_edited'
        : cleaned !== target.value && target.status !== 'vague'
        ? 'user_edited'
        : editStatus;

    const nextFields = draft.fields.map((f) =>
      f.id === fieldId
        ? {
            ...f,
            value: cleaned.length === 0 ? null : cleaned,
            status: nextStatus,
            userNote: editNote.trim() || undefined,
            editedByUser: nextStatus === 'user_edited' || f.editedByUser,
            updatedAt: new Date().toISOString(),
          }
        : f
    );

    const readiness = calculateReadiness(nextFields, draft.vagueFlags);
    const updated: BriefDraft = {
      ...draft,
      fields: nextFields,
      readiness,
      history: [...draft.history, snapshot],
      changeLog: [
        {
          id: `chg-edit-${Date.now()}`,
          timestamp: new Date().toISOString(),
          sourceLabel: 'Manual Edit',
          type: 'field_edited',
          fieldId,
          fieldLabel: target.label,
          previousValue: target.value,
          newValue: cleaned || null,
          previousStatus: target.status,
          newStatus: nextStatus,
          summary: `Edited "${target.label}" (${nextStatus === 'user_edited' ? 'marked User Edited to preserve Evidence Lock clarity' : nextStatus}).`,
        },
        ...draft.changeLog,
      ],
      updatedAt: new Date().toISOString(),
    };

    saveDraft(updated);
    setDraft(updated);
    setEditingFieldId(null);
    notify(`Saved changes to "${target.label}".`);
  };

  const handleResetFieldToTbc = (fieldId: string) => {
    if (!draft) return;
    const target = draft.fields.find((f) => f.id === fieldId);
    if (!target) return;
    const snapshot = createBriefSnapshot(draft, `Before resetting "${target.label}"`);
    const nextFields = draft.fields.map((f) =>
      f.id === fieldId
        ? {
            ...f,
            value: null,
            status: 'to_be_confirmed' as const,
            evidence: [],
            vagueNotes: undefined,
            editedByUser: false,
            updatedAt: new Date().toISOString(),
          }
        : f
    );
    const updated: BriefDraft = {
      ...draft,
      fields: nextFields,
      readiness: calculateReadiness(nextFields, draft.vagueFlags),
      history: [...draft.history, snapshot],
      changeLog: [
        {
          id: `chg-reset-${Date.now()}`,
          timestamp: new Date().toISOString(),
          sourceLabel: 'Manual Reset',
          type: 'field_edited',
          fieldId,
          fieldLabel: target.label,
          previousValue: target.value,
          newValue: null,
          summary: `Reset "${target.label}" to To be confirmed.`,
        },
        ...draft.changeLog,
      ],
      updatedAt: new Date().toISOString(),
    };
    saveDraft(updated);
    setDraft(updated);
    notify(`Reset "${target.label}" to To be confirmed.`, 'info');
  };

  const handleToggleQuestion = (qId: string) => {
    if (!draft) return;
    const next = draft.questions.map((q) =>
      q.id === qId ? { ...q, included: !q.included } : q
    );
    persistDraft({ ...draft, questions: next });
  };

  const handleUpdateQuestionText = (qId: string, text: string) => {
    if (!draft) return;
    const next = draft.questions.map((q) => (q.id === qId ? { ...q, question: text } : q));
    persistDraft({ ...draft, questions: next });
  };

  const handleMoveQuestion = (index: number, direction: -1 | 1) => {
    if (!draft) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= draft.questions.length) return;
    const copy = [...draft.questions];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    const reranked = copy.map((q, idx) => ({ ...q, rank: idx + 1 }));
    persistDraft({ ...draft, questions: reranked });
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied to clipboard.`);
    } catch {
      notify('Clipboard unavailable — please select text manually.', 'warning');
    }
  };

  const handleExportMd = () => {
    if (!draft) return;
    downloadMarkdownFile(draft);
    notify('Downloaded Markdown (.md) report.');
  };

  const handleExportPdf = async () => {
    if (!draft) return;
    setExportingPdf(true);
    try {
      await downloadPdfFile(draft);
      notify('Downloaded PDF (.pdf) report.');
    } catch {
      notify('Failed to generate PDF — try Print or Markdown export.', 'warning');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDeleteCurrentDraft = () => {
    if (!draft) return;
    deleteDraft(draft.id);
    setDraft(null);
    setSourceText('');
    setTitleInput('');
    setClientNameInput('');
    setStep(1);
    notify('Draft deleted from browser storage.', 'info');
  };

  const goToStep = (next: WorkflowStep) => {
    if (next > 1 && !draft && !isAnalysing) {
      notify('Analyse a client message first to unlock later steps.', 'info');
      return;
    }
    setStep(next);
    if (draft) {
      persistDraft({ ...draft, currentStep: next });
    }
  };

  const fieldCitationsForHighlighter = useMemo(() => {
    if (!draft) return [];
    const list: Array<{ citation: EvidenceCitation; fieldLabel: string; isVague?: boolean }> = [];
    for (const f of draft.fields) {
      for (const c of f.evidence) {
        list.push({
          citation: c,
          fieldLabel: f.label,
          isVague: f.status === 'vague',
        });
      }
    }
    return list;
  }, [draft]);

  const filteredFields = useMemo(() => {
    if (!draft) return [];
    if (fieldFilter === 'all') return draft.fields;
    return draft.fields.filter((f) => f.status === fieldFilter);
  }, [draft, fieldFilter]);

  if (loadingDraft) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-zinc-500">
        Loading draft from browser storage…
      </div>
    );
  }

  const checklistDef = getChecklist(draft?.projectType ?? projectType);
  const includedQuestionsCount = draft
    ? draft.questions.filter((q) => q.included).slice(0, 7).length
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 pb-20">
      {/* Top workspace bar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6 no-print">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1">
            <Link href="/dashboard" className="inline-flex items-center gap-1 hover:text-[#0f4c5c]">
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <span>/</span>
            <span className="font-medium text-zinc-700">{checklistDef.shortName}</span>
            {draft && (
              <>
                <span>/</span>
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <Save className="h-3 w-3" /> Saved locally
                </span>
              </>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111827] truncate">
            {draft ? draft.title : 'New Evidence-Locked Brief'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {draft && (
            <>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  draft.mode === 'ai_verified'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-zinc-200 bg-white text-zinc-700'
                }`}
                title={draft.fallbackReason}
              >
                <Lock className="h-3 w-3" />
                {draft.mode === 'ai_verified' ? 'AI Verified' : 'Rule-Only Fallback'}
              </span>
              <button
                type="button"
                onClick={handleExportMd}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <Download className="h-3.5 w-3.5" />
                .md
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" />
                {exportingPdf ? 'PDF…' : 'PDF'}
              </button>
              {draft.history.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Undo
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 6-Step Horizontal Stepper */}
      <nav aria-label="Six-step brief workflow" className="mb-7 no-print overflow-x-auto">
        <ol className="flex min-w-[640px] items-center gap-1.5 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xs">
          {STEPS.map((s) => {
            const isCurrent = step === s.step;
            const isDone = draft ? s.step < step : false;
            const isLocked = s.step > 1 && !draft && !isAnalysing;
            return (
              <li key={s.step} className="flex-1">
                <button
                  type="button"
                  onClick={() => goToStep(s.step)}
                  disabled={isLocked}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-all ${
                    isCurrent
                      ? 'bg-[#0f4c5c] text-white shadow-xs'
                      : isDone
                      ? 'bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70'
                      : isLocked
                      ? 'text-zinc-400 cursor-not-allowed'
                      : 'text-zinc-700 hover:bg-zinc-100'
                  }`}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold font-mono-evidence ${
                      isCurrent
                        ? 'bg-white/20 text-white'
                        : isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-200/80 text-zinc-600'
                    }`}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5" /> : s.step}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold leading-tight">{s.label}</div>
                    <div
                      className={`text-[10px] truncate ${
                        isCurrent ? 'text-white/80' : 'text-zinc-500'
                      }`}
                    >
                      {s.shortDesc}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* STEP 1: PASTE */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#111827]">
                    1. Paste the raw client message
                  </h2>
                  <p className="text-sm text-zinc-500">
                    Emails, Slack threads, WhatsApp notes, or discovery summaries. No account needed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleLoadPreset('bakery-demo')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f4c5c]/25 bg-[#0f4c5c]/5 px-3 py-1.5 text-xs font-semibold text-[#0f4c5c] hover:bg-[#0f4c5c]/10"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Load Bakery Demo
                </button>
              </div>

              {/* Project Type selector */}
              <div className="mb-5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                  Project Type Checklist (6 options)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PROJECT_TYPES.map((pt) => {
                    const def = PROJECT_CHECKLISTS[pt];
                    const active = projectType === pt;
                    return (
                      <button
                        key={pt}
                        type="button"
                        onClick={() => setProjectType(pt)}
                        className={`rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[#0f4c5c] bg-[#0f4c5c]/5 ring-1 ring-[#0f4c5c]/20'
                            : 'border-zinc-200 bg-[#faf9f6] hover:border-zinc-300'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#111827]">
                          {def.shortName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-500">
                          {def.items.length} checklist items
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div>
                  <label
                    htmlFor="brief-title"
                    className="block text-xs font-medium text-zinc-700 mb-1"
                  >
                    Brief Title (optional)
                  </label>
                  <input
                    id="brief-title"
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="Auto-detected from message"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#0f4c5c] focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="client-name"
                    className="block text-xs font-medium text-zinc-700 mb-1"
                  >
                    Client Name (optional)
                  </label>
                  <input
                    id="client-name"
                    type="text"
                    value={clientNameInput}
                    onChange={(e) => setClientNameInput(e.target.value)}
                    placeholder="e.g. Sunnyside Bakery"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#0f4c5c] focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/15"
                  />
                </div>
              </div>

              <div className="mb-3">
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="source-message"
                    className="block text-xs font-medium text-zinc-700"
                  >
                    Client Request Text
                  </label>
                  <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                    {liveMaskPreview.totalMasked > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowMaskedPaste((v) => !v)}
                        className="font-medium text-[#0f4c5c] hover:underline"
                      >
                        {showMaskedPaste ? 'Hide' : 'Preview'} {liveMaskPreview.totalMasked} masked item(s)
                      </button>
                    )}
                    <span className="font-mono-evidence">{sourceText.length}/15,000</span>
                  </div>
                </div>
                <textarea
                  id="source-message"
                  rows={7}
                  value={sourceText}
                  onChange={(e) => {
                    setSourceText(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={BAKERY_DEMO_TEXT}
                  className="w-full rounded-xl border border-zinc-300 bg-[#faf9f6] p-3.5 text-[15px] leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-[#0f4c5c] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/15"
                />
              </div>

              {showMaskedPaste && liveMaskPreview.totalMasked > 0 && (
                <div className="mb-4 rounded-xl border border-[#0f4c5c]/20 bg-[#0f4c5c]/[0.03] p-3.5">
                  <p className="text-[11px] font-semibold text-[#0f4c5c] mb-1">
                    Masked Preview (sent safely if AI is enabled)
                  </p>
                  <p className="font-mono-evidence text-xs text-zinc-700 whitespace-pre-wrap">
                    {liveMaskPreview.maskedText}
                  </p>
                </div>
              )}

              {liveInjectionPreview.length > 0 && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-start gap-2.5">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-rose-700" />
                  <div>
                    <p className="font-semibold">
                      Prompt-injection pattern detected ({liveInjectionPreview.length})
                    </p>
                    <p className="mt-0.5 text-rose-800">
                      This message will be strictly sandboxed inside untrusted XML delimiters and
                      checked against deterministic Evidence Lock rules.
                    </p>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={maskingEnabled}
                      onChange={(e) => setMaskingEnabled(e.target.checked)}
                      className="rounded border-zinc-300 text-[#0f4c5c] focus:ring-[#0f4c5c]"
                    />
                    <span>Mask PII &amp; secrets</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferAi}
                      onChange={(e) => setPreferAi(e.target.checked)}
                      className="rounded border-zinc-300 text-[#0f4c5c] focus:ring-[#0f4c5c]"
                    />
                    <span>
                      Use AI when configured{' '}
                      <span className="text-zinc-400">
                        ({serverMode === 'ai_verified' ? 'ready' : 'rule-only fallback active'})
                      </span>
                    </span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleAnalyse}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f4c5c] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0b3a47]"
                >
                  Analyse &amp; Lock Evidence
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right sidebar: Presets & Privacy Guarantees */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                Quick-Load Sample Requests
              </h3>
              <div className="space-y-2">
                {DEMO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset.id)}
                    className="w-full rounded-xl border border-zinc-200 bg-[#faf9f6] p-3 text-left transition-colors hover:border-[#0f4c5c]/50 hover:bg-white"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#111827]">{preset.label}</span>
                      <span className="rounded bg-zinc-200/70 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                        {PROJECT_CHECKLISTS[preset.projectType].shortName}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500 line-clamp-2">{preset.text}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-5">
              <div className="flex items-center gap-2 text-emerald-900 mb-2">
                <ShieldCheck className="h-4 w-4" />
                <h3 className="text-sm font-semibold">Privacy &amp; Safety Built In</h3>
              </div>
              <ul className="space-y-2 text-xs text-emerald-900/90 leading-relaxed">
                <li>• <strong>No Quote, No Claim:</strong> AI cannot confirm any fact without a verbatim slice.</li>
                <li>• <strong>Local-first MVP:</strong> Drafts live only in your browser&apos;s <code className="font-mono-evidence">localStorage</code>.</li>
                <li>• <strong>Input Masking:</strong> Emails, phones, cards, SSNs, and API keys are redacted before AI calls.</li>
                <li>• <strong>Rule-only fallback:</strong> Runs 100% deterministically with zero API keys needed.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: ANALYSE */}
      {step === 2 && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f4c5c] text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">
                {isAnalysing ? 'Running Evidence Lock Pipeline…' : 'Analysis Complete'}
              </h2>
              <p className="text-xs text-zinc-500">
                Checking every claim verbatim against source character offsets.
              </p>
            </div>
          </div>

          <ol className="space-y-3">
            {PIPELINE_STAGES.map((label, idx) => {
              const done = idx < pipelineIndex || !isAnalysing;
              const active = idx === pipelineIndex && isAnalysing;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-all ${
                    done
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                      : active
                      ? 'border-[#0f4c5c]/40 bg-[#0f4c5c]/5 text-[#0f4c5c] font-medium'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-400'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
                  ) : active ? (
                    <span className="h-4 w-4 shrink-0 rounded-full border-2 border-[#0f4c5c] border-t-transparent animate-spin" />
                  ) : (
                    <span className="h-4 w-4 shrink-0 rounded-full border border-zinc-300" />
                  )}
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>

          {!isAnalysing && draft && (
            <div className="mt-6 flex items-center justify-between">
              <button
                type="button"
                onClick={handleAnalyse}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Re-run analysis
              </button>
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0f4c5c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b3a47]"
              >
                Inspect Evidence Lock
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: VERIFY */}
      {step === 3 && draft && (
        <div className="space-y-5">
          {/* Alerts */}
          {draft.injectionAlerts.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-rose-700 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-900">
                <p className="font-semibold">
                  {draft.injectionAlerts.length} prompt-injection alert(s) neutralised
                </p>
                <p className="mt-1">
                  Suspicious text was isolated inside untrusted delimiters and prevented from
                  bypassing Evidence Lock:
                </p>
                <ul className="mt-1.5 space-y-0.5 font-mono-evidence">
                  {draft.injectionAlerts.map((a) => (
                    <li key={a.id}>
                      • [{a.sourceId} {a.start}–{a.end}] {a.patternLabel}: &quot;{a.matchedText}&quot;
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {rejectedClaims.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p className="font-semibold">
                Evidence Lock rejected {rejectedClaims.length} unverified AI claim(s)
              </p>
              <ul className="mt-1.5 space-y-1">
                {rejectedClaims.map((rc, idx) => (
                  <li key={idx}>
                    • <strong>{rc.fieldId}</strong>: claimed &quot;{rc.claimedValue}&quot; — {rc.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Mode / Summary strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
            <ReadinessGauge readiness={draft.readiness} />
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="rounded-xl border border-zinc-200 bg-[#faf9f6] px-3.5 py-2">
                <span className="text-zinc-500">Verified quotes</span>
                <div className="font-mono-evidence text-base font-semibold text-emerald-700">
                  {draft.readiness.verifiedQuotesCount}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-[#faf9f6] px-3.5 py-2">
                <span className="text-zinc-500">Vague flags</span>
                <div className="font-mono-evidence text-base font-semibold text-amber-700">
                  {draft.vagueFlags.filter((v) => !v.resolved).length}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-[#faf9f6] px-3.5 py-2">
                <span className="text-zinc-500">Masked PII</span>
                <div className="font-mono-evidence text-base font-semibold text-[#0f4c5c]">
                  {draft.maskedCount}
                </div>
              </div>
              <button
                type="button"
                onClick={() => goToStep(4)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3a47]"
              >
                Continue to Review
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Highlighted Original Sources */}
            <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#111827]">
                  Source Messages ({draft.sources.length})
                </h3>
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="text-xs font-medium text-[#0f4c5c] hover:underline"
                >
                  Edit source / new brief
                </button>
              </div>
              {draft.sources.map((src) => (
                <SourceHighlighter
                  key={src.id}
                  source={src}
                  fieldCitations={fieldCitationsForHighlighter}
                  vagueFlags={draft.vagueFlags}
                  activeCitation={activeCitation}
                  showMasked={showMaskedSources}
                  onToggleMasked={() => setShowMaskedSources((v) => !v)}
                  onSelectCitation={(citation, fieldLabel) => {
                    setActiveCitation(citation);
                    setModalEvidence({ citation, fieldLabel });
                  }}
                />
              ))}

              {/* Vague terms panel */}
              {draft.vagueFlags.filter((v) => !v.resolved).length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-900 mb-2.5 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Detected Vague Language
                  </h4>
                  <ul className="space-y-2">
                    {draft.vagueFlags
                      .filter((v) => !v.resolved)
                      .map((vf) => (
                        <li
                          key={vf.id}
                          className="rounded-lg border border-amber-200/80 bg-white p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-amber-900">
                              &ldquo;{vf.term}&rdquo;
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCitation(vf.citation);
                                setModalEvidence({
                                  citation: vf.citation,
                                  fieldLabel: `Vague term: "${vf.term}"`,
                                });
                              }}
                              className="font-mono-evidence text-[10px] text-[#0f4c5c] hover:underline"
                            >
                              {vf.citation.sourceId} [{vf.citation.start}–{vf.citation.end}]
                            </button>
                          </div>
                          <p className="mt-1 text-zinc-600">{vf.reason}</p>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Right: Field-by-Field Evidence Ledger */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#111827]">
                  Evidence Lock Field Ledger
                </h3>
                <div className="flex flex-wrap gap-1">
                  {(['all', 'confirmed', 'vague', 'to_be_confirmed', 'user_edited'] as const).map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFieldFilter(f)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          fieldFilter === f
                            ? 'bg-[#0f4c5c] text-white'
                            : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        {f === 'all'
                          ? `All (${draft.fields.length})`
                          : f === 'to_be_confirmed'
                          ? 'Missing'
                          : f === 'user_edited'
                          ? 'Edited'
                          : f.charAt(0).toUpperCase() + f.slice(1)}
                      </button>
                    )
                  )}
                </div>
              </div>

              {filteredFields.length === 0 ? (
                <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
                  No fields match this filter.
                </div>
              ) : (
                filteredFields.map((field) => (
                  <div
                    key={field.id}
                    onMouseEnter={() => {
                      if (field.evidence[0]) setActiveCitation(field.evidence[0]);
                    }}
                    onMouseLeave={() => setActiveCitation(null)}
                    className={`rounded-xl border bg-white p-4 transition-all ${
                      field.status === 'confirmed'
                        ? 'border-emerald-200/80 hover:border-emerald-400'
                        : field.status === 'vague'
                        ? 'border-amber-200/80 hover:border-amber-400'
                        : field.status === 'user_edited'
                        ? 'border-sky-200/80 hover:border-sky-400'
                        : 'border-zinc-200 hover:border-rose-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-semibold text-[#111827]">{field.label}</h4>
                          <PriorityBadge priority={field.priority} />
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-0.5">{field.category} · Weight {field.weight}</p>
                      </div>
                      <FieldStatusBadge status={field.status} />
                    </div>

                    <div className="mt-2.5 text-sm font-medium text-[#111827]">
                      {field.value ?? (
                        <span className="italic font-normal text-rose-700">To be confirmed</span>
                      )}
                    </div>

                    {field.vagueNotes && (
                      <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">
                        {field.vagueNotes}
                      </p>
                    )}

                    {field.evidence.length > 0 ? (
                      <div className="mt-3 space-y-1.5">
                        {field.evidence.map((ev, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setActiveCitation(ev);
                              setModalEvidence({ citation: ev, fieldLabel: field.label });
                            }}
                            className="w-full flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-[#faf9f6] px-3 py-2 text-left text-xs hover:border-[#0f4c5c] transition-colors"
                          >
                            <span className="truncate text-zinc-700">
                              <span className="font-semibold text-emerald-700 mr-1.5">
                                {ev.sourceId}
                              </span>
                              &ldquo;{ev.quote}&rdquo;
                            </span>
                            <span className="shrink-0 font-mono-evidence text-[10px] text-[#0f4c5c] bg-white border border-zinc-200 rounded px-1.5 py-0.5">
                              [{ev.start}–{ev.end}]
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] text-zinc-400">
                        No exact source quotation found — Evidence Lock prevents guessing.
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: REVIEW & CLIENT REPLY LOOP */}
      {step === 4 && draft && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Readiness Overview + Checklist */}
            <div className="lg:col-span-7 space-y-5">
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                  <ReadinessGauge readiness={draft.readiness} size="lg" />
                  <div className="space-y-2 text-right">
                    <div className="text-xs font-medium text-zinc-500">
                      Checklist: {checklistDef.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => goToStep(5)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      Edit Brief
                    </button>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden flex">
                  <div
                    className="bg-emerald-600 transition-all duration-500"
                    style={{
                      width: `${((draft.readiness.confirmedCount + draft.readiness.userEditedCount) / draft.readiness.totalItems) * 100}%`,
                    }}
                  />
                  <div
                    className="bg-amber-400 transition-all duration-500"
                    style={{
                      width: `${(draft.readiness.vagueCount / draft.readiness.totalItems) * 100}%`,
                    }}
                  />
                </div>

                <div className="mt-5 divide-y divide-zinc-100">
                  {draft.fields.map((field) => (
                    <div
                      key={field.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {field.status === 'confirmed' || field.status === 'user_edited' ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : field.status === 'vague' ? (
                          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                        ) : (
                          <HelpCircle className="h-4 w-4 text-rose-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#111827]">{field.label}</div>
                          <div className="text-xs text-zinc-500 truncate max-w-md">
                            {field.value ?? 'To be confirmed'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono-evidence text-zinc-400">
                          {field.weight} pts
                        </span>
                        <FieldStatusBadge status={field.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Client Reply Loop + Change Log */}
            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-2xl border border-[#0f4c5c]/25 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <MessageSquarePlus className="h-4.5 w-4.5 text-[#0f4c5c]" />
                    <h3 className="text-sm font-semibold text-[#111827]">Client Reply Loop</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const preset = DEMO_PRESETS.find((p) => p.projectType === draft.projectType);
                      setReplyText(preset?.sampleReply ?? BAKERY_SAMPLE_REPLY);
                    }}
                    className="text-[11px] font-semibold text-[#0f4c5c] hover:underline"
                  >
                    Load sample reply
                  </button>
                </div>
                <p className="text-xs text-zinc-500 mb-3">
                  Paste the client&apos;s follow-up email or chat reply. BriefReady will append a new
                  source citation (<code className="font-mono-evidence">REPLY-{draft.sources.filter((s) => s.id.startsWith('REPLY-')).length + 1}</code>),
                  update verified fields, log every change, and let you Undo.
                </p>
                <textarea
                  rows={5}
                  value={replyText}
                  onChange={(e) => {
                    setReplyText(e.target.value);
                    if (replyError) setReplyError(null);
                  }}
                  placeholder="Paste the client's answers here (e.g. budget, launch date, payment provider)..."
                  className="w-full rounded-xl border border-zinc-300 bg-[#faf9f6] p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#0f4c5c] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]/15"
                />
                {replyError && (
                  <p className="mt-2 text-xs font-medium text-rose-700">{replyError}</p>
                )}
                <button
                  type="button"
                  onClick={handleSubmitReply}
                  disabled={isSubmittingReply}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f4c5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3a47] disabled:opacity-60"
                >
                  {isSubmittingReply ? (
                    <>
                      <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      Re-analysing &amp; Merging…
                    </>
                  ) : (
                    <>
                      Merge Client Reply &amp; Update Score
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>

              <ChangeLogPanel
                entries={draft.changeLog}
                canUndo={draft.history.length > 0}
                undoLabel={draft.history[draft.history.length - 1]?.label}
                onUndo={handleUndo}
                onInspectCitation={(citation, fieldLabel) =>
                  setModalEvidence({ citation, fieldLabel })
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 5: EDIT */}
      {step === 5 && draft && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg font-semibold text-[#111827]">5. Edit Brief</h2>
                <p className="text-xs text-zinc-500">
                  Manually edited fields are clearly labelled <strong>User Edited</strong> so
                  source-quoted facts stay unmistakably distinct from team assumptions.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDeleteCurrentDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Draft
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Brief Title</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => persistDraft({ ...draft, title: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-[#0f4c5c] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Client Name</label>
                <input
                  type="text"
                  value={draft.clientName}
                  onChange={(e) => persistDraft({ ...draft, clientName: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-[#0f4c5c] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Brief Status</label>
                <select
                  value={draft.briefStatus}
                  onChange={(e) =>
                    persistDraft({
                      ...draft,
                      briefStatus: e.target.value as BriefDraft['briefStatus'],
                    })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-[#0f4c5c] focus:outline-none"
                >
                  <option value="draft">Draft</option>
                  <option value="verified">Evidence Verified</option>
                  <option value="sent_questions">Questions Sent</option>
                  <option value="ready_to_quote">Ready to Quote</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {draft.fields.map((field) => {
                const isEditing = editingFieldId === field.id;
                return (
                  <div
                    key={field.id}
                    className="rounded-xl border border-zinc-200 bg-[#faf9f6] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#111827]">{field.label}</span>
                        <FieldStatusBadge status={field.status} />
                      </div>
                      <div className="flex items-center gap-2">
                        {!isEditing && (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditField(field)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                            >
                              <PenLine className="h-3 w-3" />
                              Edit
                            </button>
                            {field.value && (
                              <button
                                type="button"
                                onClick={() => handleResetFieldToTbc(field.id)}
                                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs text-rose-700 hover:bg-rose-50"
                              >
                                Reset to TBC
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {!isEditing ? (
                      <div className="mt-2 space-y-1">
                        <p className="text-sm text-zinc-800">
                          {field.value ?? (
                            <span className="italic text-rose-700">To be confirmed</span>
                          )}
                        </p>
                        {field.userNote && (
                          <p className="text-xs text-zinc-500">Note: {field.userNote}</p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3 rounded-lg border border-zinc-200 bg-white p-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                              Field Value (leave blank for To be confirmed)
                            </label>
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm focus:border-[#0f4c5c] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                              Status
                            </label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as FieldStatus)}
                              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm focus:border-[#0f4c5c] focus:outline-none"
                            >
                              <option value="user_edited">User Edited</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="vague">Vague</option>
                              <option value="to_be_confirmed">To be confirmed</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                            Internal Note (optional)
                          </label>
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="e.g. Confirmed on discovery call"
                            className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm focus:border-[#0f4c5c] focus:outline-none"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingFieldId(null)}
                            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveFieldEdit(field.id)}
                            className="rounded-lg bg-[#0f4c5c] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0b3a47]"
                          >
                            Save Field
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6">
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                Internal Project Notes
              </label>
              <textarea
                rows={4}
                value={draft.customNotes}
                onChange={(e) => persistDraft({ ...draft, customNotes: e.target.value })}
                placeholder="Add risks, technical assumptions, or estimator notes to include in Markdown export…"
                className="w-full rounded-xl border border-zinc-300 bg-[#faf9f6] p-3 text-sm text-zinc-900 focus:border-[#0f4c5c] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => goToStep(6)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f4c5c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3a47]"
              >
                Review Client Questions &amp; Export
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 6: ASK & EXPORT */}
      {step === 6 && draft && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#111827]">
                    6. Prioritised Client Questions
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Capped strictly at <strong>7 questions max</strong> so clients actually reply.
                  </p>
                </div>
                <span className="rounded-full border border-[#0f4c5c]/20 bg-[#0f4c5c]/5 px-3 py-1 text-xs font-semibold font-mono-evidence text-[#0f4c5c]">
                  {includedQuestionsCount} / 7 included
                </span>
              </div>

              {draft.questions.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center text-sm text-emerald-900">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600 mb-2" />
                  No open questions! All checklist items are confirmed or clarified.
                </div>
              ) : (
                <ol className="space-y-3">
                  {draft.questions.slice(0, 7).map((q, idx) => (
                    <li
                      key={q.id}
                      className={`rounded-xl border p-3.5 transition-all ${
                        q.included
                          ? 'border-zinc-200 bg-[#faf9f6]'
                          : 'border-zinc-200/70 bg-zinc-50 opacity-55'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={q.included}
                          onChange={() => handleToggleQuestion(q.id)}
                          aria-label={`Include question ${idx + 1}`}
                          className="mt-1 rounded border-zinc-300 text-[#0f4c5c] focus:ring-[#0f4c5c]"
                        />
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold font-mono-evidence text-zinc-500">
                              Q{idx + 1}
                            </span>
                            <PriorityBadge priority={q.priority} />
                            {q.relatedFieldLabel && (
                              <span className="text-[11px] font-medium text-zinc-600">
                                {q.relatedFieldLabel}
                              </span>
                            )}
                            <div className="ml-auto flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleMoveQuestion(idx, -1)}
                                disabled={idx === 0}
                                aria-label={`Move question ${idx + 1} up`}
                                className="rounded p-1 text-zinc-500 hover:bg-zinc-200/70 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveQuestion(idx, 1)}
                                disabled={idx === draft.questions.slice(0, 7).length - 1}
                                aria-label={`Move question ${idx + 1} down`}
                                className="rounded p-1 text-zinc-500 hover:bg-zinc-200/70 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={q.question}
                            onChange={(e) => handleUpdateQuestionText(q.id, e.target.value)}
                            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#0f4c5c] focus:outline-none"
                          />
                          <p className="text-[11px] text-zinc-500">
                            <strong className="text-zinc-700">Why it matters:</strong> {q.whyItMatters}
                            {q.sourceTrigger ? ` · ${q.sourceTrigger}` : ''}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          {/* Right column: Copy preview + Export buttons */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[#111827]">Ready-to-Send Email</h3>
              <pre className="rounded-xl border border-zinc-200 bg-[#faf9f6] p-3.5 text-xs leading-relaxed text-zinc-800 whitespace-pre-wrap font-sans max-h-64 overflow-y-auto">
                {formatClientQuestionsMessage(draft)}
              </pre>
              <button
                type="button"
                onClick={() =>
                  handleCopy(formatClientQuestionsMessage(draft), 'Client questions')
                }
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f4c5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3a47]"
              >
                <ClipboardCopy className="h-4 w-4" />
                Copy Questions Message
              </button>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#111827]">Export Full Brief</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleExportMd}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-[#faf9f6] px-4 py-2.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-100"
                >
                  <Download className="h-4 w-4 text-[#0f4c5c]" />
                  Export Markdown (.md)
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={exportingPdf}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-[#faf9f6] px-4 py-2.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 disabled:opacity-50"
                >
                  <FileText className="h-4 w-4 text-[#0f4c5c]" />
                  {exportingPdf ? 'Generating PDF…' : 'Export PDF (.pdf)'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(formatBriefMarkdown(draft), 'Full Markdown brief')
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copy Brief Text
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Report
                </button>
              </div>
              <button
                type="button"
                onClick={() => goToStep(4)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#0f4c5c]/30 bg-[#0f4c5c]/5 px-4 py-2.5 text-xs font-semibold text-[#0f4c5c] hover:bg-[#0f4c5c]/10"
              >
                <MessageSquarePlus className="h-4 w-4" />
                Got a client reply? Open Reply Loop
              </button>
            </div>
          </div>
        </div>
      )}

      <EvidenceModal
        citation={modalEvidence?.citation ?? null}
        fieldLabel={modalEvidence?.fieldLabel}
        sources={draft?.sources ?? []}
        onClose={() => setModalEvidence(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
