import type { MaskingMatch } from '../types';

interface MaskPattern {
  type: MaskingMatch['type'];
  label: string;
  regex: RegExp;
}

const MASK_PATTERNS: MaskPattern[] = [
  {
    type: 'api_key',
    label: 'API_KEY',
    // OpenAI / Anthropic / GitHub / Stripe / AWS style secrets
    regex: /\b(?:sk-[a-zA-Z0-9_-]{16,}|pk_(?:live|test)_[a-zA-Z0-9]{16,}|ghp_[a-zA-Z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,})\b/g,
  },
  {
    type: 'url_token',
    label: 'URL_TOKEN',
    regex: /([?&](?:token|api_key|apikey|key|secret|sig|signature|auth|password)=)([^&\s]+)/gi,
  },
  {
    type: 'email',
    label: 'EMAIL',
    regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
  },
  {
    type: 'ssn',
    label: 'SSN',
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
  },
  {
    type: 'card',
    label: 'CARD',
    regex: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
  },
  {
    type: 'phone',
    label: 'PHONE',
    // International or North American / standard phone formats (avoid matching prices/dates/short numbers)
    regex: /(?<!\w)(?:\+?\d{1,3}[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}(?!\w)/g,
  },
];

export interface MaskingResult {
  maskedText: string;
  matches: MaskingMatch[];
  summary: Array<{ type: MaskingMatch['type']; count: number }>;
  totalMasked: number;
}

/**
 * Masks PII and secrets deterministically before text leaves the server to any LLM provider.
 * Keeps placeholders reversible via `unmaskText` so any verified quote can be restored safely.
 */
export function maskSensitiveInput(input: string): MaskingResult {
  const matches: MaskingMatch[] = [];
  const counters: Record<MaskingMatch['type'], number> = {
    email: 0,
    phone: 0,
    api_key: 0,
    url_token: 0,
    card: 0,
    ssn: 0,
  };
  const valueToPlaceholder = new Map<string, string>();
  const usedRanges: Array<{ start: number; end: number }> = [];

  for (const pattern of MASK_PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
    let m: RegExpExecArray | null;
    while ((m = regex.exec(input)) !== null) {
      let start = m.index;
      let original = m[0];
      if (pattern.type === 'url_token' && m[1] && m[2]) {
        start = m.index + m[1].length;
        original = m[2];
      }
      const end = start + original.length;

      // Avoid overlapping replacements
      const overlaps = usedRanges.some((r) => start < r.end && end > r.start);
      if (overlaps) continue;

      usedRanges.push({ start, end });
      let placeholder = valueToPlaceholder.get(`${pattern.type}:${original}`);
      if (!placeholder) {
        counters[pattern.type] += 1;
        placeholder = `[${pattern.label}_${counters[pattern.type]}]`;
        valueToPlaceholder.set(`${pattern.type}:${original}`, placeholder);
      }
      matches.push({
        placeholder,
        type: pattern.type,
        original,
        start,
        end,
      });
    }
  }

  // Sort ascending by start offset for clean reconstruction
  matches.sort((a, b) => a.start - b.start);

  let maskedText = '';
  let cursor = 0;
  for (const match of matches) {
    maskedText += input.slice(cursor, match.start);
    maskedText += match.placeholder;
    cursor = match.end;
  }
  maskedText += input.slice(cursor);

  const summary = (Object.keys(counters) as MaskingMatch['type'][])
    .filter((type) => counters[type] > 0)
    .map((type) => ({ type, count: counters[type] }));

  return {
    maskedText,
    matches,
    summary,
    totalMasked: matches.length,
  };
}

export function unmaskText(maskedText: string, matches: MaskingMatch[]): string {
  let output = maskedText;
  const seen = new Set<string>();
  for (const match of matches) {
    if (seen.has(match.placeholder)) continue;
    seen.add(match.placeholder);
    output = output.split(match.placeholder).join(match.original);
  }
  return output;
}
