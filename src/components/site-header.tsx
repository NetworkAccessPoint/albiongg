import Link from "next/link";
import { Shield, Compass } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-30 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="brand-emblem transition group-hover:brightness-125">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <span className="brand-mark text-lg">
              AlbionGG
            </span>
            <span className="ml-2 hidden rounded bg-obsidian-800 px-1.5 py-0.5 text-[11px] font-medium text-slate-400 sm:inline-block">
              캐릭터 인텔리전스 · AI 빌드 코치
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-3 text-sm">
          <Link
            href="/"
            className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-obsidian-800 hover:text-white"
          >
            캐릭터 검색
          </Link>
          <Link
            href="/characters/asia/KaelenVane"
            className="inline-flex items-center gap-1.5 rounded-lg border border-obsidian-700 bg-obsidian-900 px-3 py-1.5 text-slate-200 transition hover:border-amberforge-500/50 hover:text-amberforge-400"
          >
            <Compass className="h-4 w-4" />
            <span>픽스처 프로필</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
