# 전투 리플레이 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/battles`에서 전투 하나를 열면 공개 처치 기록을 시간순으로 재생할 수 있게 한다.

**Architecture:** 서버의 `buildBattleAnalytics()`가 가벼운 재생 기록을 만들어 넘긴다. 재생 규칙은 순수 함수로 분리하고, 클라이언트 컴포넌트는 현재 시각만 상태로 가지며 매번 그 시점의 화면을 계산한다.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind 3, Vitest 3 (모두 기존 설치분)

**Spec:** [docs/superpowers/specs/2027-01-02-battle-replay-design.md](../specs/2027-01-02-battle-replay-design.md) (승인됨)

## Global Constraints

- 새 라이브러리, DB 스키마 변경, 로그인, 3D, 장면 공유 링크를 넣지 않는다.
- 여러 전투를 합산한 화면과 `/live`는 기존 동작을 유지한다.
- 위치, 생존자 수, 부활 시점은 표시하지 않는다. 진영에는 "추정"을 붙인다.
- 진영 색은 기존 A `sky`, B `crimson`을 쓴다. 강조 테두리는 처치자 `amberforge`, 피해자 흰색, 어시스트 회색이다.
- 자동 재생, 깜빡임, 이동 효과를 쓰지 않는다.
- 작업 브랜치는 `feat/battle-replay`. 푸시와 배포는 이 계획에 없다.

## Review Focus

- 같은 시각의 처치 여러 건: "다음 킬"에서 막히지 않고 한 번에 적용된다 → Task 1
- 가려졌던 탭으로 돌아옴: 재생 시각이 갑자기 건너뛰지 않는다 → Task 1
- 기록이 일부만 온 전투: 전체가 재생된 것처럼 보이지 않고 부족한 건수가 보인다 → Task 1, 3
- 막 끝났거나 진행 중인 전투: 잘린 기록이 7일간 남지 않는다 → Task 2
- 한쪽 진영이나 장비 정보가 없는 전투: 오류 없이 0과 "장비 미확인"으로 표시된다 → Task 3

---

### Task 1: 재생 기록과 규칙

**Files:**
- Create: `src/lib/albion/battle-replay.ts`
- Modify: `src/lib/albion/battle-analytics.ts` (`BattleAnalyticsResult`, `buildBattleAnalytics`의 반환값)
- Test: `tests/unit/battle-replay.test.ts`

**Interfaces:**
- Consumes: `KillEvent` (`./gameinfo`에서 **타입만** 가져온다. 클라이언트 번들에 zod가 들어가지 않게 하기 위함)
- Produces:

```ts
export type ReplaySide = "A" | "B" | "C";
export interface ReplayEvent { t: number; k: number; v: number; fame: number; assists: number[] }
export interface ReplayState {
  applied: number;                    // 현재까지 적용된 처치 수
  kills: Record<ReplaySide, number>;
  deaths: Record<ReplaySide, number>;
  down: Set<number>;                  // 꺼진 사람의 players 위치
}
export function buildReplayEvents(events: KillEvent[], players: { id: string }[]): ReplayEvent[];
export function replayDuration(events: ReplayEvent[]): number;   // 마지막 t + 1000, 비면 0
export function replayStateAt(events: ReplayEvent[], sides: ReplaySide[], t: number): ReplayState;
export function nextKillTime(events: ReplayEvent[], t: number): number | null;
export function prevKillTime(events: ReplayEvent[], t: number): number | null;
export function busiestStart(events: ReplayEvent[]): number;     // 20초 구간 [t, t + 20000)
export function killBuckets(events: ReplayEvent[], sides: ReplaySide[]): Record<ReplaySide, number>[]; // 100칸
export function advance(t: number, elapsedMs: number, speed: number, duration: number): number;
export function highlightMs(speed: number): number;              // max(2500, speed * 600)
export function coverageText(received: number, total: number): string | null;
```

`BattleAnalyticsResult`에는 `replay: ReplayEvent[]`를 추가한다. 위치 번호는 정렬이 끝난 `players` 배열 기준이다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
import { expect, it } from "vitest";
import { buildBattleAnalytics } from "@/lib/albion/battle-analytics";
import {
  advance, buildReplayEvents, busiestStart, coverageText, highlightMs, killBuckets,
  nextKillTime, prevKillTime, replayDuration, replayStateAt,
  type ReplayEvent, type ReplaySide,
} from "@/lib/albion/battle-replay";

const sides: ReplaySide[] = ["A", "B", "C"];
const ev = (t: number, k: number, v: number, assists: number[] = []): ReplayEvent =>
  ({ t, k, v, fame: 0, assists });
const raw = (EventId: number, sec: string, k: string, v: string, parts: string[] = []) => ({
  EventId, TimeStamp: `2026-03-01T10:30:${sec}Z`, TotalVictimKillFame: 10.6,
  Killer: { Id: k, Name: k }, Victim: { Id: v, Name: v },
  Participants: parts.map((Id) => ({ Id, Name: Id })),
});

it("orders by time then EventId and maps people to player indexes", () => {
  const players = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const events = [raw(9, "05", "b", "a"), raw(8, "05", "a", "b"), raw(10, "00", "a", "c", ["a", "b", "b"])];
  expect(buildReplayEvents(events, players)).toEqual([
    { t: 0, k: 0, v: 2, fame: 11, assists: [1] },
    { t: 5000, k: 0, v: 1, fame: 11, assists: [] },
    { t: 5000, k: 1, v: 0, fame: 11, assists: [] },
  ]);
});

it("keeps every kill in analytics, beyond the 120-item feed", () => {
  const a = buildBattleAnalytics(Array.from({ length: 130 }, (_, i) => raw(i + 1, "00", "a", "b")));
  expect(a.killFeed).toHaveLength(120);
  expect(a.replay).toHaveLength(130);
  expect([a.players[a.replay[0].k].id, a.players[a.replay[0].v].id]).toEqual(["a", "b"]);
});

it("counts kills and deaths by side, including repeat deaths and same-side kills", () => {
  expect(replayStateAt([ev(0, 0, 1), ev(40000, 0, 1), ev(50000, 1, 1)], sides, 50000)).toEqual({
    applied: 3, kills: { A: 2, B: 1, C: 0 }, deaths: { A: 0, B: 3, C: 0 }, down: new Set([1]),
  });
});

it("relights a fallen player at 30s but not at 29.999s, as killer or assist", () => {
  expect(replayStateAt([ev(0, 0, 1), ev(29999, 1, 2)], sides, 29999).down.has(1)).toBe(true);
  expect(replayStateAt([ev(0, 0, 1), ev(30000, 1, 2)], sides, 30000).down.has(1)).toBe(false);
  expect(replayStateAt([ev(0, 0, 1), ev(30000, 0, 2, [1])], sides, 30000).down.has(1)).toBe(false);
});

it("steps over kills that share a timestamp as one moment", () => {
  const e = [ev(0, 0, 1), ev(5000, 0, 1), ev(5000, 1, 0), ev(9000, 0, 2)];
  expect([nextKillTime(e, 0), nextKillTime(e, 5000), nextKillTime(e, 9000)]).toEqual([5000, 9000, null]);
  expect([prevKillTime(e, 9000), prevKillTime(e, 5000), prevKillTime(e, 0)]).toEqual([5000, 0, null]);
  expect(replayStateAt(e, sides, 5000).applied).toBe(3);
});

it("picks the earliest busiest 20s window and excludes its end", () => {
  expect(busiestStart([ev(0, 0, 1), ev(20000, 0, 1), ev(39999, 0, 1), ev(80000, 0, 1), ev(81000, 0, 1)])).toBe(20000);
  expect(busiestStart([])).toBe(0);
});

it("spreads every kill over 100 buckets", () => {
  const e = [ev(0, 0, 1), ev(99000, 1, 0)];
  const b = killBuckets(e, sides);
  expect(replayDuration(e)).toBe(100000);
  expect([b.length, b[0].A, b[99].B]).toEqual([100, 1, 1]);
});

it("does not jump after a hidden tab and stops at the end", () => {
  expect(advance(1000, 100, 4, 60000)).toBe(1400);
  expect(advance(1000, 60000, 4, 60000)).toBe(2000); // 한 번에 최대 250ms만 인정
  expect(advance(59900, 100, 10, 60000)).toBe(60000);
});

it("keeps highlights readable at high speed and states missing records", () => {
  expect([highlightMs(1), highlightMs(4), highlightMs(10)]).toEqual([2500, 2500, 6000]);
  expect(coverageText(350, 497)).toBe("497킬 중 350킬 기록 · 일부 처치 누락");
  expect(coverageText(497, 497)).toBeNull();
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run tests/unit/battle-replay.test.ts`
Expected: `battle-replay` 모듈을 찾지 못해 FAIL

- [ ] **Step 3: `battle-replay.ts`에 위 함수를 구현**

`replayStateAt`은 `t` 이하의 기록을 처음부터 적용한다. 기록마다 **먼저** 처치자와 어시스트 중 사망 후 30,000ms 이상 지난 사람을 켜고, **그다음** 피해자를 끈다.

- [ ] **Step 4: `buildBattleAnalytics` 반환값에 `replay: buildReplayEvents(distinct, players)` 추가**

- [ ] **Step 5: 통과 확인**

Run: `npx vitest run tests/unit/battle-replay.test.ts && npm run typecheck`
Expected: 9개 PASS, 타입 오류 없음

- [ ] **Step 6: Commit**

```bash
git add src/lib/albion/battle-replay.ts src/lib/albion/battle-analytics.ts tests/unit/battle-replay.test.ts
git commit -m "feat(battles): add battle replay data and rules"
```

### Task 2: 덜 받은 전투의 캐시 시간 (제외됨)

> 최신 `main`이 같은 문제를 이미 해결해, 합칠 때 이 작업의 코드를 뺐다.

**Files:**
- Modify: `src/lib/albion/gameinfo.ts` (`battleEvents`의 1500 상한)
- Modify: `src/app/battles/page.tsx` (`loadBattleWithDbCache`)
- Test: `tests/unit/gameinfo.test.ts`

**Interfaces:**
- Produces: `export const MAX_BATTLE_EVENTS = 1500`, `export function battleCacheTtl(received: number, totalKills: number, startTime: string, now = Date.now()): number`

- [ ] **Step 1: 실패하는 테스트 추가** (`battleCacheTtl`을 기존 import에 추가)

```ts
it("caches a battle for 7 days only when it is settled and fully recorded", () => {
  const start = "2026-03-01T10:00:00Z";
  const at = (ms: number) => Date.parse(start) + ms;
  const WEEK = 604_800_000, SHORT = 600_000, TWO_HOURS = 7_200_000;
  expect(battleCacheTtl(497, 497, start, at(TWO_HOURS))).toBe(WEEK);
  expect(battleCacheTtl(350, 497, start, at(TWO_HOURS))).toBe(SHORT);
  expect(battleCacheTtl(497, 497, start, at(TWO_HOURS - 1))).toBe(SHORT);
  expect(battleCacheTtl(1500, 2000, start, at(TWO_HOURS))).toBe(WEEK);
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run tests/unit/gameinfo.test.ts`
Expected: `battleCacheTtl is not a function`으로 FAIL

- [ ] **Step 3: `battleCacheTtl` 구현**, `battleEvents`의 숫자 1500 두 곳을 `MAX_BATTLE_EVENTS`로 교체

- [ ] **Step 4: `page.tsx`에서 캐시 키 끝을 `:v3`에서 `:v4`로 바꾸고, 고정 7일 대신 `battleCacheTtl(fetchedEvents.length, fetchedSummary.totalKills, fetchedSummary.startTime)` 사용**

- [ ] **Step 5: 통과 확인**

Run: `npx vitest run tests/unit/gameinfo.test.ts && npm run typecheck`
Expected: 모두 PASS, 타입 오류 없음

- [ ] **Step 6: Commit**

```bash
git add src/lib/albion/gameinfo.ts src/app/battles/page.tsx tests/unit/gameinfo.test.ts
git commit -m "fix(battles): refetch partial or ongoing battles sooner"
```

### Task 3: 재생 화면과 연결

**Files:**
- Create: `src/components/battle-replay.tsx`
- Modify: `src/components/battle-analytics-board.tsx` (`BattleAnalyticsBoard` props, `KillTimelineChart` 자리)
- Modify: `src/app/battles/page.tsx` (`BattleAnalyticsBoard` 호출, 상단 안내 문구)
- Modify: `vitest.config.ts` (`esbuild: { jsx: "automatic" }`, 컴포넌트를 테스트에서 그리기 위함)
- Test: `tests/unit/battle-replay-view.test.ts`

**Interfaces:**
- Consumes: Task 1의 모든 함수와 `analytics.replay`
- Produces:

```ts
export function BattleReplay(props: { analytics: BattleAnalyticsResult; totalKills: number }): JSX.Element | null;
// BattleAnalyticsBoard에 추가하는 prop
single: { battleId: number; totalKills: number } | null;
```

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { BattleAnalyticsBoard } from "@/components/battle-analytics-board";
import { buildBattleAnalytics } from "@/lib/albion/battle-analytics";

const kill = (EventId: number, sec: string) => ({
  EventId, TimeStamp: `2026-03-01T10:30:${sec}Z`,
  Killer: { Id: "a", Name: "Ann", GuildName: "Alpha" },
  Victim: { Id: "b", Name: "Bob", GuildName: "Beta" },
});
const draw = (count: number, single: { battleId: number; totalKills: number } | null) =>
  renderToStaticMarkup(createElement(BattleAnalyticsBoard, {
    region: "asia", single,
    analytics: buildBattleAnalytics([kill(1, "00"), kill(2, "30")].slice(0, count)),
  }));

it("replaces the chart with a paused replay for a single battle", () => {
  const html = draw(2, { battleId: 9, totalKills: 2 });
  expect(html).toContain("전투 리플레이");
  expect(html).toContain("0:00 / 0:31");
  expect(html).toContain("추정");
  expect(html).toContain("장비 미확인");
  expect(html).not.toContain("시간대별 교전 흐름");
  expect(html).not.toContain("일부 처치 누락");
});
it("says how many kills are missing", () =>
  expect(draw(2, { battleId: 9, totalKills: 5 })).toContain("5킬 중 2킬 기록 · 일부 처치 누락"));
it("keeps the existing chart for merged battles", () => {
  expect(draw(2, null)).toContain("시간대별 교전 흐름");
  expect(draw(2, null)).not.toContain("전투 리플레이");
});
it("hides the replay when there are fewer than two kills", () =>
  expect(draw(1, { battleId: 9, totalKills: 1 })).not.toContain("전투 리플레이"));
```

- [ ] **Step 2: `vitest.config.ts`에 `esbuild: { jsx: "automatic" }`를 추가하고 실패 확인**

Run: `npx vitest run tests/unit/battle-replay-view.test.ts`
Expected: "전투 리플레이"가 없어 FAIL

- [ ] **Step 3: `BattleReplay` 구현.** 배치는 설계 2장을 따르고, 정할 값은 다음과 같다.

| 항목 | 값 |
|---|---|
| 상태 | `t = 0`, `speed = 4`, `playing = false`, `selected = null` |
| 타이머 | `requestAnimationFrame` + `advance()`. 현재 시각은 ref에 두고 100ms마다 화면 갱신. 끝나면 정지, 언마운트 때 취소 |
| 버튼 | `재생`/`멈춤`, `1x`·`4x`·`10x`(`aria-pressed`), `이전 킬`, `다음 킬`, `최대 격전`. 이전/다음 킬은 멈춘 뒤 이동하고, 없으면 그대로 둔다 |
| 이동 막대 | `<input type="range">`, `aria-label="재생 위치"`, `aria-valuetext`는 `분:초`, 100ms 단위 |
| 사람 칸 | `<button>`, 16px 이상. 이름은 `{이름}, {역할}, 기록상 사망` 또는 `{이름}, {역할}`. 역할 순서는 탱커, 힐러, 지원, 원딜, 근딜, 변신·기타 |
| 칸 이동 | A, B, C마다 Tab 한 번(`tabIndex` 0은 한 칸만). 좌우 방향키로 이전/다음 칸, Home/End로 처음/끝 |
| 강조 | 가장 최근 처치가 `highlightMs(speed)` 이내일 때만 |
| 처치 기록 | 최근 7건, 모바일 3건. 무기 · `기록된 어시스트 N` · 명성 |
| 선택 정보 | `aria-live="polite"`로 이름, 길드, 무기만 선택할 때 읽고, 시점별 킬/데스는 그 영역 밖에 둔다 |
| 부족한 기록 | `coverageText(analytics.totalEventsParsed, totalKills)`가 있으면 제목 옆에 항상 표시 |
| 숨김 | `analytics.replay.length < 2`이면 `null` |

- [ ] **Step 4: 연결**

`BattleAnalyticsBoard`는 `single`이 있으면 `<BattleReplay key={single.battleId} … />`를, 없으면 기존 `KillTimelineChart`를 그린다. `key`는 다른 전투로 옮겼을 때 재생 위치가 남지 않게 한다.

`page.tsx`는 `mergedSummary.ids.length === 1`일 때 `single`을 넘긴다. 합산이면 `single={null}`과 `analytics={{ ...analytics, replay: [] }}`를 넘겨 쓰지 않는 기록을 전송하지 않는다. 안내 문구의 "분 단위 킬 타임라인"은 "전투 리플레이"로 바꾼다.

- [ ] **Step 5: 통과 확인**

Run: `npx vitest run tests/unit/battle-replay-view.test.ts tests/unit/battle-replay.test.ts && npm run typecheck && npm run lint`
Expected: 13개 PASS, 타입과 lint 오류 없음

- [ ] **Step 6: Commit**

```bash
git add src/components/battle-replay.tsx src/components/battle-analytics-board.tsx src/app/battles/page.tsx vitest.config.ts tests/unit/battle-replay-view.test.ts
git commit -m "feat(battles): replay a battle from its kill record"
```

### Task 4: 전체 확인

**Files:** 문제가 나온 파일만 수정

- [ ] **Step 1: 전체 검사**

Run: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, 그다음 `npm run test:e2e`
Expected: 모두 통과. `build-sheet-service` 테스트와 e2e에는 로컬 PostgreSQL이 필요하다. 이 테스트는 DB에 기록을 쓰므로 **연결 대상이 로컬 개발 DB인지 먼저 확인**한다. DB가 없으면 통과했다고 하지 않고 실행하지 못했다고 보고한다.

- [ ] **Step 2: 로컬에서 실제 전투 확인** (`/battles?region=asia&id=539720033`)

데스크톱과 390px 너비에서 확인한다.
- 재생, 배속, 이동 막대, 이전/다음 킬, 최대 격전이 맞게 동작한다.
- 마지막 점수의 합이 화면에 적힌 기록 건수와 같다.
- Tab과 방향키만으로 모든 기능을 쓸 수 있고, 가로 스크롤과 콘솔 오류가 없다.

- [ ] **Step 3: 다른 상황 확인**

`/battles?region=asia&ids=539720033,541012013`에서 기존 그래프가 나오는지, 다른 전투를 열면 0초부터 시작하는지, 기록이 부족한 전투에 안내가 나오는지 확인한다.

- [ ] **Step 4: 수정한 것이 있으면 해당 테스트를 다시 실행하고 커밋**
