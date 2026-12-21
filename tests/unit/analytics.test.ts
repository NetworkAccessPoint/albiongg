import { describe, expect, it } from "vitest";
import { analyzeCharacterSnapshot } from "@/lib/albion/analytics";
import { FixtureAlbionDataProvider } from "@/lib/albion/providers/fixture-provider";

describe("Deterministic Character Analytics", () => {
  it("analyzes the fictional fixture KaelenVane deterministically with evidence and missing-data warnings", async () => {
    const provider = new FixtureAlbionDataProvider();
    const snapshot = await provider.getCharacterSnapshot("asia", "KaelenVane");
    expect(snapshot).not.toBeNull();

    const analysis = analyzeCharacterSnapshot(snapshot!);

    expect(analysis.primaryContentMode).toBe("solo");
    expect(analysis.likelyContentModes.map((m) => m.mode)).toEqual(
      expect.arrayContaining(["solo", "small_scale", "zvz", "gathering"]),
    );
    expect(analysis.preferredWeapons[0]?.weaponId).toBe("1h_battleaxe");
    expect(analysis.preferredWeapons[0]?.usageShare).toBe(0.62);
    expect(analysis.preferredWeapons[1]?.weaponId).toBe("bear_paws");
    expect(analysis.equipmentPatterns.length).toBeGreaterThanOrEqual(2);
    expect(analysis.confidence).toBeGreaterThan(0.5);
    expect(analysis.confidence).toBeLessThanOrEqual(0.95);

    // Missing data warnings must surface incomplete fixture fields
    expect(analysis.missingDataWarnings.length).toBeGreaterThanOrEqual(3);
    expect(
      analysis.missingDataWarnings.some((w) => w.includes("데이터 부족")),
    ).toBe(true);

    // Explicit evidence references back to snapshot fields
    expect(analysis.evidenceRefs.length).toBeGreaterThanOrEqual(4);
    expect(
      analysis.evidenceRefs.every(
        (ref) =>
          ref.signalId.length > 0 &&
          ref.fieldPath.startsWith("snapshot.") &&
          ref.observedValue.length > 0,
      ),
    ).toBe(true);
  });

  it("reduces confidence and warns when sample size is small and snapshot is stale", async () => {
    const provider = new FixtureAlbionDataProvider();
    const snapshot = await provider.getCharacterSnapshot("asia", "KaelenVane");
    expect(snapshot).not.toBeNull();

    const degraded = structuredClone(snapshot!);
    degraded.freshnessState = "stale";
    degraded.combatSummary.soloKills = 2;
    degraded.combatSummary.smallScaleKills = 1;
    degraded.combatSummary.zvzKills = 0;
    degraded.combatSummary.activeDays14d = 2;
    degraded.combatSummary.avgPartySize = null;

    const analysis = analyzeCharacterSnapshot(degraded);

    expect(analysis.confidence).toBeLessThan(0.5);
    expect(
      analysis.missingDataWarnings.some((w) => w.includes("표본 부족")),
    ).toBe(true);
    expect(
      analysis.missingDataWarnings.some((w) => w.includes("신선도 주의")),
    ).toBe(true);
  });
});
