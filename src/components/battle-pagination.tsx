import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

export function BattlePagination({
  page, pages, query,
}: {
  page: number;
  pages: number;
  query: Record<string, string>;
}) {
  const first = Math.max(1, Math.min(page - 1, pages - 2));
  const numbers = Array.from({ length: Math.min(3, pages) }, (_, i) => first + i);
  const button = "inline-flex h-10 min-w-9 items-center justify-center rounded-lg px-1 text-sm font-semibold tabular-nums sm:h-11 sm:min-w-11";
  const link = (target: number, label: string, content: React.ReactNode) => {
    if (target < 1 || target > pages || target === page) {
      return <span aria-disabled="true" aria-label={label} className={button + " text-slate-600"}>{content}</span>;
    }
    const params = new URLSearchParams({ ...query, page: String(target) });
    return (
      <Link href={`/battles?${params}#battle-results`} prefetch={false}
        aria-label={label} title={label}
        className={button + " text-slate-200 hover:bg-obsidian-800 hover:text-amberforge-300"}>
        {content}
      </Link>
    );
  };

  return (
    <nav aria-label="전투 목록 페이지" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 py-2">
      <div className="flex items-center gap-0.5">
        {link(1, "첫 페이지", <ChevronsLeft size={17} />)}
        {link(page - 1, "이전 페이지", <ChevronLeft size={17} />)}
        {numbers.map(n => n === page ? (
          <span key={n} aria-current="page" className={button + " bg-amberforge-500 text-obsidian-950"}>{n}</span>
        ) : <span key={n}>{link(n, `${n}페이지`, n)}</span>)}
        {link(page + 1, "다음 페이지", <ChevronRight size={17} />)}
        {link(pages, "마지막 페이지", <ChevronsRight size={17} />)}
      </div>
      <form action="/battles#battle-results" className="flex items-center gap-2 text-sm text-slate-300">
        {Object.entries(query).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <input key={page} aria-label="이동할 페이지" name="page" type="number" inputMode="numeric"
          required min={1} max={pages} defaultValue={page}
          className="h-10 w-20 rounded-lg border border-obsidian-700 bg-obsidian-950 px-2 text-center tabular-nums" />
        <span>/ {pages}페이지</span>
        <button className="h-10 rounded-lg bg-obsidian-800 px-3 font-semibold text-amberforge-300 hover:bg-obsidian-700">이동</button>
      </form>
    </nav>
  );
}
