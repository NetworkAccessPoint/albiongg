import type { KillEvent, observedTeams } from "./gameinfo";

export type Team = ReturnType<typeof observedTeams>[number];

// Join by participant ID, since the player's current guild can differ from the battle roster.
export function battleFeed(teams: Team[], events: KillEvent[]) {
  const membership = new Map(
    teams.flatMap((t) => t.members.map((m) => [m.id, t.key] as const)),
  );
  return events.map((e) => ({
    id: e.EventId,
    timestamp: Date.parse(e.TimeStamp),
    time: new Date(e.TimeStamp).toLocaleTimeString("ko-KR", {
      timeZone: "Asia/Seoul",
      hour12: false,
    }),
    killer: e.Killer.Name,
    victim: e.Victim.Name,
    from: membership.get(e.Killer.Id),
    to: membership.get(e.Victim.Id),
    fame: e.TotalVictimKillFame,
  }));
}
export type Feed = ReturnType<typeof battleFeed>;
export function directKills(feed: Feed, left: string, right: string) {
  return feed.filter(
    (e) =>
      (e.from === left && e.to === right) ||
      (e.from === right && e.to === left),
  );
}
export function mostEngaged(teams: Team[], feed: Feed, left: string) {
  const counts = new Map<string, number>();
  for (const e of feed) {
    const other = e.from === left ? e.to : e.to === left ? e.from : null;
    if (other && other !== left)
      counts.set(other, (counts.get(other) ?? 0) + 1);
  }
  return teams
    .filter((t) => t.key !== left)
    .sort((a, b) => (counts.get(b.key) ?? 0) - (counts.get(a.key) ?? 0))[0];
}

export function timeBuckets(feed: Feed, guild: string) {
  const valid = feed.filter((e) => Number.isFinite(e.timestamp));
  if (!valid.length) return [];
  const minute = 60000;
  const times = valid.map((e) => Math.floor(e.timestamp / minute));
  const start = Math.min(...times);
  const duration = Math.max(...times) - start + 1;
  const step = Math.ceil(duration / 24);
  const bins = Array.from({ length: Math.ceil(duration / step) }, (_, i) => ({
    start: (start + i * step) * minute,
    end: (start + (i + 1) * step) * minute,
    kills: 0,
    deaths: 0,
    events: [] as Feed,
  }));
  valid.forEach((e, i) => {
    if (e.from !== guild && e.to !== guild) return;
    const bin = bins[Math.floor((times[i] - start) / step)];
    if (!bin) return;
    if (e.from === guild) bin.kills++;
    if (e.to === guild) bin.deaths++;
    bin.events.push(e);
  });
  return bins;
}
