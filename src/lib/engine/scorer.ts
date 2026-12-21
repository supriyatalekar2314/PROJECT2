import type { BriefField, ReadinessBreakdown, VagueFlag } from '../types';

/**
 * Deterministic readiness scoring (0–100):
 * - confirmed (verified quote): 100% of field weight
 * - user_edited (explicitly supplied by team member): 90% of field weight
 * - vague (quote exists, needs clarification): 40% of field weight
 * - to_be_confirmed (missing / unverified): 0% of field weight
 *
 * Also penalizes unresolved vague flags subtly (capped) so briefs with heavy ambiguity
 * cannot falsely score as "Ready to Quote".
 */
export function calculateReadiness(
  fields: BriefField[],
  vagueFlags: VagueFlag[]
): ReadinessBreakdown {
  let totalWeight = 0;
  let earnedWeight = 0;
  let confirmedCount = 0;
  let userEditedCount = 0;
  let vagueCount = 0;
  let missingCount = 0;
  let verifiedQuotesCount = 0;
  let rejectedClaimsCount = 0;

  for (const field of fields) {
    totalWeight += field.weight;
    const verifiedOnField = field.evidence.filter((e) => e.verified).length;
    verifiedQuotesCount += verifiedOnField;
    if (field.rejectedAiClaim) rejectedClaimsCount += 1;

    switch (field.status) {
      case 'confirmed':
        confirmedCount += 1;
        earnedWeight += field.weight * 1.0;
        break;
      case 'user_edited':
        userEditedCount += 1;
        earnedWeight += field.weight * 0.9;
        break;
      case 'vague':
        vagueCount += 1;
        earnedWeight += field.weight * 0.4;
        break;
      case 'to_be_confirmed':
      default:
        missingCount += 1;
        break;
    }
  }

  const rawScore = totalWeight > 0 ? (earnedWeight / totalWeight) * 100 : 0;
  const unresolvedVague = vagueFlags.filter((f) => !f.resolved).length;
  const penalty = Math.min(12, unresolvedVague * 1.5);
  const score = Math.max(0, Math.min(100, Math.round(rawScore - (rawScore > 15 ? penalty : 0))));

  let label: ReadinessBreakdown['label'] = 'Not Ready';
  if (score >= 85 && missingCount === 0) label = 'Ready to Quote';
  else if (score >= 70) label = 'Mostly Ready';
  else if (score >= 45) label = 'Needs Clarification';
  else if (score >= 20) label = 'Early Draft';

  return {
    score,
    label,
    confirmedCount,
    userEditedCount,
    vagueCount,
    missingCount,
    totalItems: fields.length,
    earnedWeight: Math.round(earnedWeight * 10) / 10,
    totalWeight,
    verifiedQuotesCount,
    rejectedClaimsCount,
  };
}
