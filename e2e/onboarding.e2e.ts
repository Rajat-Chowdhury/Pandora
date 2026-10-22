import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

for (const width of [390, 1280]) test(`unfinished onboarding can return home and reopen signup at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.goto("/tokens/welcome");
  const home = page.getByRole("link", { name: "Pandora home", exact: true });
  await home.focus();
  await expect(home).toBeFocused();
  await expect(home).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
  await page.locator(".landing-header").getByRole("link", { name: "Get started", exact: true }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByRole("button", { name: "Continue with Google", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
});

// /tokens/welcome renders the first-run flow without an account (D-196); saving fails there by design.
for (const width of [390, 1280]) test(`onboarding is keyboard-reachable and calm under reduced motion at ${width}px`, async ({ page }) => {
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
  expect(portrait.width).toBeGreaterThanOrEqual(144);
  expect(portrait.y + portrait.height).toBeLessThan((await name.boundingBox())!.y);
  const options = page.locator('label:has(input[name="avatar"])');
  const optionBounds = await options.evaluateAll(labels => labels.map(label => ({ y: label.getBoundingClientRect().y, width: label.getBoundingClientRect().width })));
  expect(new Set(optionBounds.map(bounds => bounds.y)).size).toBe(2);
  expect(optionBounds.every(bounds => bounds.width === 56)).toBe(true);
  await expect(page.getByRole("button", { name: "Show others" })).toHaveCount(0);
  await expect(options).toHaveCount(8);
  for (const option of await options.all()) await expect(option).toBeInViewport();
  await expect(name).toHaveValue("Ada Lovelace");
  await name.focus();
  await page.keyboard.press("Tab"); // the picked picture
  await expect(page.getByRole("radio", { name: "Picture 1" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Picture 2" })).toBeChecked();
  await expect(selected).toHaveAttribute("src", "/avatar/" + await page.getByRole("radio", { name: "Picture 2" }).getAttribute("value"));
  await expect(page.locator("label:has(input:checked)")).toHaveCSS("outline-style", "solid");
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
