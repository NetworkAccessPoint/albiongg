import { NextResponse } from "next/server";
import { z } from "zod";
import { syncAndGetCharacterProfile } from "@/lib/albion/character-service";
import type { AlbionRegion } from "@/lib/albion/types";
import { checkCoachRateLimit } from "@/lib/coach/rate-limit";
import { getServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const reqSchema = z.object({
  region: z.enum(["asia", "europe", "americas"]),
  name: z.string().trim().min(1).max(64),
  force: z.boolean().optional(),
});

const aiReportSchema = z.object({
  archetype_title: z.string().min(2).max(200),
  overall_grade: z.string().min(1).max(80),
  executive_summary: z.string().min(10).max(2000),
  strengths: z.array(z.string().min(2).max(400)).min(1).max(6),
  weaknesses: z.array(z.string().min(2).max(400)).min(1).max(6),
  pvp_matchup_insight: z.string().min(10).max(1500),
  growth_roadmap: z
    .array(
      z.object({
        title: z.string().min(2).max(120),
        action: z.string().min(5).max(500),
        impact: z.string().min(3).max(300),
      }),
    )
    .min(1)
    .max(5),
  recommended_next_weapons: z.array(z.string().min(2).max(200)).min(1).max(6),
});

export type AiCharacterReport = z.infer<typeof aiReportSchema>;

const reportCache = new Map<
  string,
  { createdAt: number; report: AiCharacterReport; model: string }
>();
const CACHE_TTL_MS = 15 * 60 * 1000;

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("JSON block not found");
  return JSON.parse(candidate.slice(start, end + 1));
}

function buildFallbackReport(
  name: string,
  pveTotal: number,
  craftingTotal: number,
  killFame: number,
  deathFame: number,
  topWeapon: string,
): AiCharacterReport {
  const ratio = deathFame > 0 ? (killFame / deathFame).toFixed(2) : "—";
  return {
    archetype_title:
      craftingTotal > 10_000_000
        ? "PvE · 제작 병행 멀티 플레이어"
        : pveTotal > killFame * 3
          ? "PvE 파밍 중심 성장형 파이터"
          : "PvP 교전 중심 전투가",
    overall_grade:
      pveTotal + killFame > 300_000_000 ? "베테랑" : "중급 성장 구간",
    executive_summary: `${name} 캐릭터는 누적 PvE 명성 ${(pveTotal / 1_000_000).toFixed(1)}M, 제작 명성 ${(craftingTotal / 1_000_000).toFixed(1)}M, PvP 킬/데스 명성비 ${ratio}를 기록 중입니다. 주력 무기(${topWeapon})를 기반으로 안정적인 경제·전투 밸런스를 갖추고 있으며, 최근 교전 표본을 토대로 취약 매치업을 보완하면 승률을 더 끌어올릴 수 있습니다.`,
    strengths: [
      `누적 PvE 명성 ${(pveTotal / 1_000_000).toFixed(1)}M 기반의 탄탄한 기본 스펙`,
      `주력 무기 ${topWeapon} 중심의 일관된 숙련도 축적`,
      craftingTotal > 1_000_000
        ? `제작 명성 ${(craftingTotal / 1_000_000).toFixed(1)}M으로 자체 실버 수급 기반 보유`
        : "실전 교전 참여도가 꾸준히 유지되는 활동성",
    ],
    weaknesses: [
      "최근 데스 패턴 대비 방어기·탈출기(신발/망토) 운용 점검 필요",
      "특정 카운터 무기군 상대로 교전 선택 기준(싸울 각 vs 빠질 각) 정교화 필요",
    ],
    pvp_matchup_insight:
      "최근 교전 기록에서 데스가 집중된 무기군을 상대로는 선진입보다 상대 핵심 스킬을 뺀 뒤 반격하는 운영이 유리합니다.",
    growth_roadmap: [
      {
        title: "주력 트리 100 스펙 완성 및 IP 효율화",
        action: `${topWeapon} 계열 주력 무기·방어구 전문화를 집중 투자해 동티어 대비 +100 IP 우위를 확보하세요.`,
        impact: "동일 예산으로 교전 생존율 및 킬 결정력 상승",
      },
      {
        title: "취약 매치업 대응 방어구 스왑 연습",
        action: "자주 당하는 무기 상대로 머리/포션(정화·저항·거대화)을 상황에 맞게 교체해 보세요.",
        impact: "불리한 교전에서의 데스 손실 실버 절감",
      },
    ],
    recommended_next_weapons: [
      `${topWeapon} (주력 심화)`,
      "배틀액스 또는 카빙 소드 (솔로·소규모 범용)",
    ],
  };
}

export async function POST(request: Request) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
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
    body = await request.json();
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
  const cacheKey = `${region}:${name.toLowerCase()}`;
  const cached = reportCache.get(cacheKey);
  if (!force && cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
    return NextResponse.json({
      ok: true,
      data: {
        report: cached.report,
        model: cached.model,
        cached: true,
      },
    });
  }

  const profile = await syncAndGetCharacterProfile(
    region as AlbionRegion,
    name,
    { allowLive: true },
  );
  if (!profile) {
    return NextResponse.json(
      { ok: false, error: { message: "캐릭터 데이터를 찾을 수 없습니다." } },
      { status: 404 },
    );
  }

  const env = getServerEnv();
  const raw = (profile.snapshot.rawPayload ?? {}) as Record<string, unknown>;
  const lifetime = (raw.lifetime ?? {}) as Record<string, number>;
  const topWeapon =
    profile.analysis.preferredWeapons[0]?.weaponName ?? "주력 무기 미확인";

  if (
    env.AI_COACH_PROVIDER !== "deepseek" ||
    !env.DEEPSEEK_API_BASE_URL ||
    !env.DEEPSEEK_API_KEY ||
    !env.DEEPSEEK_MODEL
  ) {
    const report = buildFallbackReport(
      profile.character.name,
      lifetime.pveTotal ?? profile.snapshot.combatSummary.pveFame,
      lifetime.craftingTotal ?? 0,
      profile.snapshot.combatSummary.killFame,
      profile.snapshot.combatSummary.deathFame,
      topWeapon,
    );
    return NextResponse.json({
      ok: true,
      data: { report, model: "deterministic-fallback", cached: false },
    });
  }

  const dataSummary = {
    character: profile.character.name,
    region: profile.character.region,
    guild: profile.character.guild?.name ?? "무소속",
    alliance: profile.character.guild?.allianceTag ?? null,
    sampledCombatEvents: raw.sampledEvents ?? 0,
    fameRatio: raw.fameRatio ?? null,
    combatSummary: profile.snapshot.combatSummary,
    lifetimeBreakdown: lifetime,
    preferredWeapons: profile.analysis.preferredWeapons.slice(0, 6),
    topKilledWeapons: raw.topKilledWeapons ?? [],
    topDiedToWeapons: raw.topDiedToWeapons ?? [],
    likelyContentModes: profile.analysis.likelyContentModes,
  };

  const systemPrompt = `너는 알비온 온라인(Albion Online) 최고 수준의 데이터 애널리스트이자 PvP/PvE/경제 코치다.
주어진 실제 게임 공식 API 데이터(누적 PvE 세부 명성, 제작/채집/농사/낚시 명성, 최근 최대 100여 건의 PvP 교전 무기별 K/D·IP, 처치/사망 무기 상성)를 바탕으로 날카롭고 실용적인 한국어 캐릭터 심층 분석 리포트를 작성하라.
반드시 아래 JSON 스키마만 순수 JSON으로 출력하라 (마크다운 설명문 금지, 없는 수치를 지어내지 말 것):
{
  "archetype_title": "플레이어 핵심 정체성을 한 줄로 표현 (예: 아웃랜드·아발론 중심 제작 병행 하이브리드 파이터)",
  "overall_grade": "경험치·명성 기반 등급 (예: 베테랑 / 상급 파이터 / 중급 성장형 등)",
  "executive_summary": "실제 수치를 인용한 3~4문장 종합 진단",
  "strengths": ["데이터 근거가 있는 구체적 강점 3~4개"],
  "weaknesses": ["데이터 근거가 있는 구체적 약점 및 개선 포인트 3~4개"],
  "pvp_matchup_insight": "자주 처치한 무기 vs 자주 당한 무기 패턴과 실전 대처 전략",
  "growth_roadmap": [
    { "title": "단계 제목", "action": "구체적 실행 방법", "impact": "기대 효과" }
  ],
  "recommended_next_weapons": ["이 캐릭터의 성향과 스펙에 잘 맞는 추천 무기/빌드 2~3개"]
}`;

  try {
    const endpoint = `${env.DEEPSEEK_API_BASE_URL.replace(/\/+$/, "")}/chat/completions`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.DEEPSEEK_MODEL,
        temperature: 0.25,
        max_tokens: 4096,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `다음 알비온 온라인 캐릭터 데이터를 심층 분석해 JSON으로 반환해줘:\n${JSON.stringify(dataSummary)}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      throw new Error(`LLM HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content ?? "";
    const parsedReport = aiReportSchema.parse(extractJson(content));

    reportCache.set(cacheKey, {
      createdAt: Date.now(),
      report: parsedReport,
      model: env.DEEPSEEK_MODEL,
    });

    return NextResponse.json({
      ok: true,
      data: {
        report: parsedReport,
        model: env.DEEPSEEK_MODEL,
        cached: false,
      },
    });
  } catch {
    const fallback = buildFallbackReport(
      profile.character.name,
      lifetime.pveTotal ?? profile.snapshot.combatSummary.pveFame,
      lifetime.craftingTotal ?? 0,
      profile.snapshot.combatSummary.killFame,
      profile.snapshot.combatSummary.deathFame,
      topWeapon,
    );
    return NextResponse.json({
      ok: true,
      data: {
        report: fallback,
        model: "fallback-summary",
        cached: false,
      },
    });
  }
}
