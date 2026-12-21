import { z } from "zod";

export const learningDifficultySchema = z.enum([
  "beginner",
  "intermediate",
  "advanced",
]);

export const buildSkillsSchema = z.object({
  q: z.string().min(1),
  w: z.string().min(1),
  e: z.string().min(1),
  passive: z.string().min(1),
  head: z.string().min(1),
  chest: z.string().min(1),
  shoes: z.string().min(1),
});

export const buildAlternativeSchema = z.object({
  slot: z.string().min(1),
  option: z.string().min(1),
  reason: z.string().min(1),
});

export const recommendedBuildSchema = z.object({
  title: z.string().min(1),
  weapon: z.string().min(1),
  offhand: z.string().min(1),
  head: z.string().min(1),
  chest: z.string().min(1),
  shoes: z.string().min(1),
  cape: z.string().min(1),
  food: z.string().min(1),
  potion: z.string().min(1),
  skills: buildSkillsSchema,
  alternatives: z.array(buildAlternativeSchema).min(1),
  intended_content: z.string().min(1),
  learning_difficulty: learningDifficultySchema,
  playstyle_notes: z.array(z.string().min(1)).min(1),
  matchup_warnings: z.array(z.string().min(1)).min(1),
});

export const evidenceEntrySchema = z.object({
  source_type: z.enum([
    "character_analysis",
    "game_knowledge",
    "user_preference",
  ]),
  ref_id: z.string().min(1),
  detail: z.string().min(1),
});

export const aiBuildRecommendationSchema = z.object({
  summary: z.string().min(1),
  player_archetype: z.string().min(1),
  confidence: z.number().min(0).max(1),
  missing_data: z.array(z.string().min(1)),
  goals: z.array(z.string().min(1)).min(1),
  recommended_builds: z.array(recommendedBuildSchema).min(1).max(3),
  evidence: z.array(evidenceEntrySchema).min(1),
  patch_or_data_version: z.string().min(1),
  safety_notes: z.array(z.string().min(1)).min(1),
});

export type AiBuildRecommendation = z.infer<typeof aiBuildRecommendationSchema>;
export type RecommendedBuild = z.infer<typeof recommendedBuildSchema>;
export type EvidenceEntry = z.infer<typeof evidenceEntrySchema>;

export interface AllowedEvidenceRegistry {
  analysisSignalIds: Set<string>;
  gameKnowledgeIds: Set<string>;
  userPreferenceKeys: Set<string>;
}

export interface RecommendationValidationResult {
  ok: boolean;
  data?: AiBuildRecommendation;
  issues: string[];
}

export function validateRecommendationPayload(
  payload: unknown,
  registry?: AllowedEvidenceRegistry,
): RecommendationValidationResult {
  const parsed = aiBuildRecommendationSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "root"}: ${issue.message}`,
      ),
    };
  }

  if (registry) {
    const invalidEvidence: string[] = [];
    for (const ev of parsed.data.evidence) {
      if (
        ev.source_type === "character_analysis" &&
        !registry.analysisSignalIds.has(ev.ref_id)
      ) {
        invalidEvidence.push(
          `Unknown character_analysis evidence ref_id: ${ev.ref_id}`,
        );
      } else if (
        ev.source_type === "game_knowledge" &&
        !registry.gameKnowledgeIds.has(ev.ref_id)
      ) {
        invalidEvidence.push(
          `Unknown game_knowledge evidence ref_id: ${ev.ref_id}`,
        );
      } else if (
        ev.source_type === "user_preference" &&
        !registry.userPreferenceKeys.has(ev.ref_id)
      ) {
        invalidEvidence.push(
          `Unknown user_preference evidence ref_id: ${ev.ref_id}`,
        );
      }
    }

    if (invalidEvidence.length > 0) {
      return {
        ok: false,
        issues: invalidEvidence,
      };
    }
  }

  return {
    ok: true,
    data: parsed.data,
    issues: [],
  };
}
