import { getImageProps } from "next/image";
import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/noto-serif-kr/700.css";
import "@fontsource/noto-serif-kr/900.css";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { VisitorCounter } from "@/components/visitor-counter";

// Use the 2x candidate for compact banners while preserving the full desktop artwork.
const mobileBanner = getImageProps({
  src: "/citadel.webp",
  alt: "",
  width: 540,
  height: 180,
}).props.src;

export const metadata: Metadata = {
  title: "AlbionGG — 알비온 온라인 캐릭터 인텔리전스 & AI 빌드 코치",
  description:
    "공개 캐릭터 스냅샷 기반 플레이스타일 분석과 근거 중심 AI 빌드 코칭·버전형 빌드 시트 서비스",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark">
      <body className="min-h-screen bg-obsidian-950 text-slate-100 antialiased">
        <SiteHeader />
        <main
          style={
            {
              "--mobile-banner": `url("${mobileBanner}")`,
            } as React.CSSProperties
          }
          className="mx-auto max-w-6xl px-4 py-8 sm:px-6"
        >
          {children}
        </main>
        <footer className="mt-16 border-t border-obsidian-800 bg-obsidian-950/80 py-6 text-center text-xs text-slate-500">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 px-4 sm:justify-between">
            <span>AlbionGG — 캐릭터 · 길드 전투 · 빌드 코칭 · 시세</span>
            <VisitorCounter passive />
          </div>
        </footer>
      </body>
    </html>
  );
}
