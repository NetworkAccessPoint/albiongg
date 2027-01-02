import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/characters/ai-analyze/route";
import { analyzeCharacterSnapshot } from "@/lib/albion/analytics";
import { FICTIONAL_CHARACTER_FIXTURES } from "@/lib/albion/providers/fixture-data";
import { getDbCache, setDbCache } from "@/lib/db-cache";

vi.mock("@/lib/db-cache", () => ({ getDbCache: vi.fn(async () => null), setDbCache: vi.fn() }));
vi.mock("@/lib/albion/character-service", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/albion/character-service")>(),
  syncAndGetCharacterProfile: vi.fn(async () => {
    const snapshot = { ...FICTIONAL_CHARACTER_FIXTURES[0], isFixture: false, freshnessState: "fresh" as const };
    return { snapshot, analysis: analyzeCharacterSnapshot(snapshot) };
  }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function analyze(body = { region: "asia", name: "KaelenVane" }) {
  return POST(new Request("http://localhost/api/characters/ai-analyze", {
    method: "POST", body: JSON.stringify(body),
  }));
}

it("rejects oversized profile requests before loading records", async () => {
  vi.stubEnv("COACH_MAX_REQUEST_BYTES", "1024");
  expect((await analyze({ region: "asia", name: "가".repeat(400) })).status).toBe(413);
});

it("sends only public statistics and attaches the matching evidence", async () => {
  vi.stubEnv("AI_COACH_PROVIDER", "deepseek");
  vi.stubEnv("DEEPSEEK_API_BASE_URL", "https://example.invalid");
  vi.stubEnv("DEEPSEEK_MODEL", "test");
  vi.stubEnv("DEEPSEEK_API_KEY", "test");
  vi.mocked(getDbCache).mockResolvedValueOnce(null).mockResolvedValueOnce({
    updatedAt: new Date(), payload: { kills: 4, deaths: 1, solo: 2, weapon: "이전 무기" },
  });
  const report = { title: "테스트", summary: "요약", limits: "표본 한정",
    insights: [{ topic: "활동", observation: "활동일", evidence: "activity" }] };
  const call = vi.fn(async (_url: string, init: RequestInit) => {
    expect(String(init.body)).not.toMatch(/KaelenVane|Ironbound Vanguard/);
    return Response.json({ choices: [{ message: { content: JSON.stringify(report) } }] });
  });
  vi.stubGlobal("fetch", call);
  const { data } = await (await analyze()).json();
  expect(call).toHaveBeenCalledOnce();
  expect(data.report.insights[0].observation).toContain("교전이 관측된 날짜");
  expect(data.report.comparison).toContain("이전 무기 →");
  expect(setDbCache).toHaveBeenCalledTimes(2);
});

it("labels a local summary and does not cache it as AI", async () => {
  vi.stubEnv("AI_COACH_PROVIDER", "fake");
  const { data } = await (await analyze()).json();
  expect(data.model).toBe("summary");
  expect(setDbCache).not.toHaveBeenCalled();
});


it("returns 503 when the official server is unavailable", async () => {
  const { syncAndGetCharacterProfile, ProfileUnavailable } = await import("@/lib/albion/character-service");
  vi.mocked(syncAndGetCharacterProfile).mockRejectedValueOnce(new ProfileUnavailable());
  expect((await analyze()).status).toBe(503);
  expect(setDbCache).not.toHaveBeenCalled();
});
