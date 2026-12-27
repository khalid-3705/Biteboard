import { z } from "zod";
import { query } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { readJson } from "@/lib/api";
import { ANALYTICS_EVENTS } from "@/lib/analytics";
import type { AnalyticsEventName } from "@/lib/types";

const schema = z.object({
  eventName: z.enum(ANALYTICS_EVENTS as [AnalyticsEventName, ...AnalyticsEventName[]]),
  properties: z.record(z.string(), z.unknown()).optional(),
  sessionId: z.string().max(80).optional(),
  path: z.string().max(300).optional(),
});

/**
 * Ingests product analytics events. Always answers 204 so client beacons never
 * surface errors to users; unknown events are dropped.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return new Response(null, { status: 204 });

  const { eventName, sessionId, path } = parsed.data;
  let properties: Record<string, unknown> = parsed.data.properties ?? {};
  if (JSON.stringify(properties).length > 2000) properties = { truncated: true };

  try {
    const user = await getSessionUser();
    await query(
      `INSERT INTO analytics_events (event_name, user_id, session_id, path, properties)
       VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [eventName, user?.userId ?? null, sessionId ?? null, path ?? null, JSON.stringify(properties)]
    );
  } catch (error) {
    console.error("Analytics insert failed:", error);
  }
  return new Response(null, { status: 204 });
}
