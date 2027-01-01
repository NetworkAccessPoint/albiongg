"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Calendar,
  Coins,
  Compass,
  Globe2,
  Menu,
  Search,
  Skull,
  Swords,
  Star,
  Wrench,
  X,
} from "lucide-react";
import { useRef } from "react";
import { VisitorCounter } from "./visitor-counter";
import { Bookmarks } from "./bookmarks";

const sections = [
  {
    title: "전적",
    links: [
      ["/", "캐릭터 검색", Search],
      ["/rankings", "랭킹", Star],
      ["/battles", "길드 전투", Swords],
    ],
  },
  {
    title: "장비와 경제",
    links: [
      ["/items", "아이템 도감", BookOpen],
      ["/builds", "빌드 추천", BookOpen],
      ["/builder", "빌드 빌더", Wrench],
      ["/market", "경제·계산기", Coins],
    ],
  },
  {
    title: "탐험",
    links: [
      ["/world", "월드맵", Globe2],
      ["/avalon", "아발론 지도", Compass],
      ["/updates", "패치·공략", BookOpen],
      ["/events", "이벤트", Calendar],
      ["/mobs", "몹 도감", Skull],
    ],
  },
] as const;
const links = sections.flatMap((section) => [...section.links]);
const primary = links.filter(([href]) =>
  ["/", "/battles", "/builds", "/market"].includes(href),
);

export function SiteHeader() {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const active =
    path.startsWith("/live") || path.startsWith("/characters") ? "/" : path;
  const current = links.find(([href]) => href === active);
  const saved = useRef<HTMLDialogElement>(null);
  return (
    <header className="site-header sticky top-0 z-30">
      <div className="mx-auto flex max-w-6xl min-h-14 items-center gap-5 px-4 sm:px-6 lg:min-h-[70px] xl:gap-10">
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
        <nav
          aria-label="주요 메뉴"
          className="hidden gap-5 whitespace-nowrap lg:flex xl:gap-8"
        >
          {primary.map(([href, label, Icon]) => (
            <Link
              key={href}
              prefetch={false} href={href}
              aria-current={active === href ? "page" : undefined}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden xl:block">
            <VisitorCounter />
          </div>
          <button
            type="button"
            className="flex min-h-11 items-center gap-2 whitespace-nowrap px-2 text-sm font-semibold text-amberforge-300"
            aria-label="전체 메뉴"
            aria-haspopup="dialog"
            onClick={() => menu.current?.showModal()}
          >
            <Menu size={19} />
            <span className="lg:hidden">
              {current && active !== "/" ? current[1] : "전체 메뉴"}
            </span>
            <span className="hidden lg:inline">
              {current && !primary.includes(current) ? current[1] : "전체 메뉴"}
            </span>
          </button>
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
          ref={menu}
          aria-label="전체 메뉴"
          className="panel-surface mx-auto my-auto max-h-[85dvh] w-[min(92%,34rem)] overflow-y-auto text-slate-100 backdrop:bg-black/75"
          onClick={(e) => {
            if (e.target === menu.current || (e.target as Element).closest("a"))
              menu.current?.close();
          }}
        >
          <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">전체 메뉴</h2>
              <button
                aria-label="닫기"
                className="grid size-11 place-items-center"
                onClick={() => menu.current?.close()}
              >
                <X size={20} />
              </button>
            </div>
            {sections.map(({ title, links }) => (
              <section
                key={title}
                className="mt-3 border-t border-amberforge-400/20 pt-3"
              >
                <h3 className="mb-2 text-xs font-semibold text-amberforge-400">
                  {title}
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {links.map(([href, label, Icon]) => (
                    <Link
                      key={href}
                      prefetch={false} href={href}
                      aria-current={active === href ? "page" : undefined}
                      className="flex min-h-12 items-center gap-2 rounded-md bg-white/5 px-2 text-sm hover:bg-white/10 aria-[current=page]:bg-amberforge-400/15 aria-[current=page]:text-amberforge-300 sm:px-4"
                    >
                      <Icon size={17} className="text-amberforge-400" />
                      {label}
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </dialog>
        <dialog
          aria-label="저장한 기록"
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
