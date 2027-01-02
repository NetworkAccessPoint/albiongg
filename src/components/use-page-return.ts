"use client";

import { useEffect, useRef } from "react";

// Keep filters on this browser history entry, separate from a fresh visit to the same URL.
export function usePageReturn<T>(key: string, values: T, restore: (value: T) => void) {
  const latest = useRef({ values, restore });
  useEffect(() => { latest.current = { values, restore }; });
  useEffect(() => {
    const path = location.pathname + location.search;
    const previous = history.state?.[key];
    let frame = 0;
    if (previous?.path === path) {
      latest.current.restore(previous.values);
      let tries = 0;
      const scroll = () => {
        window.scrollTo(0, previous.y);
        if (window.scrollY + 2 < previous.y && ++tries < 90) frame = requestAnimationFrame(scroll);
      };
      frame = requestAnimationFrame(scroll);
    }
    const cancel = () => cancelAnimationFrame(frame);
    function save(event: Event) {
      if (event.type === "click" && !(event.target instanceof Element && event.target.closest("a[href]"))) return;
      if (location.pathname + location.search !== path) return;
      history.replaceState({ ...history.state, [key]: {path, values: latest.current.values, y: scrollY} }, "");
    }
    document.addEventListener("click", save, true);
    document.addEventListener("submit", save, true);
    window.addEventListener("pagehide", save);
    window.addEventListener("wheel", cancel);
    window.addEventListener("touchstart", cancel);
    return () => {
      cancel();
      document.removeEventListener("click", save, true);
      document.removeEventListener("submit", save, true);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchstart", cancel);
    };
  }, [key]);
}
