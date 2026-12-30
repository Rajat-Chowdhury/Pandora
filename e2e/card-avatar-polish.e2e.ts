import { expect, test } from "@playwright/test";

test("phone avatars swipe with a hidden scrollbar and retain keyboard selection", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("http://localhost:3100/tokens/welcome");
  const grid = page.locator(".profile-avatar-grid");
  await grid.scrollIntoViewIfNeeded();
  await expect(grid.locator("img")).toHaveCount(16);
  await expect(grid).toHaveCSS("scrollbar-width","none");
  expect((await grid.boundingBox())!.height).toBeLessThan(85);
  const completeChoices=()=>grid.evaluate(el=>{
    const frame=el.getBoundingClientRect();
    return [...el.querySelectorAll("label")].map(label=>label.getBoundingClientRect()).filter(r=>r.right>frame.left+4&&r.left<frame.right-4).every(r=>r.left>=frame.left+3&&r.right<=frame.right-3);
  });
  expect(await completeChoices()).toBe(true);
  const frame = (await grid.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: frame.x + frame.width - 20, y: frame.y + 28 }] });
  for (let x = frame.width - 40; x >= 30; x -= 20) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: frame.x + x, y: frame.y + 28 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => grid.evaluate(el => el.scrollLeft)).toBeGreaterThan(50);
  await page.getByRole("radio", { name: "Picture 1", exact: true }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Picture 16", exact: true })).toBeChecked();
  const selected=await page.getByRole("radio",{name:"Picture 16",exact:true}).locator("..").boundingBox();
  const strip=(await grid.boundingBox())!;
  expect(selected!.x).toBeGreaterThanOrEqual(strip.x);
  expect(selected!.x+selected!.width).toBeLessThanOrEqual(strip.x+strip.width);
  await expect(page.getByRole("button", { name: "Open Pandora", exact: true })).toBeInViewport();
  await page.screenshot({ path: "test-results/avatar-strip-phone.png" });
  await context.close();
});

test("touching card content lights its glow at the contact point and clears on release/cancel", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("http://localhost:3100/");
  const card = page.locator(".landing-bento > article").first();
  await card.scrollIntoViewIfNeeded();
  await card.getByRole("heading").tap();
  await expect(card).toHaveAttribute("data-pressed-glow", "");
  await expect.poll(() => card.evaluate(el => Number(getComputedStyle(el, "::after").opacity))).toBe(0.42);
  expect(await card.evaluate(el => parseFloat((el as HTMLElement).style.getPropertyValue("--pointer-x")))).toBeGreaterThan(0);
  await page.screenshot({ path: "test-results/card-touch-glow.png" });
  await expect(card).not.toHaveAttribute("data-pressed-glow");
  await expect.poll(() => card.evaluate(el => Number(getComputedStyle(el, "::after").opacity))).toBe(0);
  await card.dispatchEvent("pointerdown", { pointerType: "pen", pointerId: 42, clientX: 100, clientY: 100 });
  await expect(card).toHaveAttribute("data-pressed-glow", "");
  await card.dispatchEvent("pointercancel", { pointerType: "pen", pointerId: 42 });
  await expect(card).not.toHaveAttribute("data-pressed-glow");
  await context.close();
});

