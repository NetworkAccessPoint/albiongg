import { Activity, BookCheck, FileSpreadsheet, Sparkles } from "lucide-react";
import { CharacterSearchPanel } from "@/components/character-search-panel";
import { searchCharacters } from "@/lib/albion/character-service";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const initialFixtures = await searchCharacters("");

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-obsidian-700/80 bg-gradient-to-br from-obsidian-900 via-obsidian-900 to-obsidian-950 p-6 sm:p-10">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-amberforge-500/40 bg-amberforge-500/10 px-3 py-1 text-xs font-medium text-amberforge-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>알비온 온라인 캐릭터 인텔리전스 · AI 빌드 코칭</span>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-50 sm:text-4xl">
            전투 기록을 해석하고,
            <span className="text-amberforge-400"> 근거 있는 빌드 시트</span>로
            완성하세요.
          </h1>

          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
            AlbionGG는 공개 캐릭터 스냅샷과 결정론적 플레이스타일 분석, 게임 지식
            레코드를 결합해 맞춤형 빌드를 설계하는 캐릭터 인텔리전스 및 AI 빌드
            코칭 서비스입니다. 모든 추천은 근거·신뢰도·누락 데이터와 함께 버전형
            빌드 시트로 저장됩니다.
          </p>
        </div>

        <div className="mt-8">
          <CharacterSearchPanel initialFixtures={initialFixtures} />
        </div>
      </section>

      {/* Architecture / Product Pillars */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="panel-surface p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amberforge-500/10 text-amberforge-400">
            <Activity className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-100">
            규칙 기반 플레이스타일 분석
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            AI 호출 전에 결정론적 규칙 엔진으로 솔로·소규모·ZvZ 비중, 무기 선호,
            장비 패턴, 데이터 누락 경고를 투명하게 계산합니다.
          </p>
        </div>

        <div className="panel-surface p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amberforge-500/10 text-amberforge-400">
            <BookCheck className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-100">
            근거와 불확실성을 함께 제시
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            모든 AI 빌드 추천은 스키마 검증을 거치며 캐릭터 분석 신호, 게임 지식
            레코드 ID, 확인된 사용자 선호 근거 없이 출력되지 않습니다.
          </p>
        </div>

        <div className="panel-surface p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amberforge-500/10 text-amberforge-400">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-100">
            버전 관리되는 빌드 시트
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            대화 결과를 단순 채팅으로 끝내지 않고 장비·스킬·운영 메모·대체 옵션과
            피드백이 기록되는 버전형 빌드 시트로 보관합니다.
          </p>
        </div>
      </section>
    </div>
  );
}
