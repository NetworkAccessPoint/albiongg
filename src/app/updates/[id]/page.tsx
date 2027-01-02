import { cache } from "react";
import Link from "next/link";
import {notFound} from "next/navigation";
import {prisma} from "@/lib/db";
import {original} from "@/lib/albion/official-news";

type Props = { params: Promise<{ id: string }> };

const getArticle = cache(async (id: string) => {
  if (!/^\d{1,22}$/.test(id)) notFound();
  const post = await prisma.officialPost.findUnique({ where: { id } });
  if (!post) notFound();
  return post;
});

export async function generateMetadata({ params }: Props) {
  const post = await getArticle((await params).id);
  const title = post.title + " · AlbionGG";
  const description = post.summary.slice(0, 155);
  const url = "/updates/" + post.id;
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: "article", url, title, description, publishedTime: post.publishedAt.toISOString() },
  };
}

export default async function Article({ params }: Props) {
  const { id } = await params;
  const post = await getArticle(id);
  return <article className="mx-auto max-w-3xl space-y-5 break-words">
    <Link href="/updates" className="text-sm text-amberforge-300">← 패치·공략 센터</Link>
    <header className="space-y-3">
      <p className="text-xs text-slate-400">{post.kind} · {post.publishedAt.toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})} KST · 공식 Steam 공지</p>
      <h1 className="text-2xl font-bold sm:text-3xl">{post.title}</h1>
    </header>
    <section className="panel-surface space-y-3 p-5">
      <h2 className="font-bold text-amberforge-300">핵심 요약</h2>
      <p className="whitespace-pre-line text-sm leading-7">{post.summary}</p>
    </section>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold">한국어 번역 전문</h2>
      <a className="text-sm text-amberforge-300 underline" href={original(id)} target="_blank" rel="noreferrer">공식 원문 ↗</a>
    </div>
    <p className="text-xs text-slate-400">AI가 번역·요약한 글입니다. 수치와 일정은 공식 원문을 확인하세요. 이미지와 영상은 원문에서 볼 수 있습니다.</p>
    <div className="whitespace-pre-wrap leading-8 text-slate-200">{post.body}</div>
    <Link href="/updates" className="block py-3 text-amberforge-300">목록으로</Link>
  </article>
}
