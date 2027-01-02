import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

const ID_RE = /^[a-f0-9]{8,16}$/;

const updateSchema = z.object({
  updatedAt: z.string().datetime(),
  name: z.string().trim().min(1).max(60),
  anchorZone: z.string().trim().max(80).nullable().optional(),
  nodes: z.array(z.unknown()).max(120),
  edges: z.array(z.unknown()).max(200),
  trash: z.array(z.unknown()).max(100),
  audit: z.array(z.unknown()).max(200),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!ID_RE.test(id)) {
    return NextResponse.json(
      { ok: false, error: { message: "잘못된 맵 ID입니다." } },
      { status: 400 },
    );
  }

  const hit = await prisma.apiCache.findFirst({
    where: { key: `avalon_room:${id}`, expiresAt: { gt: new Date() } },
  });
  if (!hit) {
    return NextResponse.json(
      { ok: false, error: { message: "공유 맵을 찾을 수 없거나 만료되었습니다." } },
      { status: 404 },
    );
  }

  return NextResponse.json({ ok: true, data: hit.payload });
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!ID_RE.test(id)) {
    return NextResponse.json(
      { ok: false, error: { message: "잘못된 맵 ID입니다." } },
      { status: 400 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { message: "저장할 맵 데이터가 올바르지 않습니다." } },
      { status: 400 },
    );
  }

  const payload = {
    id,
    name: parsed.data.name,
    anchorZone: parsed.data.anchorZone ?? null,
    nodes: parsed.data.nodes,
    edges: parsed.data.edges,
    trash: parsed.data.trash,
    audit: parsed.data.audit,
    updatedAt: new Date(Math.max(Date.now(), Date.parse(parsed.data.updatedAt) + 1)).toISOString(),
  };

  try {
    const { count } = await prisma.apiCache.updateMany({
      where: {
        key: `avalon_room:${id}`,
        expiresAt: { gt: new Date() },
        payload: { path: ["updatedAt"], equals: parsed.data.updatedAt },
      },
      data: {
        payload: payload as Prisma.InputJsonValue,
        expiresAt: new Date(Date.now() + 30 * 86400000),
      },
    });
    if (!count) return NextResponse.json({ ok: false }, { status: 409 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  return NextResponse.json({ ok: true, data: payload });
}
