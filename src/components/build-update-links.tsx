import Link from "next/link";
import { balanceUpdates } from "@/lib/albion/updates";

export function BuildUpdateLinks({ line }: { line: string }) {
  const notes = balanceUpdates(line);
  if (!notes.length) return null;
  return <div className="space-y-1 text-xs">
    <p className="text-slate-400">{line} 계열 변경 이력 · 선택한 스킬에 따라 적용 여부가 다릅니다.</p>
    {notes.map(note => <Link key={note.source} prefetch={false} className="block py-1 text-amberforge-300 hover:underline"
      href={"/updates?" + new URLSearchParams({kind:"밸런스",q:note.date})}>
      {note.date} · {note.title} ↗
    </Link>)}
  </div>;
}
