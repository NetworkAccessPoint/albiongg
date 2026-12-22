import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/noto-serif-kr/700.css";
import "@fontsource/noto-serif-kr/900.css";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";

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
      <body className="min-h-screen font-sans text-slate-100 antialiased">
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
        <footer className="mt-16 border-t border-obsidian-800 bg-obsidian-950/80 py-6 text-center text-xs text-slate-500">
          <div className="mx-auto max-w-6xl px-4">
            AlbionGG — 캐릭터 인텔리전스 및 근거 기반 AI 빌드 코칭 · 로컬 픽스처 모드(v1)
          </div>
        </footer>
      </body>
    </html>
  );
}
