import { NextResponse } from "next/server";
import { z } from "zod";
import { syncAndGetCharacterProfile, ProfileUnavailable, profileFailure } from "@/lib/albion/character-service";
import type { AlbionRegion } from "@/lib/albion/types";
import { checkCoachRateLimit } from "@/lib/coach/rate-limit";
import { getDbCache, setDbCache } from "@/lib/db-cache";
import { getServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const reqSchema = z.object({
  region: z.enum(["asia", "europe", "americas"]),
  name: z.string().trim().min(1).max(64),
  force: z.boolean().optional(),
});

const aiReportSchema = z.object({
  title: z.string().min(1).max(80),
  summary: z.string().min(1).max(600),
  insights: z.array(z.object({
    topic: z.string().min(1).max(60),
    observation: z.string().min(1).max(350),
    evidence: z.enum(["combat", "equipment", "activity", "economy"]),
  })).min(1).max(4),
  limits: z.string().min(1).max(350),
});

export type AiCharacterReport = z.infer<typeof aiReportSchema> & { comparison?: string };

const AI_REPORT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours in PostgreSQL

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("JSON block not found");
  return JSON.parse(candidate.slice(start, end + 1));
}

export async function POST(request: Request) {
  const clientIp =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const rate = checkCoachRateLimit(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: { message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." } },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    const limit = getServerEnv().COACH_MAX_REQUEST_BYTES;
    let bytes = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        void reader.cancel().catch(() => {});
        return NextResponse.json(
          { ok: false, error: { message: "요청 크기가 너무 큽니다." } },
          { status: 413 },
        );
      }
      chunks.push(value);
    }
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return NextResponse.json(
      { ok: false, error: { message: "잘못된 JSON 요청입니다." } },
      { status: 400 },
    );
  }

  const parsed = reqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { message: "캐릭터 이름과 서버를 확인해 주세요." } },
      { status: 400 },
    );
  }

  const { region, name, force } = parsed.data;
  const cacheKey = `playstyle:v1:${region}:${name.toLowerCase()}`;
  if (!force) {
    const dbCached = await getDbCache<{
      report: AiCharacterReport;
      model: string;
    }>(cacheKey);
    if (dbCached?.payload?.report) {
      return NextResponse.json({
        ok: true,
        data: {
          report: dbCached.payload.report,
          model: dbCached.payload.model,
          cached: true,
          cachedAt: dbCached.updatedAt.toISOString(),
        },
      });
    }
  }

  const profile = await syncAndGetCharacterProfile(
    region as AlbionRegion,
    name,
    { allowLive: true },
  ).catch(profileFailure);
  if (profile instanceof ProfileUnavailable) {
    return NextResponse.json({ ok: false, error: { message: profile.message } }, { status: 503 });
  }
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: { message: "캐릭터 데이터를 찾을 수 없습니다." } },
      { status: 404 },
    );
  }

  const env = getServerEnv();
  const { analysis, snapshot } = profile;
  const { soloKills, smallScaleKills, zvzKills, deathsCount, pveFame, gatheringFame } = snapshot.combatSummary;
  const facts = {
    combat: `솔로 ${soloKills}킬 · 2~7인 ${smallScaleKills}킬 · 8인 이상 ${zvzKills}킬 · 데스 ${deathsCount}건`,
    equipment: analysis.preferredWeapons.slice(0, 5).map(w => `${w.weaponName} ${w.usageCount}회`).join(" · ") || "관측 장비 없음",
    activity: `최근 ${snapshot.windowDays}일 중 교전이 관측된 날짜 ${snapshot.combatSummary.activeDays14d}일`,
    economy: `누적 PvE 명성 ${pveFame} · 채집 명성 ${gatheringFame}`,
  };
  const fallback = () => NextResponse.json({ ok: true, data: {
    model: "summary", cached: false, report: {
      title: "공개 기록 요약", summary: analysis.summaryKo,
      insights: Object.entries(facts).map(([topic, observation]) => ({
        topic, observation, evidence: topic,
      })),
      limits: snapshot.isFixture ? "예시 캐릭터의 기록입니다." : "AI 분석을 이용할 수 없어 공개 표본만 표시합니다.",
    },
  } });
  if (snapshot.isFixture || env.AI_COACH_PROVIDER !== "deepseek" || !env.DEEPSEEK_API_BASE_URL ||
      !env.DEEPSEEK_API_KEY || !env.DEEPSEEK_MODEL) return fallback();

  const baselineKey = "playstyle-baseline:" + region + ":" + snapshot.externalId;
  const previous = await getDbCache<{ kills: number; deaths: number; solo: number; weapon: string }>(baselineKey);
  const current = { kills: soloKills + smallScaleKills + zvzKills, deaths: deathsCount,
    solo: soloKills, weapon: analysis.preferredWeapons[0]?.weaponName ?? "확인 불가" };
  const before = previous?.payload;
  const comparison = before && snapshot.freshnessState === "fresh"
    ? `이전 분석(${previous.updatedAt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}) 대비 공개 표본 · 킬 ${before.kills} → ${current.kills} · 데스 ${before.deaths} → ${current.deaths} · 솔로 킬 ${before.solo} → ${current.solo} · 주 무기 ${before.weapon} → ${current.weapon}`
    : undefined;
  const compactSummary = JSON.stringify({ facts, missing: snapshot.missingFields,
    recent7Days: snapshot.trend?.week, comparison });
  const systemPrompt = `알비온 온라인 캐릭터의 게임 내 플레이 성향만 한국어로 분석한다.
입력은 제한된 공개 표본이다. 교전 규모, 관측 장비의 집중도와 다양성, 활동 빈도, 누적 생활 기록을 구분하라.
행동 패턴과 근거가 연결된 해석만 제시하라. 0은 미수집일 수도 있다. 표본이 적으면 판단을 보류하고 한계를 밝혀라.
이전 분석이 있으면 주 무기와 교전 비중의 변화를 근거로 설명한다. 표본 변화와 실제 실력 변화를 구분한다.
현실 성격이나 인적 특성, 의도, 스킬 숙련도, 승률, 실제 접속일, 팀 평가를 추측하거나 빌드를 추천하지 마라.
순수 JSON만 반환한다. title은 짧은 성향명, summary는 두 문장, insights는 1~4개, limits는 자료의 한계다.
{"title":"...","summary":"...","insights":[{"topic":"...","observation":"...","evidence":"combat"}],"limits":"..."}
evidence에는 근거가 되는 facts의 키 combat, equipment, activity, economy 중 하나만 쓴다.`;

  try {
    const endpoint = `${env.DEEPSEEK_API_BASE_URL.replace(/\/+$/, "")}/chat/completions`;
    let parsedReport: AiCharacterReport | null = null;
    let lastErr: unknown = null;

    for (let attempt = 0; attempt <= env.AI_MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
          },
          body: JSON.stringify({
            model: env.DEEPSEEK_MODEL,
            reasoning_effort: "low",
            temperature: attempt === 0 ? 0.2 : 0.05,
            max_tokens: 1800,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              {
                role: "user",
                content: `다음 캐릭터를 심층 분석해 유효한 한국어 JSON으로 반환해줘:\n${compactSummary}`,
              },
            ],
          }),
          signal: AbortSignal.timeout(env.AI_REQUEST_TIMEOUT_MS),
        });

        if (!res.ok) {
          if (res.status < 500) return fallback();
          throw new Error(`LLM HTTP ${res.status}`);
        }

        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content ?? "";
        parsedReport = aiReportSchema.parse(extractJson(content));
        for (const insight of parsedReport.insights) {
          insight.observation += " · " + facts[insight.evidence];
        }
        break;
      } catch (e) {
        lastErr = e;
      }
    }

    if (!parsedReport) {
      throw lastErr ?? new Error("Failed to parse AI report");
    }

    if (comparison) parsedReport.comparison = comparison;
    if (snapshot.freshnessState === "fresh") {
      await setDbCache(baselineKey, "playstyle_baseline", current, 90 * 86400000);
    }
    await setDbCache(
      cacheKey,
      "ai_report",
      { report: parsedReport, model: env.DEEPSEEK_MODEL },
      AI_REPORT_TTL_MS,
    );

    return NextResponse.json({
      ok: true,
      data: {
        report: parsedReport,
        model: env.DEEPSEEK_MODEL,
        cached: false,
        cachedAt: new Date().toISOString(),
      },
    });
  } catch {
    return fallback();
  }
}
