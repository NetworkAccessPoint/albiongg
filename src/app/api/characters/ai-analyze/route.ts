import { NextResponse } from "next/server";
import { z } from "zod";
import { syncAndGetCharacterProfile } from "@/lib/albion/character-service";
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
  archetype_title: z.string().min(1),
  overall_grade: z.string().min(1),
  public_tags: z
    .array(z.string().min(1))
    .transform((arr) => arr.slice(0, 6))
    .optional(),
  ally_perspective: z.string().min(1).optional(),
  enemy_perspective: z.string().min(1).optional(),
  blind_spot: z.string().min(1).optional(),
  executive_summary: z.string().min(1),
  strengths: z
    .array(z.string().min(1))
    .min(1)
    .transform((arr) => arr.slice(0, 6)),
  weaknesses: z
    .array(z.string().min(1))
    .min(1)
    .transform((arr) => arr.slice(0, 6)),
  pvp_matchup_insight: z.string().min(1),
  growth_roadmap: z
    .array(
      z.object({
        title: z.string().min(1),
        action: z.string().min(1),
        impact: z.string().min(1),
      }),
    )
    .min(1)
    .transform((arr) => arr.slice(0, 5)),
  recommended_next_weapons: z
    .array(z.string().min(1))
    .min(1)
    .transform((arr) => arr.slice(0, 6)),
});

export type AiCharacterReport = z.infer<typeof aiReportSchema>;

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
    public_tags: [
      pveTotal > 100_000_000 ? "#파밍_베테랑" : "#성장형_모험가",
      craftingTotal > 10_000_000 ? "#자급자족_제작러" : "#실전파_전투가",
      `#${topWeapon.split(" ")[0]}_장인`,
    ],
    ally_perspective:
      "아군과 길드원 입장에서는 꾸준한 파밍과 활동량으로 팀의 허리를 받쳐주는 성실한 멤버로 비칩니다.",
    enemy_perspective:
      "상대방 입장에서는 주력 무기 숙련도가 높아 정면 각을 주면 까다롭지만, 이탈 타이밍을 노리면 빈틈을 파고들 수 있는 상대로 보입니다.",
    blind_spot:
      "본인은 평소 스타일에 익숙해져 놓치기 쉽지만, 누적 PvE·경제 기반에 비해 PvP 생존 세팅 투자만 조금 보완해도 체감 전투력이 크게 올라갈 잠재력이 있습니다.",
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
  const cacheKey = `ai_report:${region}:${name.toLowerCase()}`;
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

  const compactWeapons = profile.analysis.preferredWeapons
    .slice(0, 5)
    .map(
      (w) =>
        `${w.weaponName}(${w.usageCount}회, ${w.killCount}킬/${w.deathCount}데스, IP ${w.avgItemPower ?? "미확인"})`,
    )
    .join(", ");
  const killedList = (
    (raw.topKilledWeapons as Array<{ weapon: string; count: number }>) ?? []
  )
    .map((w) => `${w.weapon}×${w.count}`)
    .join(", ");
  const diedList = (
    (raw.topDiedToWeapons as Array<{ weapon: string; count: number }>) ?? []
  )
    .map((w) => `${w.weapon}×${w.count}`)
    .join(", ");

  const compactSummary = [
    `캐릭터: ${profile.character.name} (${profile.character.region}, 길드: ${profile.character.guild?.name ?? "무소속"})`,
    `누적 PvE: ${Math.round((lifetime.pveTotal ?? 0) / 1e6)}M (아웃랜드 ${Math.round((lifetime.pveOutlands ?? 0) / 1e6)}M, 아발론 ${Math.round((lifetime.pveAvalon ?? 0) / 1e6)}M, 미스트 ${Math.round((lifetime.pveMists ?? 0) / 1e6)}M, 헬게이트 ${Math.round((lifetime.pveHellgate ?? 0) / 1e6)}M)`,
    `경제/생활: 제작 ${Math.round((lifetime.craftingTotal ?? 0) / 1e6)}M, 농사 ${Math.round((lifetime.farmingFame ?? 0) / 1e6)}M, 채집 ${Math.round((lifetime.gatheringTotal ?? 0) / 1e6)}M`,
    `PvP: 킬명성 ${Math.round(profile.snapshot.combatSummary.killFame / 1e6)}M, 데스명성 ${Math.round(profile.snapshot.combatSummary.deathFame / 1e6)}M, 명성비 ${raw.fameRatio ?? "미확인"}, 최근 표본 ${raw.sampledEvents ?? 0}건 (솔로 ${profile.snapshot.combatSummary.soloKills}킬 / 소규모 ${profile.snapshot.combatSummary.smallScaleKills}킬 / ZvZ ${profile.snapshot.combatSummary.zvzKills}킬 / ${profile.snapshot.combatSummary.deathsCount}데스)`,
    `주력 무기: ${compactWeapons || "없음"}`,
    `자주 처치한 무기: ${killedList || "표본 없음"}`,
    `자주 당한 무기: ${diedList || "표본 없음"}`,
  ].join("\n");

  const systemPrompt = `너는 알비온 온라인 전문 데이터 애널리스트다. 실제 수치만 근거로 한국어 순수 JSON만 출력하라. JSON 문자열 내부에는 큰따옴표(")를 쓰지 말고 작은따옴표(')만 사용하라. 특히 '남들이 이 플레이어를 어떻게 보는지'(아군/길드원의 시선, 적/상대방의 시선, 본인은 잘 모르는 숨은 특징, 재미있고 정확한 해시태그 별명 3~4개)를 생생하게 담아라:
{"archetype_title":string,"overall_grade":string,"public_tags":string[],"ally_perspective":string,"enemy_perspective":string,"blind_spot":string,"executive_summary":string,"strengths":string[],"weaknesses":string[],"pvp_matchup_insight":string,"growth_roadmap":[{"title":string,"action":string,"impact":string}],"recommended_next_weapons":string[]}`;

  try {
    const endpoint = `${env.DEEPSEEK_API_BASE_URL.replace(/\/+$/, "")}/chat/completions`;
    let parsedReport: AiCharacterReport | null = null;
    let lastErr: unknown = null;

    for (let attempt = 0; attempt < 2; attempt++) {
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
            max_tokens: 4096,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              {
                role: "user",
                content: `다음 캐릭터를 심층 분석해 유효한 한국어 JSON으로 반환해줘:\n${compactSummary}`,
              },
            ],
          }),
          signal: AbortSignal.timeout(55000),
        });

        if (!res.ok) {
          throw new Error(`LLM HTTP ${res.status}`);
        }

        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content ?? "";
        parsedReport = aiReportSchema.parse(extractJson(content));
        break;
      } catch (e) {
        lastErr = e;
      }
    }

    if (!parsedReport) {
      throw lastErr ?? new Error("Failed to parse AI report");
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
  } catch (err) {
    console.error("[ai-analyze] DeepSeek call failed:", err);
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
