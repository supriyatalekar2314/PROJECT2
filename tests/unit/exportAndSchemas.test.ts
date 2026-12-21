import { describe, expect, it } from 'vitest';
import { BAKERY_DEMO_TEXT } from '@/lib/demo';
import { runRuleOnlyAnalysis } from '@/lib/engine/ruleAnalyser';
import { formatBriefMarkdown, formatClientQuestionsMessage, slugifyFilename } from '@/lib/export';
import { AnalyseRequestSchema } from '@/lib/schemas';
import { createDraftFromAnalysis } from '@/lib/storage';

describe('Zod Validation & Exports', () => {
  it('validates AnalyseRequestSchema boundaries strictly', () => {
    expect(
      AnalyseRequestSchema.safeParse({
        sourceText: 'too short',
        projectType: 'website',
      }).success
    ).toBe(false);

    expect(
      AnalyseRequestSchema.safeParse({
        sourceText: BAKERY_DEMO_TEXT,
        projectType: 'invalid_type',
      }).success
    ).toBe(false);

    expect(
      AnalyseRequestSchema.safeParse({
        sourceText: BAKERY_DEMO_TEXT,
        projectType: 'website',
        maskingEnabled: true,
        preferAi: false,
      }).success
    ).toBe(true);
  });

  it('exports Markdown with Evidence Lock offsets, TBC markers, and client questions', () => {
    const analysis = runRuleOnlyAnalysis(BAKERY_DEMO_TEXT, 'website');
    const draft = createDraftFromAnalysis({
      title: 'Bakery Website & Online Ordering',
      clientName: 'Sunnyside Bakery',
      projectType: 'website',
      sourceText: BAKERY_DEMO_TEXT,
      maskingEnabled: true,
      analysis,
    });

    const md = formatBriefMarkdown(draft);
    expect(md).toContain('# Bakery Website & Online Ordering');
    expect(md).toContain('No Quote, No Claim.');
    expect(md).toContain('SRC-0');
    expect(md).toContain('To be confirmed');
    expect(md).toContain('Prioritised Client Questions');

    const msg = formatClientQuestionsMessage(draft);
    expect(msg).toContain('Hi Sunnyside Bakery,');
    expect(msg).toContain('1.');
    expect(slugifyFilename('Bakery Website & Ordering!')).toBe('bakery-website-ordering');
  });
});
