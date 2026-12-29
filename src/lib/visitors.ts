import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export function kstDay(now: number) {
  return new Date(now + 9 * 3600_000).toISOString().slice(0, 10);
}

export function visitorKey(headers: Headers, cookie: string, day: string, secret: string) {
  const ip = headers.get("cf-connecting-ip") ?? "";
  const ua = headers.get("user-agent") ?? "";
  const site = headers.get("sec-fetch-site");
  if (!secret || !isIP(ip) || headers.get("origin") !== "https://" + headers.get("host") ||
      (site && site !== "same-origin") || headers.get("x-visitor-activity") !== "1" ||
      !ua.startsWith("Mozilla/") || /bot|spider|crawler|headless|lighthouse|preview|slurp|phantomjs|selenium|playwright|puppeteer|monitor|facebookexternalhit/i.test(ua)) {
    return null;
  }

  // Only the tunnel may reach this origin. Never trust a client-supplied forwarding chain.
  const hash = (value: string) => createHmac("sha256", secret).update(day + ":" + value).digest("hex");
  if (/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(cookie)) {
    const [id, signature] = cookie.split(".");
    if (timingSafeEqual(Buffer.from(signature), Buffer.from(hash("cookie:" + id)))) return cookie;
  }
  const id = hash("ip:" + ip);
  return id + "." + hash("cookie:" + id);
}
