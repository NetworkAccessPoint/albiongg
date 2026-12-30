import {servers,type ServerKey} from "@/lib/albion/bonus-servers";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Coins,
  Swords,
  Users,
  Wrench,
} from "lucide-react";
import type { LiveBattleItem } from "@/lib/albion/live-battles";
import type { MetaBuildStat } from "@/lib/albion/meta-builds";

function formatFame(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function elapsed(ms: number) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "방금 전";
  if (minutes < 60) return `${minutes}분 전`;
  return `${Math.floor(minutes / 60)}시간 전`;
}

export function HomeLiveDashboard({
  region, battles,
  topMeta,
}: {
  region: ServerKey;
  battles: LiveBattleItem[] | null;
  topMeta: MetaBuildStat[];
}) {
  const now = Date.now();
  return (
    <div className="mt-10 space-y-8">
      {/* Today's Live Meta Top 3 + Quick Tool Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-50">
            <BarChart3 className="text-amberforge-400" size={21} />
            {servers[region].label} 서버 실시간 메타 TOP 3
          </h2>
          <Link
            href={"/builds?region="+region}
            className="inline-flex items-center gap-1 text-xs font-semibold text-amberforge-400 hover:underline"
          >
            전체 메타 통계 · 상성표 보기 <ArrowRight size={14} />
          </Link>
        </div>

        {topMeta.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {topMeta.slice(0, 3).map((item, idx) => (
              <Link
                key={item.id}
                href={"/builds?region="+region}
                className="panel-surface flex items-center gap-3.5 p-4 transition hover:border-amberforge-400/60"
              >
                <div className="relative shrink-0">
                  <Image
                    unoptimized
                    src={`https://render.albiononline.com/v1/item/${item.equipment.mainHand.iconCode}.png?size=96`}
                    alt={item.weaponName}
                    width={52}
                    height={52}
                    className="rounded-xl border border-obsidian-700 bg-obsidian-950"
                  />
                  <span className="absolute -left-1.5 -top-1.5 inline-flex size-5 items-center justify-center rounded-md bg-amberforge-500 text-[11px] font-extrabold text-obsidian-950">
                    {idx + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-50">
                    {item.weaponName}
                  </p>
                  <p className="text-xs text-slate-400">
                    {item.weaponLine} · 표본 {item.matches}건{item.matches < 10 && " · 표본 부족"}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs tabular-nums">
                    <span className="font-extrabold text-jade-400">
                      킬 비율 {item.winRate.toFixed(1)}%
                    </span>
                    {item.avgIp && (
                      <span className="text-slate-400">
                        평균 {item.avgIp} IP
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : null}

        {/* Quick Tools Strip */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/market"
            className="panel-surface flex items-center justify-between gap-3 p-4 transition hover:border-amberforge-400/60"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-amberforge-500/15 text-amberforge-400">
                <Coins size={20} />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-100">
                  경제 · 제작 · 인챈트 · 섬 계산기
                </p>
                <p className="text-xs text-slate-400">
                  제련·제련 체인·제작·인챈트 손익 · 섬 플래너 · 은신처 자원 반환율 · 골드 포트폴리오
                </p>
              </div>
            </div>
            <ArrowRight size={16} className="shrink-0 text-amberforge-400" />
          </Link>

          <Link
            href="/builder"
            className="panel-surface flex items-center justify-between gap-3 p-4 transition hover:border-amberforge-400/60"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-amberforge-500/15 text-amberforge-400">
                <Wrench size={20} />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-100">
                  빌드 빌더 · 세팅 공유
                </p>
                <p className="text-xs text-slate-400">
                  아이콘 드래그·드롭 세팅 · 부위별 티어/인챈트 믹스 · 링크 공유
                </p>
              </div>
            </div>
            <ArrowRight size={16} className="shrink-0 text-amberforge-400" />
          </Link>
        </div>
      </section>

      {/* Live Large-Scale Battles Feed */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-50">
              <Swords className="text-amberforge-400" size={21} />
              {servers[region].label} 서버 최근 24시간 대형 전투
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              공식 킬보드 기준 50명 이상 · 시작 시각 최신순 · 클릭하면 길드 조합과
              교전 로그를 바로 분석합니다.
            </p>
          </div>
          <Link
            href={"/battles?region="+region+"&range=day&sort=recent&minPlayers=50"}
            className="inline-flex items-center gap-1 text-xs font-semibold text-amberforge-400 hover:underline"
          >
            길드명·전투 ID로 조회 <ArrowRight size={14} />
          </Link>
        </div>

        {!battles?.length ? (
          <div className="panel-surface p-6 text-sm text-slate-400">
            {battles
              ? "조회한 최근 24시간 전투 중 50명 이상인 전투가 없습니다."
              : "실시간 대형 전투 정보를 불러오지 못했습니다."}{" "}
            <Link href={"/battles?region="+region+"&range=day&sort=recent&minPlayers=50"} className="text-amberforge-400 underline">
              길드 전투 분석 페이지
            </Link>
            에서 직접 조회해 보세요.
          </div>
        ) : (
          <div className="panel-surface divide-y divide-obsidian-800 overflow-hidden">
            {battles.slice(0, 8).map((b) => (
              <Link
                key={b.id}
                prefetch={false}
                href={`/battles?region=${b.region}&id=${b.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-obsidian-900/60 sm:px-5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-amberforge-400">
                      #{b.id}
                    </span>
                    <span className="truncate text-sm font-bold text-slate-100">
                      {b.topGuilds
                        .slice(0, 3)
                        .map((g) => (g.alliance ? `[${g.alliance}] ${g.name}` : g.name))
                        .join(" vs ") || "대규모 교전"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {new Date(b.startTime).toLocaleString("ko-KR", {
                      timeZone: "Asia/Seoul",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}{" "}
                    KST · {elapsed(now - Date.parse(b.startTime))}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <Users size={13} className="text-slate-400" />
                    {b.playerCount}명
                  </span>
                  <span className="font-bold text-jade-400">
                    {b.totalKills}킬
                  </span>
                  <span className="font-semibold text-amberforge-300">
                    명성 {formatFame(b.totalFame)}
                  </span>
                  <ArrowRight size={15} className="text-slate-500" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
