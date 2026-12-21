import type { VagueFlag } from '../types';
import { citationFromMatch } from './evidenceLock';

interface VagueRule {
  termLabel: string;
  regex: RegExp;
  reason: string;
  clarificationPrompt: string;
  relatedFieldId?: string;
}

const VAGUE_RULES: VagueRule[] = [
  {
    termLabel: 'ASAP',
    regex: /\bASAP\b|\bas soon as possible\b|\bright away\b|\burgent(?:ly)?\b/gi,
    reason: 'No concrete calendar launch date or hard milestone is specified.',
    clarificationPrompt: 'What exact target date are you aiming for, and is there a fixed event behind it?',
    relatedFieldId: 'timeline',
  },
  {
    termLabel: 'modern',
    regex: /\bmodern\b/gi,
    reason: 'Subjective aesthetic descriptor with no visual references or brand examples.',
    clarificationPrompt: 'Could you share 2–3 websites whose look and feel match what you mean by "modern"?',
    relatedFieldId: 'design_direction',
  },
  {
    termLabel: 'simple',
    regex: /\bsimple\b|\beasy to use\b|\bstraightforward\b/gi,
    reason: 'Broad usability goal without defining specific roles, workflows, or training limits.',
    clarificationPrompt: 'What makes editing feel simple for your team (e.g., spreadsheet-like price rows or one-click toggle)?',
    relatedFieldId: 'cms_editing',
  },
  {
    termLabel: 'next week',
    regex: /\bnext week\b|\bnext month\b|\bin a few days\b|\blater\b|\bshortly\b/gi,
    reason: 'Relative timing phrase without a firm delivery date or asset checklist.',
    clarificationPrompt: 'What exact date can we expect those assets, and will they be final and edited?',
    relatedFieldId: 'media_assets',
  },
  {
    termLabel: 'clean / nice',
    regex: /\bclean\b|\bnice\b|\bsleek\b|\bawesome\b|\bprofessional-looking\b|\buser-friendly\b/gi,
    reason: 'Subjective quality adjective that different stakeholders interpret differently.',
    clarificationPrompt: 'Can you share reference examples showing the visual tone you want to match?',
    relatedFieldId: 'design_direction',
  },
  {
    termLabel: 'fast / soon',
    regex: /\bsoon\b|\bfast\b|\bquickly\b/gi,
    reason: 'Ambiguous pace or performance expectation lacking measurable target or date.',
    clarificationPrompt: 'Could you specify a concrete deadline or measurable speed benchmark?',
    relatedFieldId: 'timeline',
  },
  {
    termLabel: 'affordable / cheap',
    regex: /\baffordable\b|\bcheap\b|\bbudget-friendly\b|\breasonable price\b|\bnot too expensive\b/gi,
    reason: 'Open-ended price sensitivity with no actual budget figure or range.',
    clarificationPrompt: 'What numerical budget range fits this project?',
    relatedFieldId: 'budget',
  },
  {
    termLabel: 'holiday rush',
    regex: /\bholiday rush\b|\bend of year\b|\bbefore summer\b/gi,
    reason: 'Seasonal deadline lacking a fixed go-live date.',
    clarificationPrompt: 'What exact calendar date before that season must the site be live?',
    relatedFieldId: 'timeline',
  },
  {
    termLabel: 'maybe / probably / etc.',
    regex: /\bmaybe\b|\bprobably\b|\bpossibly\b|\betc\.?\b|\bsomething like\b/gi,
    reason: 'Tentative or open-ended wording that leaves scope boundaries unclear.',
    clarificationPrompt: 'Should this item be firmly included in v1 scope or moved to a later phase?',
  },
];

export function detectVagueFlags(sourceText: string, sourceId = 'SRC-0'): VagueFlag[] {
  const flags: VagueFlag[] = [];
  const seenOffsets = new Set<string>();
  let count = 0;

  for (const rule of VAGUE_RULES) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(sourceText)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const key = `${start}:${end}`;
      if (seenOffsets.has(key)) continue;
      seenOffsets.add(key);

      count += 1;
      const citation = citationFromMatch(sourceText, sourceId, match);
      flags.push({
        id: `vague-${sourceId}-${count}`,
        term: match[0],
        reason: rule.reason,
        clarificationPrompt: rule.clarificationPrompt,
        citation,
        relatedFieldId: rule.relatedFieldId,
        resolved: false,
      });
    }
  }

  flags.sort((a, b) => a.citation.start - b.citation.start);
  return flags;
}
