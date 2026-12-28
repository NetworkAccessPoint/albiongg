"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Calendar,
  Coins,
  Compass,
  Globe2,
  Search,
  Skull,
  Swords,
  Star,
  Wrench,
  X,
} from "lucide-react";
import { useRef } from "react";
import { Bookmarks } from "./bookmarks";
import { VisitorCounter } from "./visitor-counter";

export function SiteHeader() {
  const path = usePathname();
  const saved = useRef<HTMLDialogElement>(null);
  return (
    <header className="site-header sticky top-0 z-30">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 sm:gap-12 sm:px-6">
        <Link
          href="/"
          aria-label="AlbionGG 홈"
          className="flex items-center gap-2"
        >
          <span className="standard">
            <Swords size={26} />
          </span>
          <span className="brand-mark">
            Albion<span>GG</span>
          </span>
        </Link>
        <nav className="flex items-stretch gap-3 overflow-x-auto sm:gap-5">
          <Link
            href="/"
            aria-current={
              path === "/" ||
              path.startsWith("/live") ||
              path.startsWith("/characters")
                ? "page"
                : undefined
            }
          >
            <Search size={16} />
            캐릭터 검색
          </Link>
          <Link
            href="/builds"
            aria-current={path.startsWith("/builds") ? "page" : undefined}
          >
            <BookOpen size={16} />
            빌드 추천
          </Link>
          <Link
            href="/market"
            aria-current={path.startsWith("/market") ? "page" : undefined}
          >
            <Coins size={16} />
            경제·계산기
          </Link>
          <Link
            href="/battles"
            aria-current={path.startsWith("/battles") ? "page" : undefined}
          >
            <Swords size={17} />
            길드 전투
          </Link>
          <Link
            href="/avalon"
            aria-current={path.startsWith("/avalon") ? "page" : undefined}
          >
            <Compass size={16} />
            아발론 지도
          </Link>
          <Link
            href="/world"
            aria-current={path.startsWith("/world") ? "page" : undefined}
          >
            <Globe2 size={16} />
            월드맵
          </Link>
          <Link
            href="/events"
            aria-current={path.startsWith("/events") ? "page" : undefined}
          >
            <Calendar size={16} />
            이벤트
          </Link>
          <Link
            href="/mobs"
            aria-current={path.startsWith("/mobs") ? "page" : undefined}
          >
            <Skull size={16} />
            몹 도감
          </Link>
          <Link
            href="/builder"
            aria-current={path.startsWith("/builder") ? "page" : undefined}
          >
            <Wrench size={16} />
            빌드 빌더
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2.5">
          <VisitorCounter className="hidden lg:inline-flex" />
          <button
            className="saved-button"
            aria-label="저장한 기록"
            onClick={() => saved.current?.showModal()}
          >
            <Star size={16} />
            <span className="hidden sm:inline">저장한 기록</span>
          </button>
        </div>
        <dialog
          ref={saved}
          className="panel-surface mx-auto my-auto w-[min(92%,56rem)] p-6 text-slate-100 backdrop:bg-black/75"
          onClick={(e) => {
            if (
              e.target === saved.current ||
              (e.target as Element).closest("a")
            )
              saved.current?.close();
          }}
        >
          <button
            aria-label="닫기"
            className="absolute right-4 top-4 p-1"
            onClick={() => saved.current?.close()}
          >
            <X size={18} />
          </button>
          <Bookmarks showEmpty />
        </dialog>
      </div>
    </header>
  );
}
