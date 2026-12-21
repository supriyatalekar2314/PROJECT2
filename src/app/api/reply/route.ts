import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import { analyseWithAiOrFallback } from '@/lib/engine/aiAnalyser';
import { mergeClientReply } from '@/lib/engine/replyLoop';
import { ReplyRequestSchema } from '@/lib/schemas';
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIdentifier,
} from '@/lib/security/rateLimit';
import type { ReplyResponsePayload } from '@/lib/types';

export async function POST(req: Request) {
  const startedAt = performance.now();
  const clientId = getClientIdentifier(req.headers);
  const rl = checkRateLimit(`reply:${clientId}`);
  const rlHeaders = buildRateLimitHeaders(rl);

  if (!rl.allowed) {
    metric('briefready.reply', 1, { outcome: 'rate_limited' });
    return NextResponse.json(
      {
        error: 'Rate limit exceeded. Please wait before submitting another reply.',
        retryAfterSeconds: rl.retryAfterSeconds,
      },
      { status: 429, headers: rlHeaders }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    metric('briefready.reply', 1, { outcome: 'invalid_json' });
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: rlHeaders }
    );
  }

  const parsed = ReplyRequestSchema.safeParse(body);
  if (!parsed.success) {
    metric('briefready.reply', 1, { outcome: 'validation_error' });
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid reply payload.',
        issues: parsed.error.issues,
      },
      { status: 400, headers: rlHeaders }
    );
  }

  try {
    const replyNumber =
      parsed.data.existingSources.filter((s) => s.id.startsWith('REPLY-')).length + 1;
    const replyId = `REPLY-${replyNumber}`;

    // Run AI (with Evidence Lock) or deterministic fallback specifically on the new reply segment
    const replyAnalysis = await analyseWithAiOrFallback(
      parsed.data.replyText,
      parsed.data.projectType,
      {
        maskingEnabled: parsed.data.maskingEnabled,
        preferAi: parsed.data.preferAi,
        sourceId: replyId,
      }
    );

    const merged = mergeClientReply({
      replyText: parsed.data.replyText,
      projectType: parsed.data.projectType,
      existingSources: parsed.data.existingSources,
      existingFields: parsed.data.existingFields,
      existingVagueFlags: parsed.data.existingVagueFlags,
      maskingEnabled: parsed.data.maskingEnabled,
      replyFieldsOverride: replyAnalysis.fields,
      replyVagueFlagsOverride: replyAnalysis.vagueFlags,
    });

    const payload: ReplyResponsePayload = {
      replySource: merged.replySource,
      mode: replyAnalysis.mode,
      fallbackReason: replyAnalysis.fallbackReason,
      fields: merged.fields,
      vagueFlags: merged.vagueFlags,
      questions: merged.questions,
      readiness: merged.readiness,
      injectionAlerts: merged.injectionAlerts,
      changeEntries: merged.changeEntries,
      maskedCount: merged.maskedCount,
      rejectedClaims: replyAnalysis.rejectedClaims,
    };

    metric('briefready.reply', 1, {
      outcome: 'success',
      mode: payload.mode,
      project_type: parsed.data.projectType,
    });
    metric('briefready.reply.duration_ms', Math.round(performance.now() - startedAt), {
      mode: payload.mode,
    });

    return NextResponse.json(payload, { status: 200, headers: rlHeaders });
  } catch {
    metric('briefready.reply', 1, { outcome: 'error' });
    return NextResponse.json(
      { error: 'Unable to process client reply right now.' },
      { status: 500, headers: rlHeaders }
    );
  }
}
