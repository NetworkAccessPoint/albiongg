"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, useId } from "react";
import type { Equipment, loadouts } from "@/lib/albion/gameinfo";
import { weaponLabel } from "@/lib/albion/gameinfo";
import labels from "@/lib/albion/gear-ko.json";

const QUALITY_LABEL: Record<number, string> = {
  1: "일반",
  2: "우수",
  3: "뛰어남",
  4: "걸작",
  5: "명작",
};
const slots = {
  Bag: "가방",
  Head: "머리",
  Cape: "망토",
  MainHand: "주무기",
  Armor: "갑옷",
  OffHand: "보조",
  Potion: "포션",
  Shoes: "신발",
  Food: "음식",
  Mount: "탈것",
};
type Slot = keyof Equipment;
const names: Record<string, string> = labels;
const artwork: Record<Slot, string> = {
  Bag: "M15 10h18l-6 9Q47 29 37 41H11Q1 29 21 19Z M15 20h18 M24 25v12",
  Head: "M7 27Q5 8 24 4Q43 8 41 27L36 42 27 36 31 25 24 29 17 25 21 36 12 42Z M10 22L24 12 38 22 24 18Z",
  Cape: "M17 6L31 6 36 13 43 41 27 36 17 43 5 41 12 13Z M16 12L24 18 32 12 M20 21L15 36 M28 21L34 32",
  Armor:
    "M5 12L16 5 24 12 32 5 43 12 37 21 33 20 36 38 24 44 12 38 15 20 11 21Z M14 16L24 23 34 16 M14 31L24 36 34 31 M24 23V35",
  Shoes: "M19 5H39L34 28 38 41H7V34L20 27Z M18 10H39 M19 22H34 M9 36H36",
  OffHand: "M6 9L24 4 42 9V22Q40 37 24 44Q8 37 6 22Z M24 9V38 M11 18H37",
  Mount:
    "M10 43L20 26 10 30 4 23 19 10 19 3 27 9Q43 9 42 43Z M27 13Q36 20 33 34 M17 17H20",
  Food: "M4 25H44L35 39H13Z M10 25Q24 3 38 25 M20 10H28 M14 33H34",
  Potion:
    "M18 5H30V11H28V18A13 13 0 1 1 20 18V11H18Z M11 29Q20 24 26 28T37 29 M17 11H31",
  MainHand:
    "M7 38L18 27 13 21 17 17 22 22 36 6 43 5 42 13 26 27 31 32 27 36 21 30 11 42Z M22 26L38 10",
};
function GearIcon({ slot, code }: { slot: Slot; code?: string }) {
  const id = useId();
  let path = artwork[slot];
  if (slot === "MainHand" && code) {
    if (code.includes("CROSSBOW"))
      path =
        "M4 25Q24 1 44 25L32 19 26 19 27 42 21 42 22 19 16 19Z M5 26L24 34 43 26 M24 30V4L20 9 28 9 24 4";
    else if (code.includes("BOW"))
      path = "M9 6Q52 24 9 42L17 24Z M5 24H43L36 18V30L43 24";
    else if (/STAFF|ARCANE|CRYSTAL/.test(code))
      path =
        "M6 39L26 19 24 9 35 4 44 13 39 24 29 22 10 43Z M30 14L35 9 39 14 35 19Z";
    else if (/AXE|HAMMER|MACE/.test(code))
      path = "M7 40L27 14 18 9 26 3 45 20 38 28 31 19 11 44Z";
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      width="42"
      height="42"
      className={code ? "drop-shadow-lg" : "opacity-20"}
    >
      <defs>
        <linearGradient id={id} x2=".8" y2="1">
          <stop stopColor="#fff3cd" />
          <stop offset=".44" stopColor="currentColor" />
          <stop offset="1" stopColor="#4a3741" />
        </linearGradient>
      </defs>
      <path d={path} stroke="#090d17" strokeWidth="4" strokeLinejoin="round" />
      <path
        d={path}
        stroke="currentColor"
        fill={"url(#" + id + ")"}
        strokeWidth="1.5"
        strokeLinejoin="round"
        fillRule="evenodd"
      />
    </svg>
  );
}
function ItemIcon({ slot, item }: { slot: Slot; item: Equipment[Slot] }) {
  const [loaded, setLoaded] = useState(false);
  const quality = item?.Quality ?? 1;
  const src =
    item && /^[a-zA-Z0-9_-]+(@[0-9]+)?$/.test(item.Type)
      ? `https://render.albiononline.com/v1/item/${item.Type}.png?quality=${[1, 2, 3, 4, 5].includes(quality) ? quality : 1}&size=128`
      : null;
  return (
    <div className="relative grid size-16 place-items-center">
      {!loaded && <GearIcon slot={slot} code={item?.Type} />}
      {src && (
        <Image
          unoptimized
          src={src}
          alt=""
          width={64}
          height={64}
          className={loaded ? "absolute inset-0" : "absolute inset-0 opacity-0"}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
        />
      )}
    </div>
  );
}

export function Loadout({ records,region }: { region:string;records: ReturnType<typeof loadouts> }) {
  const [choice, setChoice] = useState(0);
  const current = records.find((r) => r.id === choice) ?? records[0];
  if (!current)
    return (
      <p className="text-sm text-slate-400">
        조회된 기록에 장비 정보가 없습니다.
      </p>
    );
  return (
    <section className="rounded-xl border border-obsidian-700 bg-obsidian-950 p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-bold">교전 당시 장비</h3>
        <Link prefetch={false} className="text-sm text-amberforge-300 underline" href={"/builder?"+new URLSearchParams({
          region,title:"교전 장비",w:current.gear.MainHand?.Type??"",o:current.gear.OffHand?.Type??"",
          h:current.gear.Head?.Type??"",a:current.gear.Armor?.Type??"",s:current.gear.Shoes?.Type??"",
          c:current.gear.Cape?.Type??"",f:current.gear.Food?.Type??"",p:current.gear.Potion?.Type??""
        })}>빌더에서 비용 비교</Link>
        <select
          className="max-w-full rounded-lg border border-obsidian-600 bg-obsidian-900 p-2 text-sm"
          aria-label="장비 확인 시점"
          value={current.id}
          onChange={(e) => setChoice(Number(e.target.value))}
        >
          {records.map((r) => (
            <option key={r.id} value={r.id}>
              {r.time} · {r.action}
            </option>
          ))}
        </select>
      </div>
      <div className="grid items-center gap-5 md:grid-cols-[320px_1fr] sm:gap-8">
        <div className="mx-auto grid w-full max-w-80 grid-cols-3 gap-2">
          {(Object.keys(slots) as Slot[]).map((slot) => {
            const item = current.gear[slot];
            const level = item?.Type.match(/^T(\d+)_/);
            const enchant = item?.Type.split("@")[1] ?? "0";
            const color =
              ["#aab9cc", "#64e6ad", "#77bfff", "#d59bff", "#ffd268"][
                Number(enchant)
              ] ?? "#aab9cc";
            return (
              <div
                key={slot}
                style={{
                  color,
                  borderColor: color + "55",
                  background:
                    "radial-gradient(ellipse at center," +
                    color +
                    "22,#18130f)",
                }}
                className={
                  "relative flex flex-col items-center justify-center rounded-lg border pb-1 pt-3 " +
                  (slot === "Mount" ? "col-start-2" : "")
                }
                title={item?.Type}
              >
                <ItemIcon
                  key={item?.Type + ":" + item?.Quality}
                  slot={slot}
                  item={item}
                />
                <span className="text-[11px]">{slots[slot]}</span>
                {level && (
                  <b className="absolute left-1 top-0.5 text-[10px]">
                    {level[1]}.{enchant}
                  </b>
                )}
              </div>
            );
          })}
        </div>
        <div className="min-w-0">
          <p className="mb-3 text-sm text-slate-400">
            평균 아이템 파워{" "}
            <b className="ml-2 text-xl text-amberforge-400">
              {current.ip ?? "—"}
            </b>
          </p>
          {(Object.keys(slots) as Slot[]).map((slot) => {
            const item = current.gear[slot];
            const code = item?.Type.split("@")[0];
            const name =
              code &&
              (names[code] ??
                names[code.replace(/^T\d+_/, "")] ??
                weaponLabel(code).replace(/^\d+\.\d+ /, ""));
            return (
              <div
                key={slot}
                className="flex items-center gap-3 border-t border-obsidian-800 py-2 text-sm"
              >
                <span className="w-12 shrink-0 text-xs text-slate-400">
                  {slots[slot]}
                </span>
                <span title={item?.Type}>{name ?? "—"}</span>
                <span className="ml-auto shrink-0 text-xs text-slate-400">
                  {item?.Quality
                    ? (QUALITY_LABEL[item.Quality] ?? `품질 ${item.Quality}`)
                    : ""}
                </span>
              </div>
            );
          })}
          <p className="mt-2 text-xs text-slate-400">
            이미지를 불러올 수 없으면 장비 종류 아이콘을 표시합니다. — 는 기록에
            없는 슬롯입니다.
          </p>
        </div>
      </div>
    </section>
  );
}
