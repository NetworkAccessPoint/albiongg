import type { CharacterAnalysisResult } from "@/lib/albion/analytics";
import type { NormalizedCharacterSnapshot } from "@/lib/albion/types";

export interface KnowledgeContextItem {
  id: string;
  category: string;
  title: string;
  patchVersion: string;
  summary: string;
  difficulty: string | null;
  intendedContent: string[];
  detailsJson: Record<string, unknown>;
}

export interface ConfirmedPlayerPreferences {
  targetContent: string | null;
  partyPreference: string | null;
  preferredWeapons: string[];
  dislikedWeapons: string[];
  desiredPlaystyle: string | null;
  comfortLevel: string | null;
  constraints: string[];
  feedbackNotes: string[];
}

export interface ConversationTurn {
  role: "user" | "assistant";
  content: string;
}

export interface CoachGenerationContext {
  characterName: string;
  region: string;
  snapshot: NormalizedCharacterSnapshot;
  analysis: CharacterAnalysisResult;
  knowledgeRecords: KnowledgeContextItem[];
  preferences: ConfirmedPlayerPreferences;
  conversationHistory: ConversationTurn[];
  userMessage: string;
}

export interface RawAiResponse {
  rawText: string;
  providerName: string;
  modelName: string;
}

export interface AiCoachProvider {
  readonly providerName: string;
  readonly modelName: string;
  generateRawRecommendation(
    context: CoachGenerationContext,
  ): Promise<RawAiResponse>;
  repairRawRecommendation(
    context: CoachGenerationContext,
    previousInvalidText: string,
    validationIssues: string[],
  ): Promise<RawAiResponse>;
}
