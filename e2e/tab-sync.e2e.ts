import {expect,test,type Page,type BrowserContext} from "@playwright/test";
import {readFileSync} from "node:fs";

async function mockActions(context:BrowserContext, pending?:"addWithAi"|"smartSearch"|"previewLink") {
  let release: (()=>void)|undefined;
  let stopped=false;
  const calls:string[]=[];
  await context.route("**/api/workspace-operation*",async route=>{
    if(route.request().method()==="POST"){
      stopped=true;
      await route.fulfill({json:{charged:false}});
      release?.();
    } else await route.fulfill({json:{operations:[]}});
  });
  await context.route("**/tokens/workspace*",async route=>{
    const id=route.request().headers()["next-action"];
    if(!id)return route.continue();
    const manifest=JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json","utf8"));
    const name=manifest.node[id]?.exportedName;
    calls.push(name);
    let result:unknown={};
    if(name==="getAiStatus")result={connected:pending!=="previewLink",status:"ok"};
    else if(name===pending){
      if(!stopped)await new Promise<void>(resolve=>{release=resolve;});
      result={error:"Stopped.",cancelled:true};
    } else if(name==="tagPending")result={tagged:0,remaining:0};
    else if(name==="checkLinks")result={checked:0,dead:0,remaining:0};
    else if(name==="smartSearch")result={ids:["one"],reading:"Motion"};
    await route.fulfill({contentType:"text/x-component",body:`0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n`});
  });
  return calls;
}
const search=(page:Page)=>page.getByRole("searchbox",{name:"Search inspirations",exact:true});
const draft=(page:Page)=>page.getByLabel("Links, and what they are",{exact:true});

test("two tabs mirror drafts, searches, filters, late joins and graph camera without loops",async({context,page})=>{
  await mockActions(context);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/tokens/workspace");
  await expect(search(page)).toBeVisible();
  await search(page).fill("motion");
  const other=await context.newPage();
  await other.emulateMedia({reducedMotion:"reduce"});
  await other.goto("/tokens/workspace");
  await expect(search(other)).toHaveValue("motion");
  await search(other).fill("reference");
  await expect(search(page)).toHaveValue("reference");
  await search(page).press("Enter");
  await expect(other.getByRole("status",{name:"Search result position"})).toBeVisible();
  await search(other).fill("");
  await page.getByRole("button",{name:"Filters",exact:true}).click();
  await page.getByRole("switch",{name:"Tags",exact:true}).click();
  await expect(other.getByRole("switch",{name:"Tags",exact:true})).not.toBeChecked();
  await expect(other).toHaveURL(/tags=false/);
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Add new",exact:true}).click();
  await draft(page).fill("A shared draft");
  await expect(draft(other)).toHaveValue("A shared draft");
  await draft(other).fill("Edited in tab two");
  await expect(draft(page)).toHaveValue("Edited in tab two");
  await page.getByRole("button",{name:"Close",exact:true}).click();
  const surface=page.getByRole("region",{name:"Graph canvas"});
  const camera=(p:Page)=>p.getByRole("region",{name:"Graph canvas"}).evaluate(el=>Array.from(el.querySelectorAll("*")).map(n=>(n as HTMLElement&{__zoom?:{x:number;y:number;k:number}}).__zoom).find(Boolean));
  await expect(surface.locator("canvas")).toBeVisible();
  const before=await camera(page);
  const box=(await surface.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.wheel(0,-300);
  await expect.poll(async()=>Math.abs((await camera(page))!.k-before!.k)).toBeGreaterThan(0.05);
  await expect.poll(async()=>{
    const a=await camera(page),b=await camera(other);
    return a&&b?Math.abs(a.k-b.k):100;
  }).toBeLessThan(0.01);
  const a=await camera(page);
  await expect.poll(async()=>{const b=await camera(other);return a&&b?Math.hypot(a.x-b.x,a.y-b.y):100;}).toBeLessThan(3);
  let refreshes=0;
  other.on("request",request=>{if(request.headers().rsc==="1")refreshes++;});
  await page.evaluate(()=>window.dispatchEvent(new Event("pandora:workspace-changed")));
  await expect.poll(()=>refreshes).toBeGreaterThan(0);
  await page.screenshot({path:"test-results/tab-sync.png"});
});

for(const pending of ["addWithAi","previewLink","smartSearch"] as const) test(`${pending}: Stop reaches the server while the action is pending and unlocks both tabs`,async({context,page})=>{
  const calls=await mockActions(context,pending);
  await page.goto("/tokens/workspace");
  const other=await context.newPage();await other.goto("/tokens/workspace");
  await expect(search(other)).toBeVisible();
  if(pending==="smartSearch"){
    await search(page).fill("dark landing pages");
    await search(page).press("Enter");
  }else{
    await page.getByRole("button",{name:"Add new",exact:true}).click();
    await expect.poll(()=>calls.filter(n=>n==="getAiStatus").length).toBeGreaterThan(2);
    await draft(page).fill("https://example.com/new");
    await page.getByRole("button",{name:"Add",exact:true}).click();
    await expect(draft(other)).toBeDisabled();
    const status = page.locator('.workspace-composer-view [role="status"]');
    await expect(status).toHaveClass("sr-only");
    expect((await status.boundingBox())!.width).toBeLessThanOrEqual(1);
    await expect(page.locator('.workspace-dock-shell [data-mesh-field]')).toHaveCount(1);
  }
  const label=pending==="smartSearch"?"Stop search":"Stop Add";
  await expect(other.getByRole("button",{name:label,exact:true})).toBeVisible();
  await expect.poll(()=>calls.filter(n=>n===pending).length).toBe(1);
  if(pending==="smartSearch")await page.screenshot({path:"test-results/stop-search.png"});
  await other.getByRole("button",{name:label,exact:true}).focus();
  await expect(other.getByRole("button",{name:label,exact:true})).toBeFocused();
  await other.getByRole("button",{name:label,exact:true}).click();
  await expect(page.getByRole("button",{name:label,exact:true})).toHaveCount(0);
  await expect(other.getByRole("button",{name:label,exact:true})).toHaveCount(0);
  expect(calls.filter(n=>n===pending)).toHaveLength(1);
  if(pending!=="smartSearch")await expect(draft(page)).toBeEnabled();
});

test("switching between Graph and Grid holds with several tabs open",async({context,page})=>{
  await mockActions(context);
  const others=[await context.newPage(),await context.newPage()];
  const tabs=[page,...others];
  for(const tab of tabs){await tab.goto("/tokens/workspace?sample=1");await expect(tab.getByRole("radio",{name:"Graph"})).toBeChecked();}
  for(const name of ["Grid","Graph","Grid","Graph"]) {
    await page.getByRole("radio",{name}).click();
    // A tab still catching up must not send its old view back, even while it refreshes.
    await Promise.all(others.map(tab=>tab.evaluate(()=>{window.dispatchEvent(new Event("focus"));})));
    await page.waitForTimeout(1500);
    for(const tab of tabs)await expect(tab.getByRole("radio",{name})).toBeChecked();
    for(const tab of tabs)expect(new URL(tab.url()).searchParams.get("layout")).toBe(name==="Grid"?"grid":null);
  }
});
