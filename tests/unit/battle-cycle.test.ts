import { afterEach, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { Throttled, refreshPage, backfillRegion } from "@/lib/albion/battle-collector";
import { runCycle } from "@/lib/albion/battle-cycle";

vi.mock("@/lib/db", () => ({prisma:{apiCache:{findUnique:vi.fn(),upsert:vi.fn(),updateMany:vi.fn()}}}));
vi.mock("@/lib/albion/battle-collector",async original=>({
  ...await original<typeof import("@/lib/albion/battle-collector")>(),
  refreshPage:vi.fn(), backfillRegion:vi.fn(), pruneBattles:vi.fn(),
}));
afterEach(()=>{vi.useRealTimers();vi.resetAllMocks()});

it("gives each server a turn before repairing an interrupted scan and spaces all requests", async()=>{
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const calls:string[]=[];
  vi.mocked(refreshPage).mockImplementation(async(region,resume)=>{
    calls.push(region+":"+Date.now());
    return {pending:region==="asia"&&!resume,inserted:1};
  });
  await runCycle(async ms=>{vi.setSystemTime(Date.now()+ms)});
  expect(calls).toEqual(["asia:0","europe:20000","americas:40000","asia:60000"]);
});

it("persists a long Retry-After and avoids requests during subsequent ticks",async()=>{
  vi.useFakeTimers();
  vi.setSystemTime(300000);
  vi.mocked(refreshPage).mockRejectedValue(new Throttled(900000,0));
  await runCycle();
  expect(refreshPage).toHaveBeenCalledTimes(1);
  expect(refreshPage).toHaveBeenCalledWith("europe",false);
  const state=vi.mocked(prisma.apiCache.upsert).mock.calls[0][0].create;
  expect(state.payload).toMatchObject({until:1200000});
  vi.mocked(prisma.apiCache.findUnique).mockResolvedValue({...state,createdAt:new Date(),updatedAt:new Date()} as Awaited<ReturnType<typeof prisma.apiCache.findUnique>>);
  vi.setSystemTime(600000);
  await runCycle();
  expect(refreshPage).toHaveBeenCalledTimes(1);
  expect(backfillRegion).not.toHaveBeenCalled();
});

it("does not burst background meta requests during battle throttling",async()=>{
  const {collectKillboardEvents} = await import("@/lib/albion/killboard-collector");
  vi.useFakeTimers();
  vi.setSystemTime(3000000);
  const pause={key:"battle-history-pause",category:"history-pause",payload:{until:3060000},expiresAt:new Date(6600000),createdAt:new Date(),updatedAt:new Date()};
  vi.mocked(prisma.apiCache.findUnique).mockResolvedValue(pause);
  const request=vi.fn(async()=>Response.json([]));
  vi.stubGlobal("fetch",request);
  try {
    await collectKillboardEvents("asia",true);
    expect(request).not.toHaveBeenCalled();
    vi.setSystemTime(3100000);
    await collectKillboardEvents("asia",true);
    expect(request).toHaveBeenCalledTimes(1);
  } finally {vi.unstubAllGlobals()}
});

it("delays the next region after a 429 and keeps the failed region in the queue",async()=>{
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const calls:string[]=[];
  vi.mocked(refreshPage).mockImplementation(async region=>{
    calls.push(region+":"+Date.now());
    if(calls.length===1)throw new Throttled(60000,0);
    return {pending:false,inserted:3};
  });
  await runCycle(async ms=>{vi.setSystemTime(Date.now()+ms)});
  expect(calls).toEqual(["asia:0","europe:60000","americas:100000","asia:140000"]);
  expect(backfillRegion).not.toHaveBeenCalled();
});

it("slows the entire queue and resets the failure streak after a successful page", async()=>{
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.mocked(prisma.apiCache.findUnique).mockResolvedValue({
    key:"battle-history-pause",category:"history-pause",payload:{until:0,failures:3},
    createdAt:new Date(),updatedAt:new Date(),expiresAt:new Date(3600000),
  });
  const calls:number[]=[];
  vi.mocked(refreshPage).mockImplementation(async()=>{
    calls.push(Date.now());
    if(calls.length===4) throw new Throttled(60000,45);
    return {pending:true,inserted:1};
  });
  await runCycle(async ms=>{vi.setSystemTime(Date.now()+ms)});
  expect(calls).toEqual([0,40000,80000,120000,180000]);
  expect(vi.mocked(prisma.apiCache.upsert).mock.calls.some(([arg])=>
    (arg.create.payload as {until:number}).until===180000)).toBe(true);
});
