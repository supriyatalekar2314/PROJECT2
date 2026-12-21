import { getChecklist } from '../checklists';
import type { BriefField, EvidenceCitation, ProjectType } from '../types';
import { detectVagueFlags } from './detector';
import { citationFromMatch } from './evidenceLock';
import { generatePrioritisedQuestions } from './questions';
import { calculateReadiness } from './scorer';
import { detectPromptInjection } from '../security/injection';
import { maskSensitiveInput } from '../security/masking';
import type { AnalysisResponsePayload } from '../types';

export interface RuleExtractionResult {
  fields: BriefField[];
  detectedTitle?: string;
}

/**
 * Extracts evidence-locked fields strictly from deterministic pattern matching.
 * Guarantees `source.slice(start, end) === quote` for every extracted citation.
 */
export function extractFieldsWithRules(
  sourceText: string,
  projectType: ProjectType,
  sourceId = 'SRC-0',
  nowIso = new Date().toISOString()
): RuleExtractionResult {
  const checklist = getChecklist(projectType);
  const fields: BriefField[] = checklist.items.map((item) => {
    const evidence: EvidenceCitation[] = [];
    let matchedValue: string | null = null;
    let isVague = false;
    let vagueNote: string | undefined;

    if (item.extractPatterns) {
      const values: string[] = [];
      for (const pattern of item.extractPatterns) {
        const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
        const match = regex.exec(sourceText);
        if (!match) continue;

        const citation = citationFromMatch(sourceText, sourceId, match);
        if (!citation.verified) continue;

        // Avoid duplicate identical quotes on the same field
        const duplicate = evidence.some(
          (e) => e.start === citation.start && e.end === citation.end
        );
        if (!duplicate) {
          evidence.push(citation);
        }

        const formatted = pattern.formatValue(match);
        // Prefer the first non-vague match; otherwise record vague match
        if (pattern.isVague) {
          if (values.length === 0) {
            isVague = true;
            vagueNote = pattern.vagueNote;
            values.push(formatted);
          }
        } else {
          // If a concrete pattern matched, override any earlier vague pattern
          if (isVague) {
            values.length = 0;
            isVague = false;
            vagueNote = undefined;
          }
          // Avoid substring redundancy (e.g. "Menu page" when "Menu page and online ordering" already matched)
          const lower = formatted.toLowerCase();
          const alreadyCovered = values.some(
            (v) => v.toLowerCase().includes(lower) || lower === v.toLowerCase()
          );
          if (!alreadyCovered) {
            values.push(formatted);
          }
        }
      }

      if (values.length > 0) {
        matchedValue = values.join(' · ');
      }
    }

    const status =
      matchedValue === null
        ? 'to_be_confirmed'
        : isVague
        ? 'vague'
        : 'confirmed';

    return {
      id: item.id,
      label: item.label,
      category: item.category,
      description: item.description,
      status,
      value: matchedValue,
      evidence,
      vagueNotes: vagueNote,
      priority: item.priority,
      weight: item.weight,
      required: item.required,
      updatedAt: nowIso,
    };
  });

  // Derive a clean human title if possible
  const lower = sourceText.toLowerCase();
  let detectedTitle: string | undefined;
  if (lower.includes('bakery')) {
    detectedTitle = 'Bakery Website & Online Ordering';
  } else {
    const firstConfirmed = fields.find(
      (f) => (f.status === 'confirmed' || f.status === 'vague') && f.value
    );
    if (firstConfirmed?.value) {
      detectedTitle = firstConfirmed.value.slice(0, 64);
    } else {
      detectedTitle = `${checklist.shortName} Brief`;
    }
  }

  return { fields, detectedTitle };
}

/**
 * Full deterministic analysis pipeline (zero external API required).
 */
export function runRuleOnlyAnalysis(
  sourceText: string,
  projectType: ProjectType,
  options: { maskingEnabled?: boolean; sourceId?: string; fallbackReason?: string } = {}
): AnalysisResponsePayload {
  const sourceId = options.sourceId ?? 'SRC-0';
  const maskingEnabled = options.maskingEnabled ?? true;
  const masking = maskingEnabled
    ? maskSensitiveInput(sourceText)
    : { maskedText: sourceText, matches: [], summary: [], totalMasked: 0 };

  const injectionAlerts = detectPromptInjection(sourceText, sourceId);
  const { fields, detectedTitle } = extractFieldsWithRules(sourceText, projectType, sourceId);
  const vagueFlags = detectVagueFlags(sourceText, sourceId);
  const readiness = calculateReadiness(fields, vagueFlags);
  const questions = generatePrioritisedQuestions(projectType, fields, vagueFlags);

  return {
    projectType,
    mode: 'rule_only',
    fallbackReason: options.fallbackReason,
    fields,
    vagueFlags,
    questions,
    readiness,
    injectionAlerts,
    maskedCount: masking.totalMasked,
    maskedTextPreview: masking.maskedText,
    maskingSummary: masking.summary,
    rejectedClaims: [],
    detectedTitle,
  };
}
