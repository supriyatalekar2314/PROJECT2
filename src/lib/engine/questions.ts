import { getChecklist } from '../checklists';
import type { BriefField, ClientQuestion, PriorityLevel, ProjectType, VagueFlag } from '../types';

export const MAX_CLIENT_QUESTIONS = 7;

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  critical: 0,
  high: 1,
  medium: 2,
};

interface QuestionCandidate {
  id: string;
  priority: PriorityLevel;
  question: string;
  whyItMatters: string;
  relatedFieldId?: string;
  relatedFieldLabel?: string;
  sourceTrigger?: string;
  weight: number;
}

/**
 * Generates at most 7 prioritised, non-redundant client clarification questions.
 * Strict order: Critical missing -> Critical vague -> High missing -> High vague -> Medium.
 */
export function generatePrioritisedQuestions(
  projectType: ProjectType,
  fields: BriefField[],
  vagueFlags: VagueFlag[]
): ClientQuestion[] {
  const checklist = getChecklist(projectType);
  const itemMap = new Map(checklist.items.map((item) => [item.id, item]));
  const candidates: QuestionCandidate[] = [];
  const coveredFieldIds = new Set<string>();

  // 1. Missing and vague checklist fields
  for (const field of fields) {
    if (field.status === 'confirmed' || field.status === 'user_edited') continue;
    const def = itemMap.get(field.id);
    const matchingFlag = vagueFlags.find((f) => !f.resolved && f.relatedFieldId === field.id);

    const question =
      field.status === 'vague' && matchingFlag
        ? matchingFlag.clarificationPrompt
        : def?.questionTemplate ?? `Could you clarify the requirements for ${field.label}?`;

    const whyItMatters =
      def?.whyItMatters ??
      'Resolving this prevents scope assumptions and surprise change requests.';

    const sourceTrigger =
      field.status === 'vague' && field.evidence[0]
        ? `Clarifying quote: "${field.evidence[0].quote}"`
        : matchingFlag
        ? `Flagged phrase: "${matchingFlag.term}"`
        : 'Missing from client message (To be confirmed)';

    candidates.push({
      id: `q-field-${field.id}`,
      priority: field.priority,
      question,
      whyItMatters,
      relatedFieldId: field.id,
      relatedFieldLabel: field.label,
      sourceTrigger,
      weight: field.weight + (field.status === 'to_be_confirmed' ? 2 : 0),
    });
    coveredFieldIds.add(field.id);
  }

  // 2. Any unresolved vague flags not already covered by a missing/vague field
  for (const flag of vagueFlags) {
    if (flag.resolved) continue;
    if (flag.relatedFieldId && coveredFieldIds.has(flag.relatedFieldId)) continue;
    candidates.push({
      id: `q-vague-${flag.id}`,
      priority: flag.term.toLowerCase() === 'asap' ? 'critical' : 'medium',
      question: flag.clarificationPrompt,
      whyItMatters: flag.reason,
      relatedFieldId: flag.relatedFieldId,
      relatedFieldLabel: flag.relatedFieldId ? itemMap.get(flag.relatedFieldId)?.label : 'Clarity Check',
      sourceTrigger: `Flagged phrase: "${flag.term}"`,
      weight: 6,
    });
    if (flag.relatedFieldId) coveredFieldIds.add(flag.relatedFieldId);
  }

  // Sort deterministically: priority asc, then weight desc, then id asc
  candidates.sort((a, b) => {
    const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (pDiff !== 0) return pDiff;
    const wDiff = b.weight - a.weight;
    if (wDiff !== 0) return wDiff;
    return a.id.localeCompare(b.id);
  });

  // Deduplicate similar questions and cap strictly at 7
  const seenNormalized = new Set<string>();
  const finalQuestions: ClientQuestion[] = [];

  for (const c of candidates) {
    if (finalQuestions.length >= MAX_CLIENT_QUESTIONS) break;
    const norm = c.question.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
    if (seenNormalized.has(norm)) continue;
    seenNormalized.add(norm);
    finalQuestions.push({
      id: c.id,
      priority: c.priority,
      rank: finalQuestions.length + 1,
      question: c.question,
      whyItMatters: c.whyItMatters,
      relatedFieldId: c.relatedFieldId,
      relatedFieldLabel: c.relatedFieldLabel,
      sourceTrigger: c.sourceTrigger,
      included: true,
    });
  }

  return finalQuestions;
}
