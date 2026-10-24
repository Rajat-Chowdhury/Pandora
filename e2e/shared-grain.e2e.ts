import {expect,test} from "@playwright/test";

for(const path of ["/tokens/welcome","/tokens/error","/missing-grain-preview","/login","/tokens/glow","/tokens#workspace"])test(`approved grain reaches ${path}`,async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(path);
  const texture=page.locator(".workspace-aura .gradient-grain").first();
  await expect(texture).toBeAttached();
  await expect(texture).toHaveCSS("opacity","0.2");
  await expect(texture).toHaveCSS("background-size","200px auto");
  await expect(texture).toHaveCSS("pointer-events","none");
  await expect(texture).toHaveCSS("animation-name","none");
});

test("aurora, mesh cards and hover glows share the approved preset without doubled texture",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  const sky=page.locator(".landing-sky > .landing-grain");
  await expect(sky).toHaveCSS("opacity","0.2");
  await expect(sky).toHaveCSS("background-size","200px auto");
  const card=page.locator(".landing-cards > .card-glow").first();
  await card.hover();
  const hover=await card.evaluate(el=>{const s=getComputedStyle(el,"::before");return {image:s.backgroundImage,size:s.backgroundSize,opacity:s.opacity};});
  expect(hover.image).toContain("hover-grain.svg");
  expect(hover.size).toContain("200px");
  expect(Number(hover.opacity)).toBeGreaterThan(0);
  const mesh=page.locator(".landing-card-art-tags .landing-tile-mesh").first();
  await mesh.scrollIntoViewIfNeeded();
  await expect(mesh.locator(".gradient-grain")).toHaveCount(1);
  await expect(mesh.locator(".gradient-grain")).toHaveCSS("opacity","0.2");
  await page.locator(".landing-cards").screenshot({path:"test-results/shared-grain-cards.png"});
});
