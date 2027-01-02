import { ArrowUp, ChevronDown } from "lucide-react";

export function CalculationSummary({
  label,
  value,
  target,
}: {
  label: string;
  value: number | string;
  target: string;
}) {
  return (
    <div className="market-summary sticky z-20 flex items-center gap-2 rounded-lg border border-amberforge-500/40 bg-obsidian-950 px-3 shadow-lg">
      <a
        href={"#" + target}
        className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 py-1.5"
      >
        <span className="text-xs font-semibold text-slate-300">{label}</span>
        <span className="flex min-w-0 items-center gap-1 font-bold tabular-nums">
          <output
            className={
              typeof value === "string"
                ? "text-amberforge-300"
                : value < 0
                  ? "text-crimson-400"
                  : "text-jade-400"
            }
          >
            {typeof value === "string"
              ? value
              : (value > 0 ? "+" : "") +
                Math.round(value).toLocaleString("ko-KR") +
                " 실버"}
          </output>
          <ChevronDown size={16} className="text-amberforge-300" />
        </span>
      </a>
      <a
        href="#market-tools"
        aria-label="경제 도구로 이동"
        className="grid size-11 shrink-0 place-items-center border-l border-obsidian-700 text-amberforge-300"
      >
        <ArrowUp size={17} />
      </a>
    </div>
  );
}
