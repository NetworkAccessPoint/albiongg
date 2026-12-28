import type { Metadata } from "next";
import { headers } from "next/headers";
import { EventsBoard } from "@/components/events-board";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "일일 보너스 · 실시간 이벤트 타이머 · AlbionGG",
  description:
    "알비온 온라인 서버별 일일 제작 보너스·점검 리셋 카운트다운, 성 정산 시각(UTC + 내 지역 시간 자동 매칭), 활동·채집·시즌 이벤트 도감",
};

const COUNTRY_TO_TZ: Record<string, string> = {
  KR: "Asia/Seoul",
  JP: "Asia/Tokyo",
  US: "America/New_York",
  CA: "America/New_York",
  GB: "Europe/London",
  DE: "Europe/Berlin",
  FR: "Europe/Berlin",
  ES: "Europe/Berlin",
  PL: "Europe/Berlin",
  SG: "Asia/Singapore",
  TW: "Asia/Singapore",
  HK: "Asia/Singapore",
};

export default async function EventsPage() {
  const h = await headers();
  const cfCountry = h.get("cf-ipcountry")?.toUpperCase() ?? null;
  const cfTz = h.get("cf-timezone");
  const detectedTimezone =
    cfTz || (cfCountry && COUNTRY_TO_TZ[cfCountry]) || "Asia/Seoul";

  return (
    <EventsBoard
      detectedCountry={cfCountry}
      detectedTimezone={detectedTimezone}
    />
  );
}
