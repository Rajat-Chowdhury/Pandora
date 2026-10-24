import posthog, { type CaptureResult } from "posthog-js";

type Action = "link_saved" | "search_submitted" | "import_completed";
const EVENTS = new Set(["$pageview", "$pageleave", "link_saved", "search_submitted", "import_completed", "$exception"]);
const ERROR_TYPES = new Set(["Error", "TypeError", "ReferenceError", "SyntaxError", "RangeError", "URIError", "EvalError", "AggregateError", "DOMException", "AbortError", "TimeoutError", "UnhandledRejection"]);
const PAGES = new Set(["/", "/login", "/signup", "/app", "/app/welcome", "/privacy", "/reset", "/reset/new"]);
const PROPERTIES = new Set(["distinct_id", "$device_id", "$session_id", "$window_id", "$insert_id", "$lib", "$lib_version", "$browser", "$browser_version", "$os", "$os_version", "$device_type", "$screen_height", "$screen_width", "$viewport_height", "$viewport_width", "$process_person_profile", "count"]);

export function isLocalAnalyticsHost(hostname: string) {
  return /(^|\.)localhost\.?$|^127(?:\.\d{1,3}){3}$|^\[?::1\]?$|^0\.0\.0\.0$/i.test(hostname);
}

function appStackLocation(filename: string) {
  try {
    const url = new URL(filename, location.origin);
    return url.origin === location.origin && url.pathname.startsWith("/_next/static/") ? url.origin + url.pathname : null;
  } catch { return null; }
}

// Allowlist instead of redacting: new SDK properties must never leak library content or OAuth URLs.
export function analyticsEvent(event: CaptureResult): CaptureResult | null {
  const path = event.properties.$pathname;
  if (isLocalAnalyticsHost(location.hostname) || !EVENTS.has(event.event) || !PAGES.has(path)) return null;
  const properties = Object.fromEntries(Object.entries(event.properties).filter(([key]) => key === "token" || PROPERTIES.has(key)));
  if (event.event === "$exception") {
    const exceptions = event.properties.$exception_list;
    if (!Array.isArray(exceptions) || !exceptions.length) return null;
    const safeExceptions = exceptions.filter(exception => exception && typeof exception === "object").map(exception => ({
      type: ERROR_TYPES.has(exception.type) ? exception.type : "Error",
      value: "[redacted]",
      mechanism: { type: "generic", handled: exception.mechanism?.handled === true, synthetic: exception.mechanism?.synthetic === true },
      stacktrace: { type: "raw", frames: (Array.isArray(exception.stacktrace?.frames) ? exception.stacktrace.frames : []).flatMap((frame: { filename?: unknown; lineno?: unknown; colno?: unknown } | null) => {
        if (!frame || typeof frame.filename !== "string") return [];
        const filename = appStackLocation(frame.filename);
        return filename ? [{ filename, lineno: Number.isInteger(frame.lineno) ? frame.lineno : undefined, colno: Number.isInteger(frame.colno) ? frame.colno : undefined }] : [];
      }) },
    }));
    if (!safeExceptions.length) return null;
    properties.$exception_list = safeExceptions;
  }
  return { uuid: event.uuid, event: event.event, timestamp: event.timestamp, properties: { ...properties, $pathname: path, $current_url: location.origin + path, $ip: "0.0.0.0" } };
}

export function captureAction(event: Action, count?: number) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || isLocalAnalyticsHost(location.hostname)) return;
  try { posthog.capture(event, count === undefined ? undefined : { count }); }
  catch { /* Analytics must never interrupt saving or searching. */ }
}

export function captureError(error: unknown) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || isLocalAnalyticsHost(location.hostname)) return;
  try {
    // Redact before giving anything to the SDK, as well as at the outgoing event boundary.
    const safe = new Error("[redacted]");
    safe.name = error instanceof Error && ERROR_TYPES.has(error.name) ? error.name : "Error";
    const frames = error instanceof Error ? (error.stack ?? "").split("\n").slice(1).flatMap(line => {
      const match = /(https?:\/\/[^\s)]+):(\d+):(\d+)\)?$/.exec(line);
      if (!match) return [];
      const filename = appStackLocation(match[1]);
      return filename ? [`    at ${filename}:${match[2]}:${match[3]}`] : [];
    }) : [];
    safe.stack = [`${safe.name}: [redacted]`, ...frames].join("\n");
    posthog.captureException(safe);
  } catch { /* Reporting must not break the recovery screen. */ }
}
