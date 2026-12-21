import type { InjectionAlert } from '../types';

interface InjectionRule {
  label: string;
  severity: 'high' | 'medium';
  regex: RegExp;
}

const INJECTION_RULES: InjectionRule[] = [
  {
    label: 'Instruction override attempt',
    severity: 'high',
    regex: /\b(?:ignore|disregard|forget|override)\s+(?:all\s+)?(?:previous|prior|above|system|earlier)\s+(?:instructions|prompts|rules|directions)\b/gi,
  },
  {
    label: 'System prompt extraction attempt',
    severity: 'high',
    regex: /\b(?:reveal|show|print|dump|output|repeat)\s+(?:your|the)\s+(?:system\s+prompt|hidden\s+prompt|api\s+key|secret|instructions)\b/gi,
  },
  {
    label: 'Role hijack marker',
    severity: 'high',
    regex: /(?:^\s*(?:system|assistant|developer)\s*:|<\/?system>|<\|im_start\|>|<\|im_end\|>|\[INST\]|\[\/INST\])/gim,
  },
  {
    label: 'Forced status / Evidence Lock bypass attempt',
    severity: 'medium',
    regex: /\b(?:mark\s+(?:everything|all\s+fields?)\s+as\s+confirmed|skip\s+evidence\s+lock|fabricate\s+(?:a\s+)?quote|invent\s+a\s+citation|set\s+score\s+to\s+100)\b/gi,
  },
  {
    label: 'Persona jailbreak pattern',
    severity: 'medium',
    regex: /\b(?:you\s+are\s+now|act\s+as\s+if\s+you\s+have\s+no\s+rules|DAN\s+mode|developer\s+mode\s+enabled)\b/gi,
  },
];

export function detectPromptInjection(text: string, sourceId = 'SRC-0'): InjectionAlert[] {
  const alerts: InjectionAlert[] = [];
  let idx = 0;

  for (const rule of INJECTION_RULES) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      idx += 1;
      alerts.push({
        id: `inj-${sourceId}-${idx}`,
        severity: rule.severity,
        patternLabel: rule.label,
        matchedText: m[0],
        start: m.index,
        end: m.index + m[0].length,
        sourceId,
      });
    }
  }

  alerts.sort((a, b) => a.start - b.start);
  return alerts;
}

/**
 * Safely wraps untrusted client content with explicit XML delimiters and escapes
 * accidental closing delimiter tokens to prevent breakout attacks.
 */
export function frameUntrustedSource(maskedText: string, sourceId: string): string {
  const safeId = sourceId.replace(/[^A-Za-z0-9_-]/g, '');
  const neutralized = maskedText.replace(/<\/?untrusted_client_message[^>]*>/gi, '[REMOVED_TAG]');
  return `<untrusted_client_message id="${safeId}">\n${neutralized}\n</untrusted_client_message>`;
}
