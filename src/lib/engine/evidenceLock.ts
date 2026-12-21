import type { EvidenceCitation, SourceSegment } from '../types';

export interface VerificationResult {
  valid: boolean;
  citation: EvidenceCitation | null;
  reason?: string;
}

/**
 * Deterministic Evidence Lock:
 * No Quote, No Claim.
 *
 * A citation is ONLY verified when `sourceText.slice(start, end) === quote` verbatim.
 * If offsets are missing or slightly shifted (e.g. returned by an LLM), we search for
 * an exact, verbatim case-sensitive match in `sourceText`. If none exists, the claim
 * is deterministically rejected.
 */
export function verifyEvidenceCitation(
  sourceText: string,
  sourceId: string,
  quote: string,
  proposedStart?: number,
  proposedEnd?: number
): VerificationResult {
  if (!quote || quote.trim().length === 0) {
    return { valid: false, citation: null, reason: 'Empty quote — rejected by Evidence Lock.' };
  }

  // 1. Exact offset verification (strictest path)
  if (
    typeof proposedStart === 'number' &&
    typeof proposedEnd === 'number' &&
    Number.isInteger(proposedStart) &&
    Number.isInteger(proposedEnd) &&
    proposedStart >= 0 &&
    proposedEnd <= sourceText.length &&
    proposedEnd > proposedStart
  ) {
    const slice = sourceText.slice(proposedStart, proposedEnd);
    if (slice === quote) {
      return {
        valid: true,
        citation: {
          sourceId,
          quote,
          start: proposedStart,
          end: proposedEnd,
          verified: true,
        },
      };
    }
  }

  // 2. Relocate exact verbatim substring (handles LLM character-count drift without relaxing verbatim requirement)
  const exactIndex = sourceText.indexOf(quote);
  if (exactIndex !== -1) {
    return {
      valid: true,
      citation: {
        sourceId,
        quote,
        start: exactIndex,
        end: exactIndex + quote.length,
        verified: true,
      },
    };
  }

  // 3. Try trimmed quote only if trimmed quote appears verbatim
  const trimmed = quote.trim();
  if (trimmed.length > 0 && trimmed !== quote) {
    const trimIndex = sourceText.indexOf(trimmed);
    if (trimIndex !== -1) {
      return {
        valid: true,
        citation: {
          sourceId,
          quote: trimmed,
          start: trimIndex,
          end: trimIndex + trimmed.length,
          verified: true,
        },
      };
    }
  }

  return {
    valid: false,
    citation: null,
    reason: `Quote "${quote.slice(0, 60)}" not found verbatim in ${sourceId}.`,
  };
}

/**
 * Re-verifies an existing EvidenceCitation against the array of SourceSegments.
 * Used during audit views, imports, and tests.
 */
export function auditCitationAgainstSources(
  citation: EvidenceCitation,
  sources: SourceSegment[]
): boolean {
  const src = sources.find((s) => s.id === citation.sourceId);
  if (!src) return false;
  if (citation.start < 0 || citation.end > src.text.length || citation.end <= citation.start) {
    return false;
  }
  return src.text.slice(citation.start, citation.end) === citation.quote;
}

/**
 * Helper to construct a guaranteed-verified citation from a RegExpMatchArray.
 */
export function citationFromMatch(
  sourceText: string,
  sourceId: string,
  match: RegExpMatchArray
): EvidenceCitation {
  const start = match.index ?? 0;
  const quote = match[0];
  const end = start + quote.length;
  const verified = sourceText.slice(start, end) === quote;
  return { sourceId, quote, start, end, verified };
}
