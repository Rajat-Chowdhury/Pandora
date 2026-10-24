import { afterEach, expect, test, vi } from "vitest";
import posthog from "posthog-js";
import { analyticsEvent, captureAction, captureError, isLocalAnalyticsHost } from "./analytics";

vi.mock("posthog-js", () => ({ default: { capture: vi.fn(), captureException: vi.fn() } }));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

test("analytics only keeps approved events and technical properties", () => {
  vi.stubGlobal("location", new URL("https://pandora.test"));
  const event = analyticsEvent({ uuid: "test", event: "$pageview", $set: { name: "Private" }, $set_once: { email: "private@test.com" }, properties: {
    token: "public-project-token",
    distinct_id: "random-id", $current_url: "https://pandora.test/app?add=private#secret",
    $pathname: "/app", $referrer: "https://private.test/secret", email: "private@test.com",
    $set: { name: "Private" }, note: "secret", count: 3,
  } });
  expect(event?.properties).toEqual({ token: "public-project-token", distinct_id: "random-id", $current_url: "https://pandora.test/app", $pathname: "/app", count: 3, $ip: "0.0.0.0" });
  expect(event).not.toHaveProperty("$set");
  expect(event).not.toHaveProperty("$set_once");
  expect(analyticsEvent({ uuid: "test", event: "$autocapture", properties: {} })).toBeNull();
  expect(analyticsEvent({ uuid: "test", event: "$pageview", properties: { $pathname: "/auth/callback" } })).toBeNull();
  expect(analyticsEvent({ uuid: "test", event: "$pageview", properties: { $pathname: "/tokens" } })).toBeNull();
});

test("action capture is disabled without configuration and cannot break a user action", () => {
  vi.stubGlobal("location", new URL("https://pandora.test/app"));
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
  captureAction("link_saved", 1);
  expect(posthog.capture).not.toHaveBeenCalled();
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  captureAction("import_completed", 4);
  expect(posthog.capture).toHaveBeenCalledWith("import_completed", { count: 4 });
  captureAction("search_submitted");
  expect(posthog.capture).toHaveBeenCalledWith("search_submitted", undefined);
  vi.mocked(posthog.capture).mockImplementation(() => { throw new Error("Blocked"); });
  expect(() => captureAction("link_saved", 1)).not.toThrow();
});

test.each(["localhost", "LOCALHOST", "localhost.", "pandora.localhost", "127.0.0.1", "127.2.3.4", "::1", "[::1]", "0.0.0.0"])("analytics excludes local host %s", hostname => {
  expect(isLocalAnalyticsHost(hostname)).toBe(true);
});

test("deployed hosts stay enabled while localhost cannot emit actions or events", () => {
  expect(isLocalAnalyticsHost("pandoragg.vercel.app")).toBe(false);
  expect(isLocalAnalyticsHost("localhost.example.com")).toBe(false);
  vi.stubGlobal("location", new URL("http://localhost:3100/app"));
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  vi.mocked(posthog.capture).mockClear();
  captureAction("link_saved", 1);
  expect(posthog.capture).not.toHaveBeenCalled();
  expect(analyticsEvent({ uuid: "test", event: "$pageview", properties: { $pathname: "/app" } })).toBeNull();
});

test("exceptions retain only error type and safe app bundle stack locations", () => {
  vi.stubGlobal("location", new URL("https://pandora.test/app"));
  const result = analyticsEvent({ uuid: "test", event: "$exception", properties: {
    $pathname: "/app", $exception_message: "private text", $exception_steps: [{ url: "private" }],
    $exception_list: [{ type: "TypeError", value: "private@example.com", mechanism: { type: "onerror", handled: false, data: "private" },
      stacktrace: { frames: [
        { filename: "https://pandora.test/_next/static/chunks/app.js?token=private#private", lineno: 12, colno: 5, function: "private", context_line: "private", vars: { apiKey: "private" } },
        { filename: "https://private.test/saved-link", lineno: 3 },
      ] } }],
  } });
  expect(result?.properties.$exception_list).toEqual([{ type: "TypeError", value: "[redacted]", mechanism: { type: "generic", handled: false, synthetic: false }, stacktrace: { type: "raw", frames: [{ filename: "https://pandora.test/_next/static/chunks/app.js", lineno: 12, colno: 5 }] } }]);
  expect(JSON.stringify(result)).not.toContain("private");
  expect(analyticsEvent({ uuid: "test", event: "$exception", properties: { $pathname: "/app", $exception_list: "bad payload" } })).toBeNull();
});

test("error reporting is safe when disabled, on localhost, or blocked", () => {
  vi.stubGlobal("location", new URL("http://localhost/app"));
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  const error = new TypeError("private");
  captureError(error);
  expect(posthog.captureException).not.toHaveBeenCalled();
  vi.stubGlobal("location", new URL("https://pandora.test/app"));
  error.stack = "TypeError: private\n    at save (https://pandora.test/_next/static/chunks/app.js?token=private:12:5)\n    at private (https://private.test/saved:1:2)";
  captureError(error);
  const reported = vi.mocked(posthog.captureException).mock.calls[0][0] as Error;
  expect(reported.name).toBe("TypeError");
  expect(reported.message).toBe("[redacted]");
  expect(reported.stack).toBe("TypeError: [redacted]\n    at https://pandora.test/_next/static/chunks/app.js:12:5");
  expect(reported).not.toBe(error);
  vi.mocked(posthog.captureException).mockImplementation(() => { throw new Error("Blocked"); });
  expect(() => captureError(error)).not.toThrow();
});
