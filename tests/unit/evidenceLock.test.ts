import { describe, expect, it } from 'vitest';
import {
  auditCitationAgainstSources,
  verifyEvidenceCitation,
} from '@/lib/engine/evidenceLock';
import type { SourceSegment } from '@/lib/types';

const SAMPLE = 'We need a menu page and online ordering by March 15, 2027.';

describe('Evidence Lock', () => {
  it('verifies exact quote at exact character offsets', () => {
    const start = SAMPLE.indexOf('menu page and online ordering');
    const quote = 'menu page and online ordering';
    const end = start + quote.length;

    const res = verifyEvidenceCitation(SAMPLE, 'SRC-0', quote, start, end);
    expect(res.valid).toBe(true);
    expect(res.citation).toEqual({
      sourceId: 'SRC-0',
      quote,
      start,
      end,
      verified: true,
    });
  });

  it('relocates exact verbatim quote when LLM offsets drift slightly', () => {
    const quote = 'March 15, 2027';
    const res = verifyEvidenceCitation(SAMPLE, 'SRC-0', quote, 0, 5);
    expect(res.valid).toBe(true);
    expect(res.citation?.verified).toBe(true);
    expect(SAMPLE.slice(res.citation!.start, res.citation!.end)).toBe(quote);
  });

  it('rejects hallucinated or paraphrased quotes not present verbatim', () => {
    const res = verifyEvidenceCitation(SAMPLE, 'SRC-0', 'Budget is $10,000', 0, 17);
    expect(res.valid).toBe(false);
    expect(res.citation).toBeNull();
    expect(res.reason).toContain('not found verbatim');
  });

  it('rejects empty quotes strictly', () => {
    const res = verifyEvidenceCitation(SAMPLE, 'SRC-0', '   ');
    expect(res.valid).toBe(false);
    expect(res.citation).toBeNull();
  });

  it('audits citations accurately against SourceSegment array', () => {
    const sources: SourceSegment[] = [
      {
        id: 'SRC-0',
        label: 'Initial',
        text: SAMPLE,
        maskedText: SAMPLE,
        createdAt: '2026-12-21T00:00:00.000Z',
      },
    ];
    const valid = verifyEvidenceCitation(SAMPLE, 'SRC-0', 'online ordering');
    expect(auditCitationAgainstSources(valid.citation!, sources)).toBe(true);

    // Tampered quote must fail audit
    expect(
      auditCitationAgainstSources(
        { ...valid.citation!, quote: 'offline ordering' },
        sources
      )
    ).toBe(false);

    // Unknown source id must fail audit
    expect(
      auditCitationAgainstSources(
        { ...valid.citation!, sourceId: 'REPLY-99' },
        sources
      )
    ).toBe(false);
  });
});
