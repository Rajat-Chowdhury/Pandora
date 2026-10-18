import { expect, test } from "@playwright/test";

test("landing renders in dark mode with the waitlist", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Find it again.");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(18, 18, 17)");
  await expect(page.getByRole("button", { name: "Join waitlist" })).toBeVisible();
  const join = page.getByRole("button", { name: "Join waitlist" });
  await join.hover();
  await expect(join).toHaveCSS("background-color", /oklab\(0\.96\d+ .* \/ 0\.9\)/);
});

test("signed-out visitors are sent from /app to sign-in", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("keyboard focus has a subtle neutral outline without glow", async ({ page }) => {
  await page.goto("/login");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeVisible();
  for (let i = 0; i < 5 && !(await google.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(google).toBeFocused();
  await expect(google).toHaveCSS("outline-style", "solid");
  await expect(google).toHaveCSS("outline-width", "1px");
  await expect(google).toHaveCSS("outline-color", "rgba(255, 255, 255, 0.65)");
  await expect(google).toHaveCSS("box-shadow", "none");

  await page.keyboard.press("Tab"); // email
  await page.keyboard.press("Tab"); // cream submit button
  const submit = page.getByRole("button", { name: "Email me a sign-in link" });
  await expect(submit).toBeFocused();
  await expect(submit).toHaveCSS("outline-style", "solid");
  await expect(submit).toHaveCSS("box-shadow", "none");
});

test("PWA manifest registers the share target", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.share_target).toMatchObject({ action: "/share", method: "GET" });
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  expect((await request.get("/icon-512.png")).ok()).toBe(true);
});

test("shared text keeps its link through sign-in", async ({ page }) => {
  await page.goto("/share?title=ASCII%20cards&text=" + encodeURIComponent("Look at this https://x.com/p/status/2092 so good"));
  await expect(page).toHaveURL(/\/login\?next=/);
  expect(decodeURIComponent(new URL(page.url()).searchParams.get("next")!)).toBe("/app?add=https://x.com/p/status/2092");
});

test("tokens page renders", async ({ page }) => {
  await page.goto("/tokens");
  await expect(page.getByRole("heading", { name: "Tokens" })).toBeVisible();
});
