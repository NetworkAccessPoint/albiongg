import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import {
  aiBuildRecommendationSchema,
  type AiBuildRecommendation,
} from "@/lib/ai/schemas";
import { prisma as defaultPrisma } from "@/lib/db";

export const buildSheetStatusSchema = z.enum([
  "draft",
  "active",
  "superseded",
  "archived",
]);

export type BuildSheetStatus = z.infer<typeof buildSheetStatusSchema>;

export const createBuildSheetInputSchema = z.object({
  characterId: z.string().trim().min(1),
  conversationId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(2).max(140),
  status: buildSheetStatusSchema.default("active"),
  sourceDataVersion: z.string().trim().min(1).max(80),
  recommendation: aiBuildRecommendationSchema,
  previousSheetId: z.string().trim().min(1).optional(),
});

export type CreateBuildSheetInput = z.infer<typeof createBuildSheetInputSchema>;

/**
 * Public (HTTP) save request. The client only names a server-stored assistant
 * coaching message; the recommendation itself is never accepted from the
 * client, so only schema- and evidence-validated output can become a sheet.
 */
export const saveBuildSheetRequestSchema = z.object({
  recommendationMessageId: z.string().trim().min(1).max(64),
  title: z.string().trim().min(2).max(140),
  status: z.enum(["draft", "active"]).default("active"),
  previousSheetId: z.string().trim().min(1).max(64).optional(),
});

export type SaveBuildSheetRequest = z.infer<typeof saveBuildSheetRequestSchema>;

export type BuildSheetErrorCode =
  | "CHARACTER_NOT_FOUND"
  | "RECOMMENDATION_NOT_FOUND"
  | "PREVIOUS_SHEET_NOT_FOUND";

export class BuildSheetError extends Error {
  readonly code: BuildSheetErrorCode;

  constructor(code: BuildSheetErrorCode, message: string) {
    super(message);
    this.name = "BuildSheetError";
    this.code = code;
  }
}

export const createFeedbackInputSchema = z.object({
  helpful: z.boolean(),
  reasonTag: z.string().trim().min(1).max(60).optional(),
  comment: z.string().trim().min(1).max(600).optional(),
});

export type CreateFeedbackInput = z.infer<typeof createFeedbackInputSchema>;

export interface BuildSheetDetailDto {
  id: string;
  characterId: string;
  character: {
    id: string;
    name: string;
    region: string;
    isFixture: boolean;
    guildName: string | null;
  };
  conversationId: string | null;
  title: string;
  version: number;
  status: BuildSheetStatus;
  sourceDataVersion: string;
  patchOrDataVersion: string;
  confidence: number;
  recommendation: AiBuildRecommendation;
  evidenceRefs: AiBuildRecommendation["evidence"];
  previousSheetId: string | null;
  generatedAt: string;
  revisions: Array<{
    id: string;
    version: number;
    title: string;
    status: string;
    generatedAt: string;
  }>;
  feedbackEntries: Array<{
    id: string;
    helpful: boolean;
    reasonTag: string | null;
    comment: string | null;
    createdAt: string;
  }>;
}

export async function createBuildSheet(
  input: CreateBuildSheetInput,
  db: PrismaClient = defaultPrisma,
) {
  const parsed = createBuildSheetInputSchema.parse(input);

  return db.$transaction(async (tx) => {
    // Lock the owning character row so concurrent saves for the same
    // character are serialized: version numbers stay unique and at most one
    // sheet is active at a time.
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Character" WHERE "id" = ${parsed.characterId} FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new BuildSheetError(
        "CHARACTER_NOT_FOUND",
        `Character not found: ${parsed.characterId}`,
      );
    }

    if (parsed.previousSheetId) {
      const previous = await tx.buildSheet.findFirst({
        where: { id: parsed.previousSheetId, characterId: parsed.characterId },
        select: { id: true },
      });
      if (!previous) {
        throw new BuildSheetError(
          "PREVIOUS_SHEET_NOT_FOUND",
          `Previous build sheet not found for character: ${parsed.previousSheetId}`,
        );
      }
    }

    const latestSheet = await tx.buildSheet.findFirst({
      where: { characterId: parsed.characterId },
      orderBy: { version: "desc" },
    });

    const nextVersion = latestSheet ? latestSheet.version + 1 : 1;
    const linkedPreviousId = parsed.previousSheetId ?? latestSheet?.id ?? null;

    if (parsed.status === "active") {
      await tx.buildSheet.updateMany({
        where: { characterId: parsed.characterId, status: "active" },
        data: { status: "superseded" },
      });
    }

    const created = await tx.buildSheet.create({
      data: {
        characterId: parsed.characterId,
        conversationId: parsed.conversationId ?? null,
        title: parsed.title,
        version: nextVersion,
        status: parsed.status,
        sourceDataVersion: parsed.sourceDataVersion,
        patchOrDataVersion: parsed.recommendation.patch_or_data_version,
        confidence: parsed.recommendation.confidence,
        recommendationJson:
          parsed.recommendation as unknown as Prisma.InputJsonValue,
        evidenceRefsJson:
          parsed.recommendation.evidence as unknown as Prisma.InputJsonValue,
        previousSheetId: linkedPreviousId,
      },
    });

    return created;
  });
}

/**
 * Creates a build sheet from an assistant coaching message that the server
 * itself stored after schema and evidence validation.
 */
export async function createBuildSheetFromCoachMessage(
  input: SaveBuildSheetRequest,
  db: PrismaClient = defaultPrisma,
) {
  const parsed = saveBuildSheetRequestSchema.parse(input);

  const message = await db.coachingMessage.findUnique({
    where: { id: parsed.recommendationMessageId },
    include: {
      conversation: { select: { id: true, characterId: true } },
    },
  });

  const recommendation =
    message && message.role === "assistant"
      ? aiBuildRecommendationSchema.safeParse(message.structuredInputJson)
      : null;

  if (!message || !recommendation?.success || !message.sourceDataVersion) {
    throw new BuildSheetError(
      "RECOMMENDATION_NOT_FOUND",
      `Validated recommendation not found: ${parsed.recommendationMessageId}`,
    );
  }

  return createBuildSheet(
    {
      characterId: message.conversation.characterId,
      conversationId: message.conversation.id,
      title: parsed.title,
      status: parsed.status,
      sourceDataVersion: message.sourceDataVersion,
      recommendation: recommendation.data,
      previousSheetId: parsed.previousSheetId,
    },
    db,
  );
}

export async function getBuildSheetDetail(
  id: string,
  db: PrismaClient = defaultPrisma,
): Promise<BuildSheetDetailDto | null> {
  const sheet = await db.buildSheet.findUnique({
    where: { id },
    include: {
      character: {
        include: { guild: true },
      },
      feedbackEntries: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!sheet) return null;

  const revisions = await db.buildSheet.findMany({
    where: { characterId: sheet.characterId },
    orderBy: { version: "desc" },
    select: {
      id: true,
      version: true,
      title: true,
      status: true,
      generatedAt: true,
    },
  });

  const recommendation = aiBuildRecommendationSchema.parse(
    sheet.recommendationJson,
  );

  return {
    id: sheet.id,
    characterId: sheet.characterId,
    character: {
      id: sheet.character.id,
      name: sheet.character.name,
      region: sheet.character.region,
      isFixture: sheet.character.isFixture,
      guildName: sheet.character.guild?.name ?? null,
    },
    conversationId: sheet.conversationId,
    title: sheet.title,
    version: sheet.version,
    status: sheet.status as BuildSheetStatus,
    sourceDataVersion: sheet.sourceDataVersion,
    patchOrDataVersion: sheet.patchOrDataVersion,
    confidence: sheet.confidence,
    recommendation,
    evidenceRefs: recommendation.evidence,
    previousSheetId: sheet.previousSheetId,
    generatedAt: sheet.generatedAt.toISOString(),
    revisions: revisions.map((r) => ({
      ...r,
      generatedAt: r.generatedAt.toISOString(),
    })),
    feedbackEntries: sheet.feedbackEntries.map((f) => ({
      id: f.id,
      helpful: f.helpful,
      reasonTag: f.reasonTag,
      comment: f.comment,
      createdAt: f.createdAt.toISOString(),
    })),
  };
}

const MAX_FEEDBACK_NOTES = 10;

export async function addBuildSheetFeedback(
  buildSheetId: string,
  input: CreateFeedbackInput,
  db: PrismaClient = defaultPrisma,
) {
  const parsed = createFeedbackInputSchema.parse(input);

  const sheet = await db.buildSheet.findUnique({
    where: { id: buildSheetId },
    select: { id: true, characterId: true, version: true, title: true },
  });
  if (!sheet) {
    return null;
  }

  const feedback = await db.buildSheetFeedback.create({
    data: {
      buildSheetId: sheet.id,
      helpful: parsed.helpful,
      reasonTag: parsed.reasonTag ?? null,
      comment: parsed.comment ?? null,
    },
  });

  // Record explicit recommendation feedback into PlayerPreferenceProfile if present
  const noteParts = [
    `v${sheet.version} "${sheet.title}" (${parsed.helpful ? "도움됨" : "아쉬움"})`,
    parsed.reasonTag ? `[${parsed.reasonTag}]` : null,
    parsed.comment ? parsed.comment.slice(0, 100) : null,
  ].filter((part): part is string => part !== null);
  const summaryNote = noteParts.join(" ");
  // Append atomically so concurrent feedback cannot drop notes, and create the
  // profile when the player has not confirmed any preferences yet.
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "Character" WHERE "id" = ${sheet.characterId} FOR UPDATE
    `;
    const existingPref = await tx.playerPreferenceProfile.findUnique({
      where: { characterId: sheet.characterId },
      select: { feedbackNotes: true },
    });
    const nextNotes = [
      ...(existingPref?.feedbackNotes ?? []).slice(-(MAX_FEEDBACK_NOTES - 1)),
      summaryNote,
    ];
    await tx.playerPreferenceProfile.upsert({
      where: { characterId: sheet.characterId },
      update: { feedbackNotes: nextNotes },
      create: {
        characterId: sheet.characterId,
        preferredWeapons: [],
        dislikedWeapons: [],
        constraints: [],
        feedbackNotes: nextNotes,
      },
    });
  });

  return {
    id: feedback.id,
    buildSheetId: feedback.buildSheetId,
    helpful: feedback.helpful,
    reasonTag: feedback.reasonTag,
    comment: feedback.comment,
    createdAt: feedback.createdAt.toISOString(),
  };
}
