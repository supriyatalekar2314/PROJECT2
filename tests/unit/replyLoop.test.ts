import { describe, expect, it } from 'vitest';
import { BAKERY_DEMO_TEXT, BAKERY_SAMPLE_REPLY } from '@/lib/demo';
import { runRuleOnlyAnalysis } from '@/lib/engine/ruleAnalyser';
import {
  createBriefSnapshot,
  mergeClientReply,
  restoreLatestSnapshot,
} from '@/lib/engine/replyLoop';
import { createDraftFromAnalysis } from '@/lib/storage';

describe('Client Reply Loop, Change Log & Undo', () => {
  it('merges bakery reply, resolves vague ASAP timeline, preserves SRC-0 quotes, and supports Undo', () => {
    const initialAnalysis = runRuleOnlyAnalysis(BAKERY_DEMO_TEXT, 'website');
    const draft = createDraftFromAnalysis({
      title: 'Bakery Website',
      clientName: 'Bakery',
      projectType: 'website',
      sourceText: BAKERY_DEMO_TEXT,
      maskingEnabled: true,
      analysis: initialAnalysis,
    });

    const snapshot = createBriefSnapshot(draft, 'Before REPLY-1');
    const merged = mergeClientReply({
      replyText: BAKERY_SAMPLE_REPLY,
      projectType: 'website',
      existingSources: draft.sources,
      existingFields: draft.fields,
      existingVagueFlags: draft.vagueFlags,
    });

    expect(merged.replySource.id).toBe('REPLY-1');
    expect(merged.readiness.score).toBeGreaterThan(draft.readiness.score);

    const byId = new Map(merged.fields.map((f) => [f.id, f]));
    expect(byId.get('budget')?.status).toBe('confirmed');
    expect(byId.get('budget')?.evidence[0].sourceId).toBe('REPLY-1');
    expect(byId.get('timeline')?.status).toBe('confirmed');
    expect(byId.get('ordering_payments')?.status).toBe('confirmed');
    expect(byId.get('menu_inventory')?.status).toBe('confirmed');
    expect(byId.get('domain_hosting')?.status).toBe('confirmed');

    // Original SRC-0 quote must still be preserved on timeline
    expect(byId.get('timeline')?.evidence.some((e) => e.sourceId === 'SRC-0')).toBe(true);
    expect(byId.get('timeline')?.evidence.some((e) => e.sourceId === 'REPLY-1')).toBe(true);

    // ASAP vague flag resolved
    const asapFlag = merged.vagueFlags.find((f) => f.term.toLowerCase() === 'asap');
    expect(asapFlag?.resolved).toBe(true);
    expect(asapFlag?.resolvedBySourceId).toBe('REPLY-1');

    // Change log contains upgrades
    expect(merged.changeEntries.length).toBeGreaterThanOrEqual(5);
    expect(merged.changeEntries.some((c) => c.type === 'vague_resolved')).toBe(true);

    // Undo restores exact prior score & missing fields
    const afterReply = {
      ...draft,
      sources: [...draft.sources, merged.replySource],
      fields: merged.fields,
      vagueFlags: merged.vagueFlags,
      questions: merged.questions,
      readiness: merged.readiness,
      history: [...draft.history, snapshot],
      changeLog: [...merged.changeEntries, ...draft.changeLog],
    };

    const reverted = restoreLatestSnapshot(afterReply);
    expect(reverted).not.toBeNull();
    expect(reverted!.readiness.score).toBe(draft.readiness.score);
    expect(reverted!.sources).toHaveLength(1);
    expect(reverted!.fields.find((f) => f.id === 'budget')?.status).toBe('to_be_confirmed');
  });
});
