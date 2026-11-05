import {expect,test} from "@playwright/test";
import {readFileSync} from "node:fs";

for(const failed of [false,true])test(`sign-out shows progress then ${failed?"recovers from network failure":"follows the action redirect"}`,async({page})=>{
  let stop:(()=>void)|undefined;
  await page.route("**/tokens/workspace*",async route=>{
    const id=route.request().headers()["next-action"];
    if(!id)return route.continue();
    const manifest=JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json","utf8"));
    const name=manifest.node[id]?.exportedName;
    if(name==="signOut"){
      await new Promise<void>(resolve=>{stop=resolve;});
      return failed?route.abort("failed"):route.fulfill({status:200,headers:{"x-action-redirect":"/;push","content-type":"text/plain"},body:""});
    }
    const result=name==="getAiStatus"?{connected:false,shared:null}:name==="tagPending"?{tagged:0,remaining:false}:{};
    await route.fulfill({contentType:"text/x-component",body:`0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n`});
  });
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/tokens/workspace?signout=1");
  await page.getByRole("button",{name:"Open profile menu"}).click();
  await page.getByRole("menuitem",{name:"Sign out",exact:true}).click();
  const modal=page.getByRole("dialog",{name:"Signing out…"});
  await expect(modal).toBeVisible();
  await expect(modal.locator('[data-loader="breathe"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(modal).toBeVisible();
  expect(await modal.locator('[data-loader="breathe"]').evaluate(el=>getComputedStyle(el).animationName)).toBe("none");
  await page.screenshot({path:"test-results/signing-out-modal.png"});
  await expect.poll(()=>!!stop).toBe(true);stop!();
  await expect(modal).toHaveCount(0);
  const message=page.getByText("Couldn't sign out. Check your connection and try again.");
  if(failed)await expect(message).toBeVisible();
  else {await expect(page).toHaveURL("/");await expect(message).toHaveCount(0);}
});

test("grain controls tune only the preview",async({page})=>{
  await page.goto("/tokens/grain");
  await expect(page.locator(".landing-tile-mesh canvas")).toBeVisible();
  const texture=page.locator(".landing-grain");
  await expect(texture).toHaveCSS("opacity","0.2");
  await page.getByRole("slider",{name:"Noise intensity"}).fill("35");
  await page.getByRole("slider",{name:"Grain size"}).fill("250");
  await expect(texture).toHaveCSS("opacity","0.35");
  await expect(texture).toHaveCSS("background-size","250px auto");
  await page.getByRole("button",{name:"Current landing setting"}).click();
  await expect(texture).toHaveCSS("opacity","0.2");
  await page.getByRole("button",{name:"Stronger preview"}).click();
  await expect(texture).toHaveCSS("opacity","0.22");
  await expect(page.locator(".landing-tile-mesh canvas")).toBeVisible();
  await page.screenshot({path:"test-results/grain-tuning.png"});
  await page.goto("/");
  const mesh=page.locator(".landing-card-art-tags .landing-tile-mesh").first();
  await mesh.scrollIntoViewIfNeeded();
  await expect(mesh.locator(".gradient-grain")).toHaveCSS("opacity","0.2");
});
