import { expect, test } from "@playwright/test";

for (const width of [360, 768, 1280]) test(`auth layout at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/login?next=%2Fapp");
  const google = page.locator(".auth-oauth");
  await expect(google).toBeVisible();
  await expect(google.locator("iframe")).toHaveCount(0);
  await expect(google.getByRole("button", { name: "Continue with Google", exact: true })).toHaveClass(/workspace-add-opener glow-ring/);
  for (const provider of ["Google", "GitHub", "Dribbble"]) await expect(google.getByRole("button", { name: `Continue with ${provider}`, exact: true })).toBeVisible();
  await expect(page.getByLabel("Email", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveCount(0);
  await page.getByRole("link", { name: "Pandora home" }).focus();
  for (const provider of ["Google", "GitHub", "Dribbble"]) {
    await page.keyboard.press("Tab");
    const button = page.getByRole("button", { name: `Continue with ${provider}`, exact: true });
    await expect(button).toBeFocused();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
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
  await expect(page.locator('.auth-oauth input[name="next"]').first()).toHaveValue("/app");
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

for (const [label, provider] of [["GitHub", "github"], ["Dribbble", "custom:dribbble"]]) test(`${label} uses Supabase PKCE and preserves the destination`, async ({ page }) => {
  await page.route("**/auth/v1/authorize?**", route => route.fulfill({ body: "OAuth redirect intercepted" }));
  await page.goto("/login?next=%2Fapp%3Fshow%3Dfavorites");
  const request = page.waitForRequest(request => request.url().includes("/auth/v1/authorize?"));
  await page.getByRole("button", { name: `Continue with ${label}`, exact: true }).click();
  const url = new URL((await request).url());
  expect(url.searchParams.get("provider")).toBe(provider);
  expect(url.searchParams.get("code_challenge_method")?.toLowerCase()).toBe("s256");
  expect(url.searchParams.get("code_challenge")).toBeTruthy();
  const callback = new URL(url.searchParams.get("redirect_to")!);
  expect(callback.origin).toBe("http://localhost:3100");
  expect(callback.pathname).toBe("/auth/callback");
  expect(callback.searchParams.get("next")).toBe("/app?show=favorites");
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
  await expect(page.locator('.auth-oauth input[name="next"]').first()).toHaveValue("/app?show=favorites");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?/);
  await expect(page.locator('.auth-page:visible .auth-oauth input[name="next"]').first()).toHaveValue("/app?show=favorites");
});

for (const width of [390, 1280]) for (const mode of ["login", "signup"]) test(`auth order and concentric eye on ${mode} at ${width}px`, async ({ page }) => {
  await page.setViewportSize({width,height:1000});
  await page.goto('/tokens/auth?mode='+mode);
  const google=page.getByRole('button',{name:'Continue with Google',exact:true});
  const email=page.getByLabel('Email',{exact:true});
  const password=page.getByLabel('Password',{exact:true});
  const eye=page.getByRole('button',{name:'Show password',exact:true});
  await expect.poll(()=>page.locator('.auth-form').evaluate((el,width)=>Array.from(el.children).find(child=>getComputedStyle(child).display!=='none')?.classList.contains('auth-method-desktop') === (width>=768),width)).toBe(true);
  const g=(await google.boundingBox())!,e=(await email.boundingBox())!,p=(await password.boundingBox())!,b=(await eye.boundingBox())!;
  expect(width>=768?g.y+g.height<e.y:g.y>p.y+p.height).toBe(true);
  expect(Math.abs((p.y+p.height/2)-(b.y+b.height/2))).toBeLessThan(1);
  expect(Math.abs((p.x+p.width-b.x-b.width)-(b.y-p.y))).toBeLessThan(1);
  if(width<640){expect(b.width).toBeGreaterThanOrEqual(44);expect(b.height).toBeGreaterThanOrEqual(44);}
  await page.getByRole('link',{name:'Pandora home'}).focus();await page.keyboard.press('Tab');
  await expect(width>=768?google:email).toBeFocused();
  await eye.click();await expect(password).toHaveAttribute('type','text');
  await page.getByRole('button',{name:'Hide password',exact:true}).click();await expect(password).toHaveAttribute('type','password');
  await email.fill('preview@example.com');
  await page.setViewportSize({width:width>=768?390:1280,height:1000});
  await expect(email).toHaveValue('preview@example.com');
  await page.setViewportSize({width,height:1000});
  await page.screenshot({path:test.info().outputPath(mode+'-'+width+'.png')});
});
