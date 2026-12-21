import { describe, expect, it } from 'vitest';
import { PROJECT_CHECKLISTS, PROJECT_TYPES } from '@/lib/checklists';
import { runRuleOnlyAnalysis } from '@/lib/engine/ruleAnalyser';
import { MAX_CLIENT_QUESTIONS } from '@/lib/engine/questions';

describe('Six Project-Type Checklists & Scoring', () => {
  it('defines all six required project types with non-empty checklists', () => {
    expect(PROJECT_TYPES).toEqual([
      'website',
      'ecommerce',
      'web_app',
      'mobile_app',
      'api_integration',
      'branding',
    ]);

    for (const pt of PROJECT_TYPES) {
      const def = PROJECT_CHECKLISTS[pt];
      expect(def.items.length).toBeGreaterThanOrEqual(7);
      const totalWeight = def.items.reduce((sum, i) => sum + i.weight, 0);
      expect(totalWeight).toBeGreaterThan(0);
    }
  });

  it('caps generated questions at 7 for every project type even when message is bare', () => {
    const bare = 'Hi we need help with a new project ASAP, keep it clean and affordable.';
    for (const pt of PROJECT_TYPES) {
      const res = runRuleOnlyAnalysis(bare, pt);
      expect(res.questions.length).toBeLessThanOrEqual(MAX_CLIENT_QUESTIONS);
      expect(res.readiness.score).toBeGreaterThanOrEqual(0);
      expect(res.readiness.score).toBeLessThanOrEqual(100);
    }
  });

  it('increases readiness score when concrete details are supplied', () => {
    const vague = runRuleOnlyAnalysis('We want a modern website ASAP.', 'website');
    const concrete = runRuleOnlyAnalysis(
      'We need a website for our bakery with a menu page and online ordering, staff can update prices, launch by March 15, 2027, budget $6,000-$8,000, local pickup with Square, about 35 menu items, and we own sunnysidebakery.com on GoDaddy.',
      'website'
    );
    expect(concrete.readiness.score).toBeGreaterThan(vague.readiness.score);
  });
});
