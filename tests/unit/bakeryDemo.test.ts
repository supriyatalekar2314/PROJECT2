import { describe, expect, it } from 'vitest';
import { BAKERY_DEMO_TEXT } from '@/lib/demo';
import { runRuleOnlyAnalysis } from '@/lib/engine/ruleAnalyser';
import { MAX_CLIENT_QUESTIONS } from '@/lib/engine/questions';

describe('Official Bakery Demo Request', () => {
  it('uses the exact required demo prompt text', () => {
    expect(BAKERY_DEMO_TEXT).toBe(
      "Hi! We need a modern website for our bakery ASAP. It should have a menu page and online ordering. We'll send photos next week. Keep it simple so our staff can update prices."
    );
  });

  it('confirms only evidence-backed facts with exact verbatim offsets', () => {
    const result = runRuleOnlyAnalysis(BAKERY_DEMO_TEXT, 'website');
    const byId = new Map(result.fields.map((f) => [f.id, f]));

    // Confirmed facts
    expect(byId.get('business_goal')?.status).toBe('confirmed');
    expect(byId.get('pages_features')?.status).toBe('confirmed');
    expect(byId.get('cms_editing')?.status).toBe('confirmed');

    // Uncertain / vague fields
    expect(byId.get('design_direction')?.status).toBe('vague');
    expect(byId.get('media_assets')?.status).toBe('vague');
    expect(byId.get('timeline')?.status).toBe('vague');

    // Missing fields MUST stay To be confirmed with null value
    for (const id of ['budget', 'ordering_payments', 'menu_inventory', 'domain_hosting']) {
      expect(byId.get(id)?.status).toBe('to_be_confirmed');
      expect(byId.get(id)?.value).toBeNull();
      expect(byId.get(id)?.evidence).toHaveLength(0);
    }

    // Every single citation across all fields must satisfy slice check
    for (const field of result.fields) {
      for (const ev of field.evidence) {
        expect(ev.verified).toBe(true);
        expect(BAKERY_DEMO_TEXT.slice(ev.start, ev.end)).toBe(ev.quote);
      }
    }
  });

  it('flags modern, ASAP, next week, and simple with exact positions', () => {
    const result = runRuleOnlyAnalysis(BAKERY_DEMO_TEXT, 'website');
    const terms = result.vagueFlags.map((f) => f.term.toLowerCase());
    expect(terms).toContain('modern');
    expect(terms).toContain('asap');
    expect(terms).toContain('next week');
    expect(terms).toContain('simple');

    for (const flag of result.vagueFlags) {
      expect(BAKERY_DEMO_TEXT.slice(flag.citation.start, flag.citation.end)).toBe(
        flag.citation.quote
      );
    }
  });

  it('caps prioritised questions strictly at 7 and ranks critical items first', () => {
    const result = runRuleOnlyAnalysis(BAKERY_DEMO_TEXT, 'website');
    expect(result.questions.length).toBeGreaterThan(0);
    expect(result.questions.length).toBeLessThanOrEqual(MAX_CLIENT_QUESTIONS);
    expect(result.questions[0].priority).toBe('critical');
    expect(result.readiness.score).toBeGreaterThan(0);
    expect(result.readiness.score).toBeLessThan(70);
  });
});
