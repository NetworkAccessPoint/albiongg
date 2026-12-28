import { NextResponse } from "next/server";
import { z } from "zod";

const webhookSchema = z.object({
  webhookUrl: z
    .string()
    .trim()
    .url()
    .refine(
      (u) =>
        u.startsWith("https://discord.com/api/webhooks/") ||
        u.startsWith("https://discordapp.com/api/webhooks/"),
      "올바른 Discord Webhook URL만 허용됩니다.",
    ),
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(1900),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = webhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          message:
            parsed.error.issues[0]?.message ??
            "Discord Webhook URL을 확인해 주세요.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const res = await fetch(parsed.data.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "AlbionGG 아발론 맵",
        embeds: [
          {
            title: parsed.data.title,
            description: parsed.data.content,
            color: 0xf59e0b,
            footer: { text: "albiongg.uk/avalon" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: { message: `Discord 전송 실패 (HTTP ${res.status})` } },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: { message: "Discord 웹훅 연결 중 오류가 발생했습니다." } },
      { status: 502 },
    );
  }
}
