import { readFileSync } from "node:fs";
import { expect, test, type Locator } from "@playwright/test";

async function closeInTitleRow(dialog: Locator) {
  const title = (await dialog.getByRole("heading").first().boundingBox())!;
  const close = dialog.getByRole("button", { name: "Close", exact: true });
  const box = (await close.boundingBox())!;
  expect(Math.abs(title.y + title.height / 2 - box.y - box.height / 2)).toBeLessThan(2);
  await expect(close).toHaveCSS("border-radius", "8px");
  await expect(close).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await expect(close).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
}

for (const width of [390, 1280]) test(`editable profile and polished utility panels at ${width}px`, async ({ page }) => {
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
  await expect(identity.locator("img")).toHaveAttribute("src", "/avatar/voxel-art/preview");
  await expect(page.getByRole("meter", { name: "AI uses remaining" }).locator("div")).toHaveCSS("background-image", /linear-gradient/);
  await expect(page.getByRole("menuitem", { name: "Profile", exact: true })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Edit profile", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Profile", exact: true });
  await closeInTitleRow(editor);
  await editor.getByLabel("Display name", { exact: true }).fill("Ada Example");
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
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await closeInTitleRow(settings);
  await expect(settings.getByRole("meter", { name: "Pandora AI remaining usage" })).toHaveAttribute("aria-valuenow", "57");
  await expect(settings.getByText("57 of 60 uses left today", { exact: true })).toBeVisible();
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
      await expect(button).toHaveCSS("justify-content", "center");
      await expect(button).toHaveCSS("border-radius", "8px");
      await expect(button.locator("svg")).toHaveCount(1);
    }
    else await expect(dialog.getByRole("button", { name: "Send feedback", exact: true })).toHaveCSS("border-radius", "8px");
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  }
});

test("required auth fields show glass toasts and keep native validation blocking submission", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname === "/login") posts.push(request.url()); });
  await page.goto("/login");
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
  await expect(heart).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(heart).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await heart.hover();
  await expect(heart).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await heart.click();
  await page.mouse.move(0, 0);
  await expect(heart).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});
