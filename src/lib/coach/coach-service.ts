import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  generateValidatedRecommendation,
  getAiCoachProvider,
  type AiBuildRecommendation,
  type AiCoachProvider,
  type ConfirmedPlayerPreferences,
  type ConversationTurn,
  type KnowledgeContextItem,
} from "@/lib/ai";
import {
  ensureGameKnowledgeSeeded,
  syncAndGetCharacterProfile,
} from "@/lib/albion/character-service";
import type { AlbionRegion } from "@/lib/albion/types";
import { prisma } from "@/lib/db";

export const confirmedPreferenceUpdateSchema = z
  .object({
    targetContent: z.string().trim().min(1).max(120).optional(),
    partyPreference: z
      .enum(["solo", "duo", "small_scale", "zvz", "flexible"])
      .optional(),
    preferredWeapons: z.array(z.string().trim().min(1).max(80)).max(5).optional(),
    dislikedWeapons: z.array(z.string().trim().min(1).max(80)).max(5).optional(),
    desiredPlaystyle: z.string().trim().min(1).max(160).optional(),
    comfortLevel: z.enum(["beginner", "intermediate", "advanced"]).optional(),
    constraints: z.array(z.string().trim().min(1).max(120)).max(6).optional(),
  })
  .optional();

export const coachTurnRequestSchema = z.object({
  region: z.enum(["americas", "europe", "asia"]),
  characterName: z.string().trim().min(1).max(64),
  conversationId: z.string().trim().min(1).max(64).optional(),
  message: z.string().trim().min(2).max(1500),
  confirmedPreferences: confirmedPreferenceUpdateSchema,
});

export type CoachTurnRequest = z.infer<typeof coachTurnRequestSchema>;

export interface CoachTurnResponse {
  conversationId: string;
  characterId: string;
  providerName: string;
  modelName: string;
  repaired: boolean;
  /** Id of the stored assistant message; pass it to POST /api/build-sheets. */
  recommendationMessageId: string;
  sourceDataVersion: string;
  recommendation: AiBuildRecommendation;
  preferenceProfile: ConfirmedPlayerPreferences;
  messages: Array<{
    id: string;
    role: string;
    content: string;
    createdAt: string;
  }>;
}

export class CharacterNotFoundError extends Error {
  constructor(region: string, characterName: string) {
    super(`Character not found: ${region}/${characterName}`);
    this.name = "CharacterNotFoundError";
  }
}

/**
 * Drops user turns that never received an assistant reply (for example when
 * the provider failed), so a retried message is not sent to the model twice.
 * The raw messages stay in the database for auditability.
 */
export function toAnsweredHistory(
  messages: Array<{ role: string; content: string }>,
): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  for (let i = 0; i < messages.length; i += 1) {
    const current = messages[i];
    if (!current) continue;
    if (current.role === "assistant") {
      turns.push({ role: "assistant", content: current.content });
    } else if (
      current.role === "user" &&
      messages[i + 1]?.role === "assistant"
    ) {
      turns.push({ role: "user", content: current.content });
    }
  }
  return turns;
}

export async function runCoachingTurn(
  input: CoachTurnRequest,
  providerOverride?: AiCoachProvider,
): Promise<CoachTurnResponse> {
  await ensureGameKnowledgeSeeded();

  const profile = await syncAndGetCharacterProfile(
    input.region as AlbionRegion,
    input.characterName,
  );
  if (!profile) {
    throw new CharacterNotFoundError(input.region, input.characterName);
  }

  // Only update PlayerPreferenceProfile from explicitly confirmed user inputs
  let preferenceRecord = await prisma.playerPreferenceProfile.findUnique({
    where: { characterId: profile.character.id },
  });

  if (input.confirmedPreferences) {
    const prefs = input.confirmedPreferences;
    preferenceRecord = await prisma.playerPreferenceProfile.upsert({
      where: { characterId: profile.character.id },
      update: {
        ...(prefs.targetContent !== undefined
          ? { targetContent: prefs.targetContent }
          : {}),
        ...(prefs.partyPreference !== undefined
          ? { partyPreference: prefs.partyPreference }
          : {}),
        ...(prefs.preferredWeapons !== undefined
          ? { preferredWeapons: prefs.preferredWeapons }
          : {}),
        ...(prefs.dislikedWeapons !== undefined
          ? { dislikedWeapons: prefs.dislikedWeapons }
          : {}),
        ...(prefs.desiredPlaystyle !== undefined
          ? { desiredPlaystyle: prefs.desiredPlaystyle }
          : {}),
        ...(prefs.comfortLevel !== undefined
          ? { comfortLevel: prefs.comfortLevel }
          : {}),
        ...(prefs.constraints !== undefined
          ? { constraints: prefs.constraints }
          : {}),
        confirmedAt: new Date(),
      },
      create: {
        characterId: profile.character.id,
        targetContent: prefs.targetContent ?? null,
        partyPreference: prefs.partyPreference ?? null,
        preferredWeapons: prefs.preferredWeapons ?? [],
        dislikedWeapons: prefs.dislikedWeapons ?? [],
        desiredPlaystyle: prefs.desiredPlaystyle ?? null,
        comfortLevel: prefs.comfortLevel ?? null,
        constraints: prefs.constraints ?? [],
        feedbackNotes: [],
      },
    });
  }

  const confirmedPrefs: ConfirmedPlayerPreferences = {
    targetContent: preferenceRecord?.targetContent ?? null,
    partyPreference: preferenceRecord?.partyPreference ?? null,
    preferredWeapons: preferenceRecord?.preferredWeapons ?? [],
    dislikedWeapons: preferenceRecord?.dislikedWeapons ?? [],
    desiredPlaystyle: preferenceRecord?.desiredPlaystyle ?? null,
    comfortLevel: preferenceRecord?.comfortLevel ?? null,
    constraints: preferenceRecord?.constraints ?? [],
    feedbackNotes: preferenceRecord?.feedbackNotes ?? [],
  };

  // Load or create conversation
  let conversation = input.conversationId
    ? await prisma.coachingConversation.findFirst({
        where: {
          id: input.conversationId,
          characterId: profile.character.id,
        },
        include: {
          messages: { orderBy: { createdAt: "asc" } },
        },
      })
    : null;

  if (!conversation) {
    conversation = await prisma.coachingConversation.create({
      data: {
        characterId: profile.character.id,
        title: `${profile.character.name} 빌드 코칭`,
        status: "active",
      },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
  }

  // Persist raw user message for auditability
  await prisma.coachingMessage.create({
    data: {
      conversationId: conversation.id,
      role: "user",
      content: input.message,
      structuredInputJson: input.confirmedPreferences
        ? (input.confirmedPreferences as Prisma.InputJsonValue)
        : Prisma.JsonNull,
    },
  });

  // Retrieve game knowledge records from DB
  const kbRows = await prisma.gameKnowledgeRecord.findMany({
    orderBy: { id: "asc" },
  });
  const knowledgeRecords: KnowledgeContextItem[] = kbRows.map((row) => ({
    id: row.id,
    category: row.category,
    title: row.title,
    patchVersion: row.patchVersion,
    summary: row.summary,
    difficulty: row.difficulty,
    intendedContent: row.intendedContent,
    detailsJson: (row.detailsJson ?? {}) as Record<string, unknown>,
  }));

  const provider = providerOverride ?? getAiCoachProvider();
  const validated = await generateValidatedRecommendation(provider, {
    characterName: profile.character.name,
    region: profile.character.region,
    snapshot: profile.snapshot,
    analysis: profile.analysis,
    knowledgeRecords,
    preferences: confirmedPrefs,
    conversationHistory: toAnsweredHistory(conversation.messages),
    userMessage: input.message,
  });

  // Persist assistant message
  const assistantMessage = await prisma.coachingMessage.create({
    data: {
      conversationId: conversation.id,
      role: "assistant",
      content: validated.recommendation.summary,
      structuredInputJson:
        validated.recommendation as unknown as Prisma.InputJsonValue,
      providerName: validated.providerName,
      modelName: validated.modelName,
      sourceDataVersion: profile.snapshot.sourceVersion,
    },
  });

  const updatedMessages = await prisma.coachingMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
  });

  return {
    conversationId: conversation.id,
    characterId: profile.character.id,
    providerName: validated.providerName,
    modelName: validated.modelName,
    repaired: validated.repaired,
    recommendationMessageId: assistantMessage.id,
    sourceDataVersion: profile.snapshot.sourceVersion,
    recommendation: validated.recommendation,
    preferenceProfile: confirmedPrefs,
    messages: updatedMessages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}
