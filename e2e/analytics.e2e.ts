import { expect, test } from "@playwright/test";
import { gunzipSync } from "node:zlib";

test.skip(!process.env.POSTHOG_TEST_KEY, "Run with POSTHOG_TEST_KEY=phc_test to exercise the SDK without sending live events.");
test.use({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" });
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
  expect(events[0].properties.$current_url).toBe("http://localhost:3100/privacy");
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
  await page.waitForTimeout(1500);
  expect(events).toHaveLength(count);
  await page.screenshot({ path: "test-results/analytics-privacy.png", fullPage: true });
});

for (const signal of ["doNotTrack", "globalPrivacyControl"]) {
  test(`${signal} prevents any PostHog request`, async ({ page }) => {
    await page.addInitScript(signal => Object.defineProperty(navigator, signal, { value: signal === "doNotTrack" ? "1" : true }), signal);
    const requests: string[] = [];
    await page.route("https://us.i.posthog.com/**", async route => {
      requests.push(route.request().url());
      await route.fulfill({ status: 200, body: "{}" });
    });
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
    await page.waitForTimeout(1500);
    expect(requests).toEqual([]);
  });
}
