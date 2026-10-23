import posthog, { type CaptureResult } from "posthog-js";

type Action = "link_saved" | "search_submitted" | "import_completed";
const EVENTS = new Set(["$pageview", "$pageleave", "link_saved", "search_submitted", "import_completed"]);
const PAGES = new Set(["/", "/login", "/signup", "/app", "/app/welcome", "/privacy", "/reset", "/reset/new"]);
const PROPERTIES = new Set(["distinct_id", "$device_id", "$session_id", "$window_id", "$insert_id", "$lib", "$lib_version", "$browser", "$browser_version", "$os", "$os_version", "$device_type", "$screen_height", "$screen_width", "$viewport_height", "$viewport_width", "$process_person_profile", "count"]);

// Allowlist instead of redacting: new SDK properties must never leak library content or OAuth URLs.
export function analyticsEvent(event: CaptureResult): CaptureResult | null {
  const path = event.properties.$pathname;
  if (!EVENTS.has(event.event) || !PAGES.has(path)) return null;
  const properties = Object.fromEntries(Object.entries(event.properties).filter(([key]) => key === "token" || PROPERTIES.has(key)));
  return { uuid: event.uuid, event: event.event, timestamp: event.timestamp, properties: { ...properties, $pathname: path, $current_url: location.origin + path, $ip: "0.0.0.0" } };
}

export function captureAction(event: Action, count?: number) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  try { posthog.capture(event, count === undefined ? undefined : { count }); }
  catch { /* Analytics must never interrupt saving or searching. */ }
}
