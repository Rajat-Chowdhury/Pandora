import { expect, test } from "@playwright/test";
import { gunzipSync } from "node:zlib";

test.skip(!process.env.POSTHOG_TEST_KEY, "Set POSTHOG_TEST_KEY to the running server's key, or phc_test for a fresh test server; requests are intercepted.");
const port = process.env.POSTHOG_TEST_PORT ?? "3100";
const origin = `http://pandora.test:${port}`;
test.use({ baseURL: origin, launchOptions: { args: ["--host-resolver-rules=MAP pandora.test 127.0.0.1"] }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" });
test.beforeEach(async ({ page }) => {
  // PostHog correctly filters WebDriver traffic; emulate a regular browser for capture assertions.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
    Object.defineProperty(navigator, "userAgentData", { get: () => undefined });
  });
});

test("pageviews are sanitized, navigation is tracked, and keyboard opt-out persists", async ({ page }) => {
  const events: { event: string; properties: Record<string, unknown> }[] = [];
  await page.route("https://us.i.posthog.com/**", async route => {
    const request = route.request();
    if (request.url().includes("/e/")) {
      const body = request.postDataBuffer()!;
      const data = JSON.parse(body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body).toString() : body.toString());
      events.push(...data.batch);
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.goto("/privacy?add=private-link#private-fragment");
  await expect.poll(() => events.filter(e => e.event === "$pageview").length).toBe(1);
  expect(events[0].properties.token).toBe(process.env.POSTHOG_TEST_KEY);
  expect(events[0].properties.$current_url).toBe(origin + "/privacy");
  expect(JSON.stringify(events)).not.toContain("private-");
  await page.getByRole("link", { name: "Pandora", exact: true }).click();
  await expect.poll(() => events.filter(e => e.event === "$pageview" && e.properties.$pathname === "/").length).toBe(1);
  await page.goBack();
  const optOut = page.getByRole("button", { name: "Turn off analytics in this browser" });
  await page.keyboard.press("Tab");
  await optOut.focus();
  await expect(optOut).toBeFocused();
  await expect(optOut).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("Analytics is turned off");
  const count = events.length;
  await page.reload();
  await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/analytics-privacy.png", fullPage: true });
  await page.evaluate(() => { setTimeout(() => { throw new Error("private after opt-out"); }, 0); });
  await page.waitForTimeout(1500);
  expect(events).toHaveLength(count);
});

test("uncaught errors and rejections report types and stack locations without private details", async ({ page }) => {
  const events: { event: string; properties: Record<string, unknown> }[] = [];
  await page.route("https://us.i.posthog.com/**", async route => {
    const request = route.request();
    if (request.url().includes("/e/")) {
      const body = request.postDataBuffer()!;
      const data = JSON.parse(body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body).toString() : body.toString());
      events.push(...data.batch);
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.goto("/privacy");
  await expect.poll(() => events.filter(e => e.event === "$pageview").length).toBe(1);
  await page.evaluate(() => {
    const error = new TypeError("private search private@example.com");
    error.stack = `TypeError: private search\n    at save (${location.origin}/_next/static/chunks/app.js?token=private:12:5)`;
    setTimeout(() => { throw error; }, 0);
    void Promise.reject(new RangeError("private saved link https://private.test"));
    console.error("private console details");
  });
  await expect.poll(() => events.filter(e => e.event === "$exception").length).toBe(2);
  const exceptionLists = events.filter(e => e.event === "$exception").map(e => e.properties.$exception_list);
  expect(exceptionLists).toEqual(expect.arrayContaining([
    expect.arrayContaining([expect.objectContaining({ type: "TypeError", value: "[redacted]", stacktrace: expect.objectContaining({ frames: [{ filename: origin + "/_next/static/chunks/app.js", lineno: 12, colno: 5 }] }) })]),
    expect.arrayContaining([expect.objectContaining({ type: "RangeError", value: "[redacted]" })]),
  ]));
  expect(JSON.stringify(events)).not.toContain("private");
});

for (const signal of ["localhost", "doNotTrack", "globalPrivacyControl"]) {
  test(`${signal} prevents any PostHog request`, async ({ page }) => {
    if (signal !== "localhost") await page.addInitScript(signal => Object.defineProperty(navigator, signal, { value: signal === "doNotTrack" ? "1" : true }), signal);
    const requests: string[] = [];
    await page.route("https://us.i.posthog.com/**", async route => {
      requests.push(route.request().url());
      await route.fulfill({ status: 200, body: "{}" });
    });
    await page.goto(signal === "localhost" ? `http://localhost:${port}/privacy` : "/privacy");
    await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
    await page.evaluate(() => { setTimeout(() => { throw new Error("private suppressed error"); }, 0); });
    await page.waitForTimeout(1500);
    expect(requests).toEqual([]);
  });
}
