import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

const createSchema = z.object({
  name: z.string().trim().min(1).max(60).default("길드 아발론 맵"),
  anchorZone: z.string().trim().max(80).nullable().optional(),
  nodes: z.array(z.unknown()).max(120).default([]),
  edges: z.array(z.unknown()).max(200).default([]),
  trash: z.array(z.unknown()).max(100).default([]),
  audit: z.array(z.unknown()).max(200).default([]),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { message: "맵 데이터 형식이 올바르지 않습니다." } },
        { status: 400 },
      );
    }

    const id = randomBytes(5).toString("hex"); // 10-char URL-safe room ID
    const payload = {
      id,
      name: parsed.data.name,
      anchorZone: parsed.data.anchorZone ?? null,
      nodes: parsed.data.nodes,
      edges: parsed.data.edges,
      trash: parsed.data.trash,
      audit: parsed.data.audit,
      updatedAt: new Date().toISOString(),
    };

    await prisma.apiCache.create({
      data: {
        key: `avalon_room:${id}`,
        category: "avalon_map",
        payload: payload as Prisma.InputJsonValue,
        expiresAt: new Date(Date.now() + 30 * 86400000),
      },
    });

    return NextResponse.json({ ok: true, data: payload });
  } catch {
    return NextResponse.json(
      { ok: false, error: { message: "공유 맵 생성에 실패했습니다." } },
      { status: 500 },
    );
  }
}
