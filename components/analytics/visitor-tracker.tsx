"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { isTrackablePublicPath } from "@/lib/analytics/public-paths";

export function VisitorTracker() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    const previous = lastPath.current;
    lastPath.current = pathname;
    if (!isTrackablePublicPath(pathname) || previous === pathname) return;
    // Navigation Timing describes the document, not later Next.js route changes.
    const entry = window.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    const navigationType = previous === null ? entry?.type : "route";
    const params = new URLSearchParams(window.location.search);
    void fetch("/api/analytics/visit", {
      method: "POST", headers: { "content-type": "application/json" }, keepalive: true,
      body: JSON.stringify({
        path: pathname, navigationType, referrer: document.referrer || null,
        utmSource: params.get("utm_source"), utmMedium: params.get("utm_medium"),
        utmCampaign: params.get("utm_campaign"),
        utmContent: params.get("utm_content"), utmTerm: params.get("utm_term"),
        viewportWidth: window.innerWidth, viewportHeight: window.innerHeight,
        browserLanguage: navigator.language,
        browserTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
      }),
    }).catch(() => { /* Analytics must never block navigation. */ });
  }, [pathname]);
  return null;
}
