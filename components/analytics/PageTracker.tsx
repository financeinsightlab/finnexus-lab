"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Generates or retrieves a persistent anonymous session ID
function getSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  let sid = sessionStorage.getItem("fnl_sid");
  if (!sid) {
    sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem("fnl_sid", sid);
  }
  return sid;
}

export default function PageTracker() {
  const pathname = usePathname();
  const sendView = (path: string, durationMs: number) => {
    // Skip admin pages from being tracked
    if (path.startsWith("/admin")) return;
    const data = {
      path,
      sessionId: getSessionId(),
      durationMs,
      referrer: typeof document !== "undefined" ? document.referrer : null,
    };
    // Use sendBeacon for reliability on page unload
    if (!navigator.sendBeacon?.("/api/analytics/track", JSON.stringify(data))) {
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        keepalive: true,
      }).catch(() => {});
    }
  };

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    let start = document.hidden ? null : performance.now();
    let duration = 0;
    const pause = () => {
      if (start !== null) duration += performance.now() - start;
      start = null;
    };
    const resume = () => {
      if (!document.hidden && start === null) start = performance.now();
    };
    const visibility = () => document.hidden ? pause() : resume();
    const flush = () => {
      pause();
      if (duration >= 1) {
        try { sendView(pathname, Math.min(86_400_000, Math.round(duration))); } catch { /* storage disabled */ }
      }
      duration = 0;
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", flush);
    window.addEventListener("pageshow", resume);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("pageshow", resume);
      flush();
    };
  }, [pathname]);

  return null;
}
