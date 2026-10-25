import { readFileSync } from "node:fs";
import { expect, test, type Locator } from "@playwright/test";

async function closeInTitleRow(dialog: Locator) {
  const close = dialog.getByRole("button", { name: "Close", exact: true });
  // Read both rectangles in one frame while asynchronous Settings content can resize the dialog.
  expect(await dialog.evaluate(element => {
    const title = element.querySelector('[data-slot="dialog-title"]')!.getBoundingClientRect();
    const close = element.querySelector('button[aria-label="Close"]')!.getBoundingClientRect();
    return Math.abs(title.y + title.height / 2 - close.y - close.height / 2);
  })).toBeLessThan(2);
  await expect(close).toHaveCSS("border-radius", "8px");
  await expect(close).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await expect(close).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
}

for (const width of [360, 390, 559, 560, 1280]) test(`editable profile and polished utility panels at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let saved: unknown[] | undefined;
  await page.route("**/tokens", async route => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    let result: unknown;
    if (name === "getAiStatus") result = { connected: true, status: "ok", shared: { used: 3, limit: 60 }, connections: [{ provider: "openrouter", model: "sample-model", status: "ok", keyHint: "demo", lastError: null, checkedAt: null }] };
    else if (name === "updateProfile") { saved = JSON.parse(route.request().postData() || "[]"); result = {}; }
    else return route.continue();
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  await page.goto("/tokens#workspace");
  const profile = page.getByRole("button", { name: "Open profile menu", exact: true });
  const inset = await profile.evaluate(button => {
    const outer = button.getBoundingClientRect(), avatar = button.firstElementChild!.getBoundingClientRect();
    return [avatar.left - outer.left, avatar.top - outer.top, outer.bottom - avatar.bottom];
  });
  expect(Math.max(...inset) - Math.min(...inset)).toBeLessThan(1);
  await profile.click();
  const identity = page.getByRole("menuitem", { name: "Edit profile", exact: true });
  for (const side of ["top", "right", "bottom", "left"]) await expect(identity).toHaveCSS(`border-${side}-width`, "1px");
  await expect(identity).toHaveCSS("backdrop-filter", /blur\(20px\)/);
  await expect(identity.locator("img")).toHaveAttribute("src", "/avatar/gaze/sprout");
  await expect(page.getByRole("menu").getByText("sample-model", { exact: true })).toBeVisible();
  await expect(page.getByRole("menu").getByRole("meter")).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Profile", exact: true })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Edit profile", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Profile", exact: true });
  await closeInTitleRow(editor);
  await expect(editor.locator("[data-account-chip]")).toContainText("Google");
  await expect(editor.locator("[data-account-chip]")).toContainText("preview@example.com");
  const sectionGaps = await editor.locator('[data-popup-body]').evaluate(body => {
    const sections = Array.from(body.children).map(child => child.getBoundingClientRect());
    return sections.slice(1).map((section, i) => section.top - sections[i].bottom);
  });
  expect(sectionGaps).toHaveLength(4); // Includes the explicit community-discovery preference.
  for (const gap of sectionGaps) expect(gap).toBeGreaterThanOrEqual(39);
  for (const name of ["Cancel", "Save changes"]) {
    await expect(editor.getByRole("button", { name, exact: true })).toHaveCSS("border-radius", "8px");
    await expect(editor.getByRole("button", { name, exact: true })).toHaveCSS("background-image", "none");
  }
  await expect(editor.getByText("Choose up to 5. Changing your interests keeps all your saved links and tags.", { exact: true })).toBeVisible();
  if(width<560){
    const grid=editor.locator(".profile-avatar-grid"),body=editor.locator("[data-popup-body]");
    await expect(grid).toHaveCSS("scrollbar-width","none");
    const gridBounds=(await grid.boundingBox())!,bodyBounds=(await body.boundingBox())!;
    expect(Math.abs(gridBounds.x-bodyBounds.x)).toBeLessThan(1);
    expect(Math.abs(gridBounds.x+gridBounds.width-bodyBounds.x-bodyBounds.width)).toBeLessThan(1);
    expect(await body.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  const selectedPortrait = editor.getByRole("img", { name: "Selected profile picture", exact: true });
  await expect(editor.getByRole("button", { name: "Show others", exact: true })).toHaveCount(0);
  await expect(editor.getByRole("radio")).toHaveCount(16);
  if(width<560){
    const strip=editor.locator(".profile-avatar-grid"),last=editor.getByRole("radio",{name:"Picture 16",exact:true});
    expect(await strip.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
    await last.locator("..").click();
    await expect(last).toBeChecked();
    expect(await strip.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
    const outer=(await strip.boundingBox())!,choice=(await last.locator("..").boundingBox())!;
    expect(choice.x).toBeGreaterThanOrEqual(outer.x);
    expect(choice.x+choice.width).toBeLessThanOrEqual(outer.x+outer.width);
    await last.press("ArrowRight");
    await expect(editor.getByRole("radio",{name:"Picture 1",exact:true})).toBeChecked();
  }
  for (const option of await editor.locator('label:has(input[name="avatar"])').all()) expect((await option.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  expect((await selectedPortrait.boundingBox())!.width).toBeGreaterThanOrEqual(width < 640 ? 128 : 160);
  expect((await selectedPortrait.boundingBox())!.y).toBeLessThan((await editor.getByLabel("What should we call you?", { exact: true }).boundingBox())!.y);
  await editor.screenshot({ path: `test-results/profile-onboarding-${width}.png` });
  await editor.getByLabel("What should we call you?", { exact: true }).fill("Ada Example");
  await editor.getByRole("radio", { name: "Picture 2", exact: true }).locator("..").click();
  await expect(editor.getByRole("radio", { name: "Picture 2", exact: true })).toBeChecked();
  const avatar = await editor.getByRole("radio", { name: "Picture 2", exact: true }).getAttribute("value");
  await editor.getByRole("button", { name: "Motion", exact: true }).click();
  await editor.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(editor).toBeHidden();
  expect(saved).toEqual(["Ada Example", avatar, ["motion"]]);
  await expect(page.getByText("Profile updated.", { exact: true })).toBeVisible();
  await expect(profile).toBeFocused();

  await profile.click();
  await page.getByRole("menuitem", { name: "Edit profile", exact: true }).click();
  await editor.getByLabel("What should we call you?", { exact: true }).fill("Discard this edit");
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(profile).toBeFocused();
  expect(saved).toEqual(["Ada Example", avatar, ["motion"]]);

  await profile.click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await closeInTitleRow(settings);
  await expect(settings.getByRole("meter", { name: "Pandora AI remaining usage" })).toHaveAttribute("aria-valuenow", "57");
  await expect(settings.getByText("57 of 60 uses left today", { exact: true })).toBeVisible();
  await expect(settings.locator("details")).toHaveAttribute("open", "");
  await expect(settings.getByRole("button", { name: "Test OpenRouter" })).toBeVisible();
  const removeProvider=settings.getByRole("button",{name:"Remove OpenRouter",exact:true});
  await removeProvider.hover();
  await expect(removeProvider).not.toHaveAttribute("title");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await settings.locator("summary").click();
  await expect(settings.locator("details")).not.toHaveAttribute("open");
  await expect(settings.getByText(/Motion follows your device/)).toHaveCount(0);
  const gaps = await settings.locator("summary").evaluate(summary => {
    const section = summary.closest("section")!;
    return [section.getBoundingClientRect().bottom - summary.getBoundingClientRect().bottom, section.querySelector("h3")!.getBoundingClientRect().top - section.getBoundingClientRect().top];
  });
  expect(Math.abs(gaps[0] - gaps[1])).toBeLessThan(1);
  await expect(settings.getByRole("button", { name: "Test OpenRouter" })).toBeHidden();
  await settings.locator("summary").click();
  await expect(settings.locator("summary svg")).toHaveCSS("rotate", "90deg");
  for (const name of ["Add new", "Test OpenRouter", "Remove OpenRouter"]) await expect(settings.getByRole("button", { name, exact: true })).toHaveCSS("border-radius", "8px");
  await settings.screenshot({ path: `test-results/settings-polish-${width}.png` });
  await settings.getByRole("button", { name: "Close", exact: true }).click();

  for (const [item, title] of [["Export graph", "Export graph"], ["Feedback", "Feedback"]]) {
    await profile.click();
    await page.getByRole("menuitem", { name: item, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: title, exact: true });
    await closeInTitleRow(dialog);
    if (item === "Export graph") for (const name of ["JSON", "CSV", "Markdown"]) {
      const button = dialog.getByRole("button", { name, exact: true });
      await expect(button).toHaveCSS("justify-content", "flex-start");
      await expect(button).toHaveAccessibleDescription(name === "JSON" ? "Best for backups · full metadata" : name === "CSV" ? "Best for spreadsheets" : "Best for notes");
      await expect(button).toHaveCSS("border-radius", "8px");
      await expect(button.locator("svg")).toHaveCount(1);
      await expect(dialog.getByText("Not included: thumbnail files or account secrets.", { exact: true })).toBeVisible();
      await dialog.screenshot({ path: `test-results/export-options-${width}.png` });
    }
    else await expect(dialog.getByRole("button", { name: "Send feedback", exact: true })).toHaveCSS("border-radius", "8px");
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  }
});

test("required auth fields show glass toasts and keep native validation blocking submission", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname === "/login") posts.push(request.url()); });
  await page.goto("/tokens/auth");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const toast = page.locator('[data-sonner-toast][data-type="error"]');
  await expect(toast).toHaveText("Enter your email.");
  await expect(toast).toHaveCSS("backdrop-filter", /blur\(20px\)/);
  await expect(page.getByLabel("Email", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("aria-invalid", "true");
  const email = page.getByLabel("Email", { exact: true });
  await expect(email).toHaveCSS("border-radius", "999px");
  await expect(email).toHaveAccessibleDescription("Enter your email.");
  await expect.poll(() => email.evaluate(input => getComputedStyle(input).borderColor === getComputedStyle(document.querySelector('label[for="email"]')!).color)).toBe(true);
  await expect(email).toHaveCSS("box-shadow", /3px/);
  await page.getByLabel("Email", { exact: true }).fill("ada@example.test");
  await expect(page.locator("#email-error")).toHaveCount(0);
  await expect(email).not.toHaveAttribute("aria-invalid");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(toast).toHaveText("Enter your password.");
  expect(posts).toEqual([]);
});

test("like buttons stay ghost when selected and gain only a subtle hover background", async ({ page }) => {
  await page.goto("/");
  const heart = page.locator("#how-favourite [data-favorite-toggle]");
  await heart.scrollIntoViewIfNeeded();
  await heart.hover();
  await expect(heart).not.toHaveAttribute("title");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(heart).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(heart).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await heart.hover();
  await expect(heart).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await heart.click();
  await page.mouse.move(0, 0);
  await expect(heart).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});
