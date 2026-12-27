import { AiProviderError } from "./errors";
import { validateCoachOutputGuard } from "./guardrails";
import {
  type AiBuildRecommendation,
  type AllowedEvidenceRegistry,
  validateRecommendationPayload,
} from "./schemas";
import type { AiCoachProvider, CoachGenerationContext } from "./types";

export interface ValidatedRecommendationResult {
  recommendation: AiBuildRecommendation;
  providerName: string;
  modelName: string;
  repaired: boolean;
}

export function buildEvidenceRegistry(
  context: CoachGenerationContext,
): AllowedEvidenceRegistry {
  const analysisSignalIds = new Set(
    context.analysis.evidenceRefs.map((e) => e.signalId),
  );
  const gameKnowledgeIds = new Set(context.knowledgeRecords.map((k) => k.id));

  const userPreferenceKeys = new Set<string>();
  if (context.preferences.targetContent) {
    userPreferenceKeys.add("pref_target_content");
  }
  if (context.preferences.partyPreference) {
    userPreferenceKeys.add("pref_party_preference");
  }
  if (context.preferences.preferredWeapons.length > 0) {
    userPreferenceKeys.add("pref_preferred_weapons");
  }
  if (context.preferences.dislikedWeapons.length > 0) {
    userPreferenceKeys.add("pref_disliked_weapons");
  }
  if (context.preferences.desiredPlaystyle) {
    userPreferenceKeys.add("pref_desired_playstyle");
  }
  if (context.preferences.comfortLevel) {
    userPreferenceKeys.add("pref_comfort_level");
  }
  if (context.preferences.constraints.length > 0) {
    userPreferenceKeys.add("pref_constraints");
  }

  return {
    analysisSignalIds,
    gameKnowledgeIds,
    userPreferenceKeys,
  };
}

function parseStrictJson(rawText: string): {
  ok: true;
  value: unknown;
} | {
  ok: false;
  issue: string;
} {
  try {
    const parsed: unknown = JSON.parse(rawText);
    return { ok: true, value: parsed };
  } catch (err) {
    return {
      ok: false,
      issue: `JSON parse error: ${err instanceof Error ? err.message : "invalid JSON"}`,
    };
  }
}

export async function generateValidatedRecommendation(
  provider: AiCoachProvider,
  context: CoachGenerationContext,
): Promise<ValidatedRecommendationResult> {
  const registry = buildEvidenceRegistry(context);

  const firstAttempt = await provider.generateRawRecommendation(context);
  const firstParsed = parseStrictJson(firstAttempt.rawText);

  let firstIssues: string[] = [];
  if (firstParsed.ok) {
    const validated = validateRecommendationPayload(firstParsed.value, registry);
    if (validated.ok && validated.data) {
      const outputIssues = validateCoachOutputGuard(validated.data);
      if (outputIssues.length === 0) {
        return {
          recommendation: validated.data,
          providerName: firstAttempt.providerName,
          modelName: firstAttempt.modelName,
          repaired: false,
        };
      }
      firstIssues = outputIssues;
    } else {
      firstIssues = validated.issues;
    }
  } else {
    firstIssues = [firstParsed.issue];
  }

  // Allow exactly ONE repair request when validation fails
  const repairAttempt = await provider.repairRawRecommendation(
    context,
    firstAttempt.rawText,
    firstIssues,
  );
  const repairParsed = parseStrictJson(repairAttempt.rawText);

  if (!repairParsed.ok) {
    throw new AiProviderError(
      "REPAIR_FAILED",
      "AI 추천 응답의 JSON 복구 시도가 실패했습니다.",
      {
        statusCode: 502,
        details: {
          initialIssues: firstIssues,
          repairIssues: [repairParsed.issue],
        },
      },
    );
  }

  const repairValidated = validateRecommendationPayload(
    repairParsed.value,
    registry,
  );
  if (!repairValidated.ok || !repairValidated.data) {
    throw new AiProviderError(
      "REPAIR_FAILED",
      "AI 추천 응답이 스키마 및 근거 검증에 실패했습니다.",
      {
        statusCode: 502,
        details: {
          initialIssues: firstIssues,
          repairIssues: repairValidated.issues,
        },
      },
    );
  }

  const repairOutputIssues = validateCoachOutputGuard(repairValidated.data);
  if (repairOutputIssues.length > 0) {
    throw new AiProviderError(
      "REPAIR_FAILED",
      "AI 추천 응답이 출력 안전 정책 검증에 실패했습니다.",
      {
        statusCode: 502,
        details: {
          initialIssues: firstIssues,
          repairIssues: repairOutputIssues,
        },
      },
    );
  }

  return {
    recommendation: repairValidated.data,
    providerName: repairAttempt.providerName,
    modelName: repairAttempt.modelName,
    repaired: true,
  };
}
