import {expect,test} from "@playwright/test";

for(const reduced of [true,false])test(`landing shaders survive Privacy navigation and context restoration (${reduced?"still":"animated"})`,async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.emulateMedia({reducedMotion:reduced?"reduce":"no-preference"});
  await page.goto("/");
  for(let round=0;round<3;round++){
    await expect(page.locator('.landing-sky-canvas[data-shader="ready"] canvas')).toHaveCount(2);
    await page.getByRole("link",{name:"Privacy policy",exact:true}).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await page.goBack();
    await expect(page.getByRole("heading",{level:1})).toBeVisible();
  }
  const surface=page.locator(".landing-sky .landing-sky-canvas");
  await expect(surface).toHaveAttribute("data-shader","ready");
  const canvas=surface.locator("canvas");
  const extension=await canvas.evaluate(el=>!!(el as HTMLCanvasElement).getContext("webgl2")?.getExtension("WEBGL_lose_context"));
  expect(extension).toBe(true);
  await canvas.evaluate(el=>{
    const extension=(el as HTMLCanvasElement).getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    Object.assign(el,{restoreForTest:()=>extension.restoreContext()});extension.loseContext();
  });
  await expect(surface).toHaveAttribute("data-shader","fallback");
  await expect(canvas).toHaveCSS("visibility","hidden");
  await expect(surface).not.toHaveCSS("background-image","none");
  await canvas.evaluate(el=>(el as HTMLCanvasElement & {restoreForTest:()=>void}).restoreForTest());
  await expect(surface).toHaveAttribute("data-shader","ready");
  await expect(surface.locator("canvas")).toHaveCount(1);
  await expect(surface.locator("canvas")).toHaveCSS("visibility","visible");
  expect(errors).toEqual([]);
  await expect(page.locator(".landing-demo canvas")).toBeVisible();
  await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:`test-results/landing-restored-grain-${reduced?"still":"animated"}.png`});
});

for(const width of [390,1280])test(`AI navigation and static grain at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  const nav=page.getByRole("navigation",{name:width<900?"Mobile sections":"Sections",exact:true});
  if(width<900)await page.getByRole("button",{name:"Open navigation"}).click();
  await nav.getByRole("link",{name:"AI included",exact:true}).click();
  await expect(page).toHaveURL(/#ai-usage$/);
  await expect.poll(()=>page.locator("#ai-usage").evaluate(el=>Math.abs(el.getBoundingClientRect().top-64))).toBeLessThan(2);
  const grain=page.locator("#ai-usage .landing-grain").first();
  await expect(grain).toBeVisible();
  await expect(grain).toHaveCSS("pointer-events","none");
  await expect(grain).toHaveCSS("animation-name","none");
  expect(await grain.evaluate(el=>getComputedStyle(el).backgroundImage)).toContain("landing-grain.svg");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("footer survives all legal-page returns and its canvas context remains reusable",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  const bubble=page.locator(".landing-bubble");
  for(const name of ["Privacy policy","Terms","Sitemap","Privacy policy"]){
    await bubble.scrollIntoViewIfNeeded();
    await expect(bubble).toHaveAttribute("data-bubble-ready","true");
    await expect(bubble.locator("canvas")).toHaveAttribute("data-frame",/\d+/);
    expect(await bubble.locator("canvas").evaluate(el=>(el as HTMLCanvasElement).getContext("webgl2")!.isContextLost())).toBe(false);
    await page.getByRole("link",{name,exact:true}).click();
    await expect(page.locator("footer.landing-footer")).toBeHidden();
    await page.goBack();
  }
  await bubble.scrollIntoViewIfNeeded();
  await expect(bubble).toHaveAttribute("data-bubble-ready","true");
  expect(await bubble.locator("canvas").evaluate(el=>(el as HTMLCanvasElement).getContext("webgl2")!.isContextLost())).toBe(false);
  await bubble.screenshot({path:"test-results/footer-return.png"});
});

test("hero reveals its settled graph without a second camera flight",async({page})=>{
  await page.addInitScript(()=>{new MutationObserver(()=>{if(document.querySelector(".landing-demo-canvas [role=status]"))document.documentElement.dataset.demoLoader="seen";}).observe(document,{subtree:true,childList:true});});
  await page.goto("/");
  const graph=page.locator(".landing-demo-canvas > .absolute:has(canvas)");
  await expect(graph).toHaveCSS("opacity","1",{timeout:15000});
  const canvas=graph.locator("canvas");
  const before=await canvas.screenshot();
  await page.waitForTimeout(700);
  expect((await canvas.screenshot()).equals(before)).toBe(true);
  await expect(page.locator("html")).not.toHaveAttribute("data-demo-loader","seen");
  await canvas.screenshot({path:"test-results/static-demo-nodes.png"});
});
