import type { AnalyticsEventName } from "./types";

export const ANALYTICS_EVENTS: AnalyticsEventName[] = [
  "restaurant_viewed",
  "review_section_viewed",
  "review_submitted",
  "review_reported",
  "menu_item_viewed",
  "add_to_cart",
  "checkout_started",
  "order_completed",
];

/**
 * Fire a product analytics event. Events are beaconed to /api/events (stored
 * in Postgres with the signed-in user when available) and mirrored to GA4 via
 * gtag when NEXT_PUBLIC_GA_ID is configured. Never throws.
 */
export function trackEvent(name: AnalyticsEventName, properties: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  try {
    let sessionId = window.localStorage.getItem("bb_session_id");
    if (!sessionId) {
      sessionId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem("bb_session_id", sessionId);
    }
    const payload = JSON.stringify({
      eventName: name,
      properties,
      sessionId,
      path: window.location.pathname,
    });

    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      const queued = navigator.sendBeacon("/api/events", blob);
      if (!queued) {
        void fetch("/api/events", {
          method: "POST",
          body: payload,
          headers: { "Content-Type": "application/json" },
          keepalive: true,
        }).catch(() => undefined);
      }
    } else {
      void fetch("/api/events", {
        method: "POST",
        body: payload,
        headers: { "Content-Type": "application/json" },
        keepalive: true,
      }).catch(() => undefined);
    }

    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === "function") {
      w.gtag("event", name, properties);
    }
  } catch {
    // analytics must never break the product experience
  }
}
