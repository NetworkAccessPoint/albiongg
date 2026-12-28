"use client";

import { useId, useState, type ReactNode } from "react";

export function CharacterRecords({
  panels,
}: {
  panels: { label: string; content: ReactNode }[];
}) {
  const id = useId();
  const [active, setActive] = useState(0);
  return (
    <div>
      <div
        role="tablist"
        aria-label="캐릭터 기록"
        className="flex rounded-lg border border-obsidian-700 bg-obsidian-950 p-1"
      >
        {panels.map(({ label }, i) => (
          <button
            key={label}
            id={id + "-tab-" + i}
            role="tab"
            aria-selected={active === i}
            aria-controls={id + "-panel-" + i}
            tabIndex={active === i ? 0 : -1}
            className="min-h-11 flex-1 rounded-md text-sm font-bold text-slate-300 hover:text-amberforge-300 aria-selected:bg-amberforge-400/15 aria-selected:text-amberforge-300"
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              const count = panels.length;
              const next = new Map([
                ["ArrowRight", (i + 1) % count],
                ["ArrowLeft", (i + count - 1) % count],
                ["Home", 0],
                ["End", count - 1],
              ]).get(e.key);
              if (next === undefined) return;
              e.preventDefault();
              setActive(next);
              document.getElementById(id + "-tab-" + next)?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {panels.map(({ label, content }, i) => (
        <div
          key={label}
          role="tabpanel"
          id={id + "-panel-" + i}
          aria-labelledby={id + "-tab-" + i}
          hidden={active !== i}
          tabIndex={0}
          className="mt-4 space-y-4"
        >
          {content}
        </div>
      ))}
    </div>
  );
}
