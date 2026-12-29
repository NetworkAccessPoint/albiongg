import { expect, it } from "vitest";
import { visitorKey, kstDay } from "@/lib/visitors";

const headers = {
  host: "albiongg.uk", origin: "https://albiongg.uk", "sec-fetch-site": "same-origin",
  "cf-connecting-ip": "192.0.2.1", "user-agent": "Mozilla/5.0 Chrome/133.0 Safari/537.36",
  "x-visitor-activity": "1",
};
function key(extra = {}, cookie = "", day = "2026-12-30") {
  return visitorKey(new Headers({ ...headers, ...extra }), cookie, day, "test-secret");
}

it("merges tabs, cleared storage and IP changes with an intact signed cookie", () => {
  const id = key()!;
  expect(id).toBeTruthy();
  expect(key({ "x-forwarded-for": "192.0.2.9" })).toEqual(id);
  const moved = { "cf-connecting-ip": "192.0.2.2" };
  expect(key(moved)).not.toEqual(id);
  expect(key(moved, id)).toEqual(id);
  expect(key(moved, id + "x")).toEqual(key(moved));
  expect(key({}, id, "2026-12-31")).not.toEqual(id);
  expect(kstDay(Date.parse("2026-12-30T15:00:00Z"))).toBe("2026-12-31");
});

it("ignores automation, foreign origins, old clients and missing proxy addresses", () => {
  for (const override of [
    { "user-agent": "Mozilla/5.0 Googlebot" }, { "user-agent": "Mozilla/5.0 HeadlessChrome" },
    { "user-agent": "curl" }, { origin: "https://other.test" }, { "sec-fetch-site": "cross-site" },
    { "x-visitor-activity": "" }, { "cf-connecting-ip": "" }, { "cf-connecting-ip": "bogus" },
  ]) expect(key(override)).toBeNull();
});
