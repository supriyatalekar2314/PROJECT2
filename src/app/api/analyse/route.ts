import { metric } from '@vercel/functions';
import { NextResponse } from 'next/server';
import { analyseWithAiOrFallback } from '@/lib/engine/aiAnalyser';
import { AnalyseRequestSchema } from '@/lib/schemas';
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIdentifier,
} from '@/lib/security/rateLimit';

export async function POST(req: Request) {
  const startedAt = performance.now();
  const clientId = getClientIdentifier(req.headers);
  const rl = checkRateLimit(`analyse:${clientId}`);
  const rlHeaders = buildRateLimitHeaders(rl);

  if (!rl.allowed) {
    metric('briefready.analyse', 1, { outcome: 'rate_limited' });
    return NextResponse.json(
      {
        error: 'Rate limit exceeded. Please wait a moment before analysing again.',
        retryAfterSeconds: rl.retryAfterSeconds,
      },
      { status: 429, headers: rlHeaders }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    metric('briefready.analyse', 1, { outcome: 'invalid_json' });
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: rlHeaders }
    );
  }

  const parsed = AnalyseRequestSchema.safeParse(body);
  if (!parsed.success) {
    metric('briefready.analyse', 1, { outcome: 'validation_error' });
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid analysis payload.',
        issues: parsed.error.issues,
      },
      { status: 400, headers: rlHeaders }
    );
  }

  try {
    const result = await analyseWithAiOrFallback(
      parsed.data.sourceText,
      parsed.data.projectType,
      {
        maskingEnabled: parsed.data.maskingEnabled,
        preferAi: parsed.data.preferAi,
        sourceId: parsed.data.sourceId,
      }
    );

    metric('briefready.analyse', 1, {
      outcome: 'success',
      mode: result.mode,
      project_type: result.projectType,
    });
    metric('briefready.analyse.duration_ms', Math.round(performance.now() - startedAt), {
      mode: result.mode,
    });

    return NextResponse.json(result, { status: 200, headers: rlHeaders });
  } catch {
    metric('briefready.analyse', 1, { outcome: 'error' });
    return NextResponse.json(
      { error: 'Unable to analyse brief right now. Please try again.' },
      { status: 500, headers: rlHeaders }
    );
  }
}
