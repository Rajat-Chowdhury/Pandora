import {expect,test} from "@playwright/test";

test("404 is flat Display 60 type and does not react to the pointer",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/glass-digit-check");
  await page.evaluate(()=>document.fonts.ready);
  const glass=page.locator(".error-code-glass");
  await expect(glass).toHaveText("404");
  expect(await glass.evaluate(el=>getComputedStyle(el).fontFamily)).toContain("Inter");
  await expect(glass).toHaveCSS("font-weight","400");
  await expect(glass).toHaveCSS("-webkit-text-stroke-width","0px");
  await expect(glass.locator("canvas")).toHaveCount(0);
  await expect.poll(()=>page.locator(".error-screen").evaluate(el=>el.style.getPropertyValue("--error-edge-0"))).not.toBe("");
  const before=await glass.screenshot();
  await page.mouse.move(80,80);
  expect((await glass.screenshot()).equals(before)).toBe(true);
  await page.screenshot({path:"test-results/flat-glass-404.png"});
});

test("the nested-tags light spill has the approved texture even without hovering",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/#features");
  const card=page.locator(".landing-tile-nest");
  await card.scrollIntoViewIfNeeded();
  await page.mouse.move(0,0);
  expect(await card.evaluate(el=>getComputedStyle(el).backgroundImage)).toContain("hover-grain.svg");
  expect(await card.evaluate(el=>getComputedStyle(el).backgroundSize)).toContain("200px");
  expect(await card.evaluate(el=>getComputedStyle(el,"::before").backgroundImage)).not.toContain("hover-grain.svg");
});

test("404 edge light follows the mesh and freezes with reduced motion",async({page})=>{
  await page.goto("/edge-light-check");
  const screen=page.locator(".error-screen");
  const light=()=>screen.evaluate(el=>el.style.getPropertyValue("--error-edge-0"));
  await expect.poll(light).not.toBe("");
  const initial=await light();
  await expect.poll(light,{timeout:10000}).not.toBe(initial);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.waitForTimeout(400);
  const frozen=await light();
  await page.waitForTimeout(500);
  expect(await light()).toBe(frozen);
  await page.screenshot({path:"test-results/404-edge-glow.png"});
});
