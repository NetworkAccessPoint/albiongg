import { setTimeout as wait } from "node:timers/promises";
import { prisma } from "@/lib/db";
import { backfillRegion, cooldown, pruneBattles, refreshPage, Throttled } from "./battle-collector";
import type { AlbionRegion } from "./types";

const pauseKey = "battle-history-pause";
const regions: AlbionRegion[] = ["asia", "europe", "americas"];
class BudgetReached extends Error {}

export async function runCycle(sleep: (ms:number) => Promise<void> = wait) {
  const start = Date.now();
  // Leave time for the last fetch, cleanup and the health check before systemd's 4m timeout.
  const deadline = start + 190000;
  const turn = Math.floor(start / 300000) % regions.length;
  const order = [...regions.slice(turn), ...regions.slice(0,turn)];
  const pause = await prisma.apiCache.findUnique({where:{key:pauseKey}});
  const state = pause?.payload as {until?:number; failures?:number} | undefined;
  let failures = pause && +pause.expiresAt > start ? state?.failures ?? 0 : 0;
  let nextRequest = state?.until ?? 0;
  let historyPaused = !!pause && +pause.expiresAt > start;
  const pending: AlbionRegion[] = [];
  for (const region of order) await pruneBattles(region);

  async function pace() {
    if (Math.max(nextRequest, Date.now()) >= deadline) throw new BudgetReached();
    if (nextRequest > Date.now()) await sleep(nextRequest - Date.now());
    if (Date.now() >= deadline) throw new BudgetReached();
    nextRequest = Date.now() + (historyPaused ? 40000 : 20000);
  }

  async function throttle(error: Throttled) {
    const now = Date.now();
    nextRequest = now + Math.max(error.retryMs, cooldown(null, failures));
    historyPaused = true;
    const payload = { until: nextRequest, failures: Math.min(4, failures + 1) };
    failures = payload.failures;
    const expiresAt = new Date(Math.max(now + 3600000, nextRequest));
    await prisma.apiCache.upsert({where:{key:pauseKey},update:{payload,expiresAt},
      create:{key:pauseKey,category:"history-pause",payload,expiresAt}});
    console.warn(error.message, "next request after", new Date(nextRequest).toISOString());
  }

  const errors: unknown[] = [];
  const work = order.map(region => ({region,resume:false}));
  try {
    // One page per turn. Failed or unfinished regions never block a peer's first page.
    while (work.length) {
      const {region,resume} = work.shift()!;
      await pace();
      try {
        const page = await refreshPage(region,resume);
        if (failures) {
          // Reset only the consecutive failure streak. Keep optional scans paused.
          await prisma.apiCache.updateMany({
            where: { key: pauseKey, payload: { path: ["until"], lte: Date.now() } },
            data: { payload: { until: 0, failures: 0 } },
          });
          failures = 0;
        }
        console.log(region, resume ? "recovery" : "recent", page);
        if (page.pending) work.push({region,resume:true});
        else pending.push(region);
      } catch (error) {
        if (error instanceof Throttled) {
          console.warn(region, resume ? "recovery" : "recent");
          await throttle(error);
          work.push({region,resume});
        } else {
          console.error(region, "battle page failed", error instanceof Error ? error.message : "unknown");
          errors.push(error);
        }
      }
    }
    if (!historyPaused) {
      for (const region of pending) {
        try {
          console.log(region, "history", await backfillRegion(region, 0, pace));
        } catch (error) {
          if (!(error instanceof Throttled)) throw error;
          await throttle(error);
          break;
        }
      }
    }
  } catch (error) {
    if (!(error instanceof BudgetReached)) throw error;
    console.log("battle work deferred to next tick", work.length + 1);
  }
  if (errors.length) throw new Error("Battle requests failed: " + errors.length);
}
