import { NextResponse } from 'next/server';
import { getAiProviderName, isAiProviderConfigured } from '@/lib/engine/aiAnalyser';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'briefready',
    aiConfigured: isAiProviderConfigured(),
    provider: getAiProviderName() ?? 'rule_only',
    mode: isAiProviderConfigured() ? 'ai_verified' : 'rule_only',
    evidenceLock: 'strict-verbatim-offset',
    privacy: 'no-storage-stateless-api',
  });
}
