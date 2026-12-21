import type { AnalysisResponsePayload, BriefDraft, ProjectType, WorkflowStep } from './types';

const STORAGE_KEY = 'briefready.drafts.v1';

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function listDrafts(): BriefDraft[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as BriefDraft[]).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch {
    return [];
  }
}

export function getDraftById(id: string): BriefDraft | null {
  const all = listDrafts();
  return all.find((d) => d.id === id) ?? null;
}

export function saveDraft(draft: BriefDraft): void {
  if (!isBrowser()) return;
  try {
    const all = listDrafts();
    const updated: BriefDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    const index = all.findIndex((d) => d.id === draft.id);
    if (index >= 0) {
      all[index] = updated;
    } else {
      all.unshift(updated);
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function deleteDraft(id: string): void {
  if (!isBrowser()) return;
  const remaining = listDrafts().filter((d) => d.id !== id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
}

export function clearAllDrafts(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function createDraftFromAnalysis(params: {
  id?: string;
  title?: string;
  clientName?: string;
  projectType: ProjectType;
  sourceText: string;
  maskingEnabled: boolean;
  analysis: AnalysisResponsePayload;
  currentStep?: WorkflowStep;
}): BriefDraft {
  const now = new Date().toISOString();
  const id = params.id ?? `br-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    id,
    title: params.title?.trim() || params.analysis.detectedTitle || 'Untitled Project Brief',
    clientName: params.clientName?.trim() || 'Client Prospect',
    projectType: params.projectType,
    createdAt: now,
    updatedAt: now,
    currentStep: params.currentStep ?? 3,
    sources: [
      {
        id: 'SRC-0',
        label: 'Initial Client Message',
        text: params.sourceText,
        maskedText: params.analysis.maskedTextPreview,
        createdAt: now,
      },
    ],
    fields: params.analysis.fields,
    vagueFlags: params.analysis.vagueFlags,
    questions: params.analysis.questions,
    readiness: params.analysis.readiness,
    injectionAlerts: params.analysis.injectionAlerts,
    maskingEnabled: params.maskingEnabled,
    maskedCount: params.analysis.maskedCount,
    mode: params.analysis.mode,
    fallbackReason: params.analysis.fallbackReason,
    changeLog: [
      {
        id: `chg-init-${Date.now()}`,
        timestamp: now,
        sourceId: 'SRC-0',
        sourceLabel: 'Initial Analysis',
        type: 'confirmed',
        fieldLabel: 'Brief Created',
        previousValue: null,
        newValue: `${params.analysis.readiness.score}/100 (${params.analysis.readiness.label})`,
        summary: `Verified ${params.analysis.readiness.confirmedCount} confirmed field(s), ${params.analysis.readiness.vagueCount} vague, and ${params.analysis.readiness.missingCount} to be confirmed.`,
      },
    ],
    history: [],
    customNotes: '',
    briefStatus: params.analysis.readiness.score >= 85 ? 'ready_to_quote' : 'draft',
  };
}
