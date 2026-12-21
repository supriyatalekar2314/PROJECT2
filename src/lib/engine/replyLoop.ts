import type {
  BriefDraft,
  BriefField,
  BriefSnapshot,
  ChangeLogEntry,
  ProjectType,
  SourceSegment,
  VagueFlag,
} from '../types';
import { detectVagueFlags } from './detector';
import { generatePrioritisedQuestions } from './questions';
import { extractFieldsWithRules } from './ruleAnalyser';
import { calculateReadiness } from './scorer';
import { detectPromptInjection } from '../security/injection';
import { maskSensitiveInput } from '../security/masking';

export interface MergeReplyInput {
  replyText: string;
  projectType: ProjectType;
  existingSources: SourceSegment[];
  existingFields: BriefField[];
  existingVagueFlags: VagueFlag[];
  maskingEnabled?: boolean;
  /** Optional pre-verified fields extracted from AI (already Evidence-Lock checked against replySource.id) */
  replyFieldsOverride?: BriefField[];
  replyVagueFlagsOverride?: VagueFlag[];
  nowIso?: string;
}

export interface MergeReplyResult {
  replySource: SourceSegment;
  fields: BriefField[];
  vagueFlags: VagueFlag[];
  questions: ReturnType<typeof generatePrioritisedQuestions>;
  readiness: ReturnType<typeof calculateReadiness>;
  injectionAlerts: ReturnType<typeof detectPromptInjection>;
  changeEntries: ChangeLogEntry[];
  maskedCount: number;
}

/**
 * Merges a new Client Reply into the existing brief state:
 * - Assigns a unique source ID (`REPLY-1`, `REPLY-2`, ...)
 * - Keeps all prior verified citations intact
 * - Upgrades `to_be_confirmed` and `vague` fields when concrete reply evidence arrives
 * - Marks resolved vague flags when their related field becomes `confirmed`
 * - Produces an itemized Change Log for full auditability
 */
export function mergeClientReply(input: MergeReplyInput): MergeReplyResult {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const replyNumber = input.existingSources.filter((s) => s.id.startsWith('REPLY-')).length + 1;
  const replyId = `REPLY-${replyNumber}`;
  const replyLabel = `Client Reply #${replyNumber}`;

  const masking =
    input.maskingEnabled === false
      ? { maskedText: input.replyText, matches: [], summary: [], totalMasked: 0 }
      : maskSensitiveInput(input.replyText);

  const replySource: SourceSegment = {
    id: replyId,
    label: replyLabel,
    text: input.replyText,
    maskedText: masking.maskedText,
    createdAt: nowIso,
  };

  const injectionAlerts = detectPromptInjection(input.replyText, replyId);

  const replyExtracted = input.replyFieldsOverride
    ? { fields: input.replyFieldsOverride }
    : extractFieldsWithRules(input.replyText, input.projectType, replyId, nowIso);

  const replyFieldMap = new Map(replyExtracted.fields.map((f) => [f.id, f]));
  const changeEntries: ChangeLogEntry[] = [];
  const resolvedFieldIds = new Set<string>();

  const mergedFields: BriefField[] = input.existingFields.map((existing) => {
    const candidate = replyFieldMap.get(existing.id);
    if (!candidate || candidate.status === 'to_be_confirmed' || candidate.evidence.length === 0) {
      return existing;
    }

    const previousValue = existing.value;
    const previousStatus = existing.status;

    // Preserve user_edited values, but append new verified citation as supporting evidence
    if (existing.status === 'user_edited') {
      const combinedEvidence = [...existing.evidence, ...candidate.evidence];
      changeEntries.push({
        id: `chg-${replyId}-${existing.id}-ev`,
        timestamp: nowIso,
        sourceId: replyId,
        sourceLabel: replyLabel,
        type: 'evidence_added',
        fieldId: existing.id,
        fieldLabel: existing.label,
        previousValue,
        newValue: candidate.value,
        previousStatus,
        newStatus: existing.status,
        summary: `Added reply quote to manually edited "${existing.label}" (kept manual value).`,
        evidence: candidate.evidence[0],
      });
      return {
        ...existing,
        evidence: combinedEvidence,
        updatedAt: nowIso,
      };
    }

    // Upgrade missing -> confirmed or vague
    if (existing.status === 'to_be_confirmed') {
      if (candidate.status === 'confirmed') resolvedFieldIds.add(existing.id);
      changeEntries.push({
        id: `chg-${replyId}-${existing.id}`,
        timestamp: nowIso,
        sourceId: replyId,
        sourceLabel: replyLabel,
        type: 'confirmed',
        fieldId: existing.id,
        fieldLabel: existing.label,
        previousValue: null,
        newValue: candidate.value,
        previousStatus,
        newStatus: candidate.status,
        summary: `Newly ${candidate.status === 'confirmed' ? 'confirmed' : 'partially noted'} from ${replyLabel}: "${candidate.value}".`,
        evidence: candidate.evidence[0],
      });
      return {
        ...existing,
        status: candidate.status,
        value: candidate.value,
        evidence: candidate.evidence,
        vagueNotes: candidate.vagueNotes,
        updatedAt: nowIso,
      };
    }

    // Upgrade vague -> confirmed when client provides concrete answer
    if (existing.status === 'vague' && candidate.status === 'confirmed') {
      resolvedFieldIds.add(existing.id);
      changeEntries.push({
        id: `chg-${replyId}-${existing.id}`,
        timestamp: nowIso,
        sourceId: replyId,
        sourceLabel: replyLabel,
        type: 'vague_resolved',
        fieldId: existing.id,
        fieldLabel: existing.label,
        previousValue,
        newValue: candidate.value,
        previousStatus,
        newStatus: 'confirmed',
        summary: `Resolved vague "${existing.label}" with concrete evidence from ${replyLabel}: "${candidate.value}".`,
        evidence: candidate.evidence[0],
      });
      return {
        ...existing,
        status: 'confirmed',
        value: candidate.value,
        evidence: [...existing.evidence, ...candidate.evidence],
        vagueNotes: undefined,
        updatedAt: nowIso,
      };
    }

    // Update confirmed -> updated if reply adds new value details
    if (candidate.value && candidate.value !== existing.value) {
      const mergedValue = existing.value
        ? existing.value.toLowerCase().includes(candidate.value.toLowerCase())
          ? existing.value
          : `${existing.value} · ${candidate.value}`
        : candidate.value;

      changeEntries.push({
        id: `chg-${replyId}-${existing.id}`,
        timestamp: nowIso,
        sourceId: replyId,
        sourceLabel: replyLabel,
        type: 'updated',
        fieldId: existing.id,
        fieldLabel: existing.label,
        previousValue,
        newValue: mergedValue,
        previousStatus,
        newStatus: existing.status,
        summary: `Updated "${existing.label}" with new details from ${replyLabel}.`,
        evidence: candidate.evidence[0],
      });

      return {
        ...existing,
        value: mergedValue,
        evidence: [...existing.evidence, ...candidate.evidence],
        updatedAt: nowIso,
      };
    }

    return existing;
  });

  // Resolve matching existing vague flags and add any new vague flags from the reply
  const updatedExistingFlags: VagueFlag[] = input.existingVagueFlags.map((flag) => {
    if (!flag.resolved && flag.relatedFieldId && resolvedFieldIds.has(flag.relatedFieldId)) {
      return {
        ...flag,
        resolved: true,
        resolvedBySourceId: replyId,
      };
    }
    return flag;
  });

  const newVagueFlags = input.replyVagueFlagsOverride ?? detectVagueFlags(input.replyText, replyId);
  for (const nf of newVagueFlags) {
    changeEntries.push({
      id: `chg-${replyId}-${nf.id}`,
      timestamp: nowIso,
      sourceId: replyId,
      sourceLabel: replyLabel,
      type: 'vague_added',
      fieldId: nf.relatedFieldId,
      fieldLabel: `Vague term: "${nf.term}"`,
      previousValue: null,
      newValue: nf.term,
      summary: `Flagged vague wording "${nf.term}" in ${replyLabel}.`,
      evidence: nf.citation,
    });
  }

  const allVagueFlags = [...updatedExistingFlags, ...newVagueFlags];
  const readiness = calculateReadiness(mergedFields, allVagueFlags);
  const questions = generatePrioritisedQuestions(input.projectType, mergedFields, allVagueFlags);

  return {
    replySource,
    fields: mergedFields,
    vagueFlags: allVagueFlags,
    questions,
    readiness,
    injectionAlerts,
    changeEntries,
    maskedCount: masking.totalMasked,
  };
}

export function createBriefSnapshot(draft: BriefDraft, label: string): BriefSnapshot {
  return {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    createdAt: new Date().toISOString(),
    sources: JSON.parse(JSON.stringify(draft.sources)),
    fields: JSON.parse(JSON.stringify(draft.fields)),
    vagueFlags: JSON.parse(JSON.stringify(draft.vagueFlags)),
    questions: JSON.parse(JSON.stringify(draft.questions)),
    readiness: JSON.parse(JSON.stringify(draft.readiness)),
    injectionAlerts: JSON.parse(JSON.stringify(draft.injectionAlerts)),
    mode: draft.mode,
    fallbackReason: draft.fallbackReason,
  };
}

export function restoreLatestSnapshot(draft: BriefDraft): BriefDraft | null {
  if (draft.history.length === 0) return null;
  const latest = draft.history[draft.history.length - 1];
  const remaining = draft.history.slice(0, -1);

  return {
    ...draft,
    sources: latest.sources,
    fields: latest.fields,
    vagueFlags: latest.vagueFlags,
    questions: latest.questions,
    readiness: latest.readiness,
    injectionAlerts: latest.injectionAlerts,
    mode: latest.mode,
    fallbackReason: latest.fallbackReason,
    history: remaining,
    updatedAt: new Date().toISOString(),
    changeLog: [
      {
        id: `chg-undo-${Date.now()}`,
        timestamp: new Date().toISOString(),
        sourceLabel: 'Undo Action',
        type: 'updated',
        fieldLabel: 'Brief State',
        previousValue: `${draft.readiness.score}/100`,
        newValue: `${latest.readiness.score}/100`,
        summary: `Reverted to snapshot: "${latest.label}".`,
      },
      ...draft.changeLog,
    ],
  };
}
