import { afterEach, expect, test, vi } from "vitest";
import posthog from "posthog-js";
import { analyticsEvent, captureAction } from "./analytics";

vi.mock("posthog-js", () => ({ default: { capture: vi.fn() } }));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

test("analytics only keeps approved events and technical properties", () => {
  vi.stubGlobal("location", { origin: "https://pandora.test" });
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
