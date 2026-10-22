import { expect, test } from "@playwright/test";

test("landing renders in dark mode and invites sign-up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("finally in one place.");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(18, 18, 17)");
  await expect(page.getByRole("button", { name: "Join waitlist" })).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: "Get started" }).first().click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
});

test("signed-out visitors are sent from /app to sign-in", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveCount(0);
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
});

test("sign-up and sign-in keep OAuth options without email recovery links", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveCount(0);
  await page.getByRole("link", { name: "Create an account" }).click();
  for (const provider of ["Google", "GitHub", "Dribbble"]) await expect(page.getByRole("button", { name: "Continue with " + provider })).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
});

for (const path of ["/login", "/signup"]) {
  test(`password on ${path} can be shown and hidden from the keyboard`, async ({ page }) => {
    await page.goto("/tokens/auth?mode=" + (path === "/signup" ? "signup" : "signin"));
    const password = page.getByLabel("Password", { exact: true });
    const autocomplete = await password.getAttribute("autocomplete");
    await password.fill("hunter22");
    await expect(password).toHaveAttribute("type", "password");
    await page.keyboard.press("Tab");
    const show = page.getByRole("button", { name: "Show password" });
    await expect(show).toBeFocused();
    await expect(show).toHaveAttribute("aria-pressed", "false");
    await expect(show).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Enter");
    await expect(password).toHaveAttribute("type", "text");
    const hide = page.getByRole("button", { name: "Hide password" });
    await expect(hide).toHaveAttribute("aria-pressed", "true");
    await expect(password).toHaveValue("hunter22");
    await expect(password).toHaveAttribute("autocomplete", autocomplete!);
    await page.keyboard.press("Space");
    await expect(password).toHaveAttribute("type", "password");
  });
}

test("setting a new password needs the reset session", async ({ page }) => {
  await page.goto("/reset/new");
  await expect(page).toHaveURL(/\/login$/);
});

test("auth keyboard focus follows the password form then Google", async ({ page }) => {
  // Google owns its iframe focus styling; exercise our accessible redirect fallback deterministically.
  await page.route("https://accounts.google.com/gsi/client*", route => route.abort());
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto("/tokens/auth");
  await page.getByLabel("Email").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Show password" })).toBeFocused();
  await page.keyboard.press("Tab");
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await expect(submit).toBeFocused();
  await expect(submit).toHaveCSS("outline-style", "solid");
  await expect(submit).toHaveCSS("box-shadow", "none");
  await page.keyboard.press("Tab");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeFocused();
  await expect(google).toHaveCSS("outline-width", "1px");
  await expect(google).toHaveCSS("outline-color", "rgba(255, 255, 255, 0.65)");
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
