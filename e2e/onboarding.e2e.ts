import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

for (const height of [1244, 1658]) test(`desktop completion follows the interests at ${height}px`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height });
  await page.goto("/tokens/welcome");
  const topics = await page.getByRole("group", { name: "What do you collect?" }).boundingBox();
  const action = await page.getByRole("button", { name: "Open Pandora", exact: true }).boundingBox();
  expect(action!.y - topics!.y - topics!.height).toBeGreaterThanOrEqual(16);
  expect(action!.y - topics!.y - topics!.height).toBeLessThanOrEqual(48);
  await page.screenshot({ path: `test-results/onboarding-desktop-${height}.png` });
});

test("selected portrait eyes follow nearby mouse movement and respect reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1244 });
  await page.goto("/tokens/welcome");
  const portrait = page.getByRole("img", { name: "Selected profile picture" });
  const eyes = portrait.locator("..").locator(".dbga-look");
  await expect(eyes).toHaveCount(1);
  const box = (await portrait.boundingBox())!;
  const transform = () => eyes.evaluate(el => (el as SVGElement).style.transform);
  await page.mouse.move(box.x - 40, box.y + box.height / 2);
  await expect.poll(transform).toMatch(/^translate\(-/);
  await page.mouse.move(box.x + box.width + 40, box.y + box.height / 2 + 40);
  await expect.poll(transform).toMatch(/^translate\([\d.]+px, [\d.]+px\)$/);
  await expect(eyes).toHaveCSS("animation-name", "none");
  await page.mouse.move(0, 0);
  await expect.poll(transform).toBe("");
  await expect(eyes).toHaveCSS("animation-name", "dbgaLook");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.move(box.x + box.width, box.y + box.height / 2);
  await expect.poll(transform).toBe("");
  await expect(eyes).toHaveCSS("animation-name", "none");
  await page.getByRole("radio", { name: "Picture 1", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(portrait).toHaveAttribute("src", "/avatar/gaze/comet");
  await expect(eyes).toHaveCount(1);
  await expect.poll(transform).toBe("");
});

for (const from of ["/login", "/signup"]) test(`browser Back returns onboarding to ${from}`, async ({ page }) => {
  await page.goto(from);
  await page.goto("/tokens/welcome");
  await expect(page.getByRole("link", { name: "Pandora home", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Back/ })).toHaveCount(0);
  await expect(page.getByText("Your collection is private.", { exact: true })).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(from);
});

for (const [width, height] of [[320, 568], [390, 600], [1280, 600]]) test(`onboarding keeps its action visible at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.goto("/tokens/welcome");
  const body = page.locator('[data-onboarding-scroll]');
  const action = page.getByRole("button", { name: "Open Pandora", exact: true });
  await expect(action).toBeInViewport();
  const before = await action.boundingBox();
  await expect(body).toHaveCSS("mask-image", /linear-gradient/);
  expect(await body.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  await body.evaluate(el => el.scrollTo(0, el.scrollHeight));
  await expect(page.getByRole("button", { name: "Branding", exact: true })).toBeInViewport();
  expect((await action.boundingBox())!.y).toBe(before!.y);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  await page.screenshot({ path: `test-results/onboarding-short-${width}.png` });
});

// /tokens/welcome renders the first-run flow without an account (D-196); saving fails there by design.
for (const width of [360, 390, 431, 559, 560, 1280]) test(`onboarding is keyboard-reachable and calm under reduced motion at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens/welcome");
  await expect(page.getByRole("heading", { name: "Make Pandora yours." })).toBeVisible();
  await expect(page.getByText("AI is built in", { exact: true })).toHaveCount(0);
  const mesh = page.locator(".workspace-empty-aura [data-mesh-field]");
  await expect(mesh).toBeVisible();
  await expect(mesh).toHaveAttribute("data-mesh-moving", "false");
  await expect(mesh.locator("canvas")).toBeVisible();
  await expect(mesh.locator("..")).toHaveCSS("pointer-events", "none");
  const step = page.locator("main form");
  await expect(step).toHaveCSS("animation-name", "none");

  const name = page.getByLabel("What should we call you?");
  const selected = page.getByRole("img", { name: "Selected profile picture" });
  const portrait = (await selected.boundingBox())!;
  expect(portrait.width).toBeGreaterThanOrEqual(width < 640 ? 128 : 160);
  expect(portrait.y + portrait.height).toBeLessThan((await name.boundingBox())!.y);
  const options = page.locator('label:has(input[name="avatar"])');
  const optionBounds = await options.evaluateAll(labels => labels.map(label => ({ y: label.getBoundingClientRect().y, width: label.getBoundingClientRect().width })));
  const rows = new Set(optionBounds.map(bounds => bounds.y)).size;
  expect(rows).toBe(width < 560 ? 1 : 2);
  expect(optionBounds.every(bounds => bounds.width >= 44 && bounds.width <= 64)).toBe(true);
  if(width<560){
    const strip=page.locator(".profile-avatar-grid"),last=page.getByRole("radio",{name:"Picture 16",exact:true});
    const picker=page.locator(".profile-avatar-picker");
    const stripBounds=(await strip.boundingBox())!,pickerBounds=(await picker.boundingBox())!;
    expect(pickerBounds.x-stripBounds.x).toBeCloseTo(16,0);
    expect(stripBounds.width-pickerBounds.width).toBeCloseTo(32,0);
    expect(stripBounds.x).toBeCloseTo(0,0);
    expect(stripBounds.x+stripBounds.width).toBeCloseTo(width,0);
    expect(await strip.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
    await last.locator("..").click();
    await expect(last).toBeChecked();
    expect(await strip.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
    const outer=(await strip.boundingBox())!,choice=(await last.locator("..").boundingBox())!;
    expect(choice.x).toBeGreaterThanOrEqual(outer.x);
    expect(choice.x+choice.width).toBeLessThanOrEqual(outer.x+outer.width);
    await last.press("ArrowRight");
    await expect(page.getByRole("radio",{name:"Picture 1",exact:true})).toBeChecked();
  }
  for (const image of await options.locator("img").all()) await expect(image).toHaveAttribute("src", /\?static=1$/);
  await expect(page.getByRole("button", { name: "Show others" })).toHaveCount(0);
  await expect(options).toHaveCount(16);
  await expect(page.locator("[data-account-chip]")).toContainText("Google");
  await expect(page.locator("[data-account-chip]")).toContainText("preview@example.com");
  await expect(name).toHaveValue("Ada Lovelace");
  await name.focus();
  await page.keyboard.press("Tab"); // the picked picture
  await expect(page.getByRole("radio", { name: "Picture 1", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Picture 2" })).toBeChecked();
  await expect(selected).toHaveAttribute("src", "/avatar/" + await page.getByRole("radio", { name: "Picture 2" }).getAttribute("value"));
  await expect(page.locator("label:has(input:checked)")).toHaveCSS("outline-style", "solid");
  await expect(page.locator("label:has(input:checked) [data-avatar-selected]")).toHaveCount(1);
  // Interests share the first page with name and picture (D-276), then Continue.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Motion" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Motion" })).toHaveAttribute("aria-pressed", "true");
  for (const topic of ["Typography", "Components", "Colour", "Layout"]) await page.getByRole("button", { name: topic, exact: true }).click();
  await expect(page.getByText("Choose up to 5. Your chosen topics become starter tags.")).toBeVisible();
  await expect(page.getByText(/\d\/5 selected/)).toHaveCount(0);
  await expect(page.locator('button[aria-pressed="true"]')).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Icons", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Motion", exact: true }).click();
  await expect(page.getByRole("button", { name: "Icons", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Icons", exact: true }).click();
  await name.evaluate(input => input.blur());
  await expect.poll(() => page.getByRole("button", { name: "Motion", exact: true }).evaluate(button => getComputedStyle(button).borderColor)).toBe(await name.evaluate(input => getComputedStyle(input).borderColor));
  await expect(page.getByRole("button", { name: "Open Pandora" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open Pandora" })).toHaveAttribute("data-variant", "brand");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/onboarding-layout-${width}.png`, fullPage: true });
});

test("Open Pandora shows the existing full-screen loader and recovers from save failures", async ({ page }) => {
  let releaseProfile!: () => void;
  let releaseSetup!: () => void;
  const profileGate = new Promise<void>(resolve => { releaseProfile = resolve; });
  const setupGate = new Promise<void>(resolve => { releaseSetup = resolve; });
  let attempts = 0;
  let setupStarted = false;
  await page.route("**/tokens/welcome", async route => {
    const id = route.request().headers()["next-action"];
    if (!id) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const action = manifest.node[id]?.exportedName;
    if (action !== "saveProfile" && action !== "finishOnboarding") return route.continue();
    let result = {};
    if (action === "saveProfile" && ++attempts === 1) {
      await profileGate;
      result = { error: "Couldn't save that. Try again." };
    }
    if (action === "finishOnboarding") { setupStarted = true; await setupGate; }
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tokens/welcome");
  await page.getByLabel("What should we call you?").fill("Ada Example");
  await page.getByRole("button", { name: "Motion", exact: true }).click();
  await page.getByRole("button", { name: "Open Pandora", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Setting up your workspace…");
  await expect(page.locator(".workspace-loader-bar")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Open Pandora", exact: true })).toHaveCount(0);
  await page.screenshot({ path: "test-results/onboarding-workspace-loader.png" });
  releaseProfile();
  await expect(page.getByLabel("What should we call you?")).toHaveValue("Ada Example");
  await expect(page.getByRole("button", { name: "Motion", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".workspace-loader-bar")).toHaveCount(0);
  await expect(page.locator('form [role="status"]')).toHaveText("Couldn't save that. Try again.");
  await page.getByRole("button", { name: "Open Pandora", exact: true }).click();
  await expect.poll(() => setupStarted).toBe(true);
  await expect(page.locator(".workspace-loader-bar")).toHaveCount(1);
  releaseSetup();
  await expect(page).toHaveURL(/\/tokens$/);
  await expect(page.getByRole("region", { name: "Workspace preview", exact: true })).toBeVisible();
});
