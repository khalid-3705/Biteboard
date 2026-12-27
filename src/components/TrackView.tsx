"use client";

import { useEffect, useRef } from "react";
import { trackEvent } from "@/lib/analytics";
import type { AnalyticsEventName } from "@/lib/types";

/** Fires a single analytics event when the component mounts. */
export function TrackView({
  event,
  properties,
}: {
  event: AnalyticsEventName;
  properties?: Record<string, unknown>;
}) {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    trackEvent(event, properties ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
