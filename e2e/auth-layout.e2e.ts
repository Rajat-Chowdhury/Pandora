import { expect, test } from "@playwright/test";

for (const width of [360, 768, 1280]) test(`auth layout at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/login?next=%2Fapp");
  const google = page.locator(".auth-social");
  await expect(google).toBeVisible();
  await expect(google.locator("iframe")).toHaveCount(0);
  await expect(google.getByRole("button", { name: "Continue with Google", exact: true })).toHaveClass(/workspace-add-opener glow-ring/);
  const submit = (await page.getByRole("button", { name: "Sign in", exact: true }).boundingBox())!;
  const social = (await google.boundingBox())!;
  expect(social.y).toBeGreaterThan(submit.y + submit.height);
  await expect(page.locator('.auth-form input[name="next"]').first()).toHaveValue("/app");
  await expect(page.locator(".auth-page .workspace-empty-aura canvas")).toBeVisible();
  await expect(page.locator(".auth-page .workspace-empty-aura [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/auth-${width}.png` });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".auth-page .workspace-empty-aura [data-mesh-field]")).toHaveAttribute("data-mesh-moving", "false");
});

test("Google button is generic without third-party scripts and keeps its coloured icon and destination", async ({ page }) => {
  await page.route("https://accounts.google.com/gsi/client*", route => route.abort());
  await page.goto("/login?next=%2Fapp");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeVisible();
  await expect(google.locator("img")).toHaveAttribute("src", /google\.svg/);
  await expect(page.locator('.auth-social input[name="next"]')).toHaveValue("/app");
  const button = await google.evaluate(el => ({ background: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, shadow: getComputedStyle(el).boxShadow }));
  expect(button.background).not.toBe("rgb(247, 244, 237)");
  expect(button.shadow).toContain("inset");
  await google.focus();
  await expect(google).toBeFocused();
});

test("Google action opens the account chooser with PKCE and a safe callback", async ({ page, context }) => {
  await page.route("**/auth/v1/authorize?**", route => route.fulfill({ body: "OAuth redirect intercepted" }));
  await page.route("https://accounts.google.com/o/oauth2/v2/auth?**", route => route.fulfill({ body: "OAuth redirect intercepted" }));
  await page.goto("/login?next=%2F%2Fevil.example");
  const request = page.waitForRequest(request => request.url().includes("/auth/v1/authorize?") || request.url().startsWith("https://accounts.google.com/o/oauth2/v2/auth?"));
  await page.getByRole("button", { name: "Continue with Google", exact: true }).click();
  const url = new URL((await request).url());
  expect(url.searchParams.get("prompt")).toBe("select_account");
  expect(url.searchParams.get("code_challenge_method")?.toLowerCase()).toBe("s256");
  expect(url.searchParams.get("code_challenge")).toBeTruthy();
  const direct = url.hostname === "accounts.google.com";
  const callback = new URL(url.searchParams.get(direct ? "redirect_uri" : "redirect_to")!);
  expect(callback.origin).toBe("http://localhost:3100");
  if (direct) {
    expect(callback.pathname).toBe("/auth/google");
    const cookie = (await context.cookies("http://localhost:3100/auth/google")).find(cookie => cookie.name === "pandora-google")!;
    expect(cookie.httpOnly).toBe(true);
    expect(JSON.parse(decodeURIComponent(cookie.value)).next).toBe("/app");
  } else {
    expect(url.searchParams.get("provider")).toBe("google");
    expect(callback.pathname).toBe("/auth/callback");
    expect(callback.searchParams.get("next")).toBe("/app");
  }
});

test("auth modes replace history so Back returns to the landing page", async ({ page }) => {
  await page.goto("/");
  await page.locator(".landing-header").getByRole("link", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  for (let i = 0; i < 3; i++) {
    await page.getByRole("link", { name: "Create an account", exact: true }).click();
    await expect(page).toHaveURL(/\/signup$/);
    await page.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
  }
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(page.locator("#hero-title")).toBeVisible();
});

test("auth mode switches preserve the destination", async ({ page }) => {
  await page.goto("/login?next=%2Fapp%3Fshow%3Dfavorites");
  await page.getByRole("link", { name: "Create an account", exact: true }).click();
  await expect(page.locator('.auth-social input[name="next"]')).toHaveValue("/app?show=favorites");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?/);
  await expect(page.locator('.auth-page:visible .auth-social input[name="next"]')).toHaveValue("/app?show=favorites");
});
