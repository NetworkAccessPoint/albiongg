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
    const latestSheet = await tx.buildSheet.findFirst({
      where: { characterId: parsed.characterId },
      orderBy: { version: "desc" },
    });

    const nextVersion = latestSheet ? latestSheet.version + 1 : 1;
    const linkedPreviousId = parsed.previousSheetId ?? latestSheet?.id ?? null;

    if (parsed.status === "active" && latestSheet && latestSheet.status === "active") {
      await tx.buildSheet.update({
        where: { id: latestSheet.id },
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
  const summaryNote = `v${sheet.version} (${parsed.helpful ? "도움됨" : "아쉬움"})${parsed.comment ? `: ${parsed.comment.slice(0, 100)}` : ""}`;
  const existingPref = await db.playerPreferenceProfile.findUnique({
    where: { characterId: sheet.characterId },
  });
  if (existingPref) {
    const nextNotes = [...existingPref.feedbackNotes.slice(-9), summaryNote];
    await db.playerPreferenceProfile.update({
      where: { characterId: sheet.characterId },
      data: { feedbackNotes: nextNotes },
    });
  }

  return {
    id: feedback.id,
    buildSheetId: feedback.buildSheetId,
    helpful: feedback.helpful,
    reasonTag: feedback.reasonTag,
    comment: feedback.comment,
    createdAt: feedback.createdAt.toISOString(),
  };
}
