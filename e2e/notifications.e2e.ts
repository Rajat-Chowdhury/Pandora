import {expect,test} from "@playwright/test";

for(const width of [360,390,431,1280])for(const route of ["login","signup"])test(`OAuth failure uses a centered red bottom toast on ${route} at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(`/${route}?error=oauth`);
  const toast=page.locator(".auth-error-toast");
  await expect(toast).toHaveText("That sign-in didn't go through. Please choose your account and try again.");
  await expect(toast).toHaveCSS("border-radius","12px");
  await expect(page.locator(".auth-alert")).toHaveCount(0);
  expect(await toast.evaluate(el=>{
    const color=getComputedStyle(el).color;
    return getComputedStyle(el).borderTopColor===color && getComputedStyle(el.querySelector("[data-icon]")!).color===color;
  })).toBe(true);
  expect((await toast.boundingBox())!.y).toBeGreaterThan(400);
  const bounds=(await toast.boundingBox())!;
  expect(Math.abs(bounds.x+bounds.width/2-width/2)).toBeLessThan(1);
  await expect(page.getByRole("button",{name:/Google/})).toBeEnabled();
  await page.screenshot({path:`test-results/oauth-toast-${route}-${width}.png`});
  await page.goto(`/${route}`);
  await expect(page.locator(".auth-error-toast")).toHaveCount(0);
});

for(const width of [360,390,1280])test(`toast stays 12px above a resizing toolbar at ${width}px`,async({page,context})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:"reduce"});
  await context.route("**/api/workspace-sync",route=>route.fulfill({json:{version:"1"}}));
  await context.route("**/api/workspace-operation*",route=>route.fulfill({json:{operations:[]}}));
  await context.route("**/tokens/workspace*",route=>route.request().headers()["next-action"]?route.fulfill({contentType:"text/x-component",body:'0:{"a":"$@1","f":"","b":"development"}\n1:{}\n'}):route.continue());
  await page.goto("/tokens/workspace");
  for(const name of ["Add new","Filters"]){
    const button=page.getByRole("button",{name,exact:true});
    await button.hover();
    await expect(button).not.toHaveAttribute("title");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  }
  await page.getByRole("button",{name:"Reset view",exact:true}).hover();
  await page.waitForTimeout(500);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(page.getByRole("tooltip")).toHaveText("Fit all nodes, or the current search and filter matches",{timeout:1500});
  await page.mouse.move(0,0,{steps:5});
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await page.getByRole("searchbox",{name:"Search inspirations",exact:true}).fill("Motion");
  await page.getByRole("searchbox",{name:"Search inspirations",exact:true}).press("Enter");
  const card=page.locator(".reference-card").filter({hasText:"Motion reference"});
  await card.getByRole("button",{name:"Options for Motion reference"}).click();
  await page.getByRole("menuitem",{name:"Delete",exact:true}).click();
  const toast=page.locator("[data-sonner-toast]").first(),shell=page.locator(".workspace-dock-shell");
  const gap=async()=>{const a=(await toast.boundingBox())!,b=(await shell.boundingBox())!;return b.y-a.y-a.height;};
  await expect.poll(gap).toBeCloseTo(12,0);
  await page.getByRole("searchbox",{name:"Search inspirations",exact:true}).fill("A long search\nwith a second line\nand a third line");
  await expect.poll(gap).toBeCloseTo(12,0);
  await toast.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(page.getByText("Link restored",{exact:true})).toBeVisible();
  await expect(toast.locator("[data-icon] .lucide-rotate-ccw")).toBeVisible();
  expect((await toast.boundingBox())!.width).toBeLessThan(200);
  const restoredBounds=(await toast.boundingBox())!;
  expect(Math.abs(restoredBounds.x+restoredBounds.width/2-width/2)).toBeLessThan(1);
  await expect.poll(gap).toBeCloseTo(12,0);
  await page.screenshot({path:`test-results/notification-gap-${width}.png`});
});
