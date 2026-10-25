import {expect,test,type BrowserContext} from "@playwright/test";
import {readFileSync} from "node:fs";

async function actions(context:BrowserContext) {
  const calls:{name:string;args:unknown[]}[]=[];
  let release:(()=>void)|undefined;
  let pause="";
  await context.route("**/api/workspace-sync",route=>route.fulfill({json:{version:"1"}}));
  await context.route("**/api/workspace-operation*",route=>{
    if(route.request().method()==="POST")calls.push({name:"stop",args:[route.request().postDataJSON()]});
    return route.fulfill({json:route.request().method()==="POST"?{charged:false}:{operations:[]}});
  });
  await context.route("**/tokens/workspace*",async route=>{
    const id=route.request().headers()["next-action"];
    if(!id)return route.continue();
    const manifest=JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json","utf8"));
    const name=manifest.node[id]?.exportedName;
    calls.push({name,args:[]});
    if(name===pause)await new Promise<void>(resolve=>{release=resolve;});
    const result=name==="getAiStatus"?{connected:true,status:"ok"}:name==="tagPending"?{tagged:0,remaining:0}:name==="checkLinks"?{checked:0,dead:0,remaining:0}:name==="retagWithAi"?{tags:["motion/scroll"]}:name==="submitFeedback"?{ok:true}:name==="replayEdit"?{ok:true,state:"applied"}:{};
    await route.fulfill({contentType:"text/x-component",body:`0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n`});
  });
  return {calls,pause:(name:string)=>{pause=name;},release:()=>release?.()};
}

test("offline favourites survive reload, mirror to a second tab and replay after reconnect",async({page,context})=>{
  const server=await actions(context);
  await page.goto("/tokens/workspace");
  await page.getByRole("searchbox",{name:"Search inspirations",exact:true}).fill("Motion");
  await page.getByRole("searchbox",{name:"Search inspirations",exact:true}).press("Enter");
  const heart=page.getByRole("button",{name:"Add “Motion reference” to favourites",exact:true});
  await expect(heart).toBeVisible();
  await context.setOffline(true);
  await heart.click();
  await expect(page.getByRole("button",{name:"Remove “Motion reference” from favourites",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByText("Offline. Edits stay on this device.",{exact:true})).toBeVisible();
  await expect(page.locator("[data-sonner-toaster]")).toHaveCount(1);
  await expect(page.locator("[data-sonner-toaster]")).toHaveAttribute("data-y-position","bottom");
  expect(await page.locator("[data-sonner-toast]").count()).toBeGreaterThan(1);
  await expect(page.locator('.workspace-notice.fixed.top-20')).toHaveCount(0);
  await page.screenshot({path:"test-results/offline-bottom-stack.png"});
  // Reload the fixture once online while holding replay, then disconnect again.
  server.pause("replayEdit");
  await context.setOffline(false);
  await expect.poll(()=>server.calls.filter(call=>call.name==="replayEdit").length).toBeGreaterThan(0);
  const other=await context.newPage();
  await other.goto("/tokens/workspace");
  await expect(other.getByRole("button",{name:"Remove “Motion reference” from favourites",exact:true})).toHaveAttribute("aria-pressed","true");
  server.release();
  await expect.poll(()=>page.getByText(/waiting to sync/).count()).toBe(0);
});

test("retagging uses the breathing mark while pending",async({page,context})=>{
  const server=await actions(context);server.pause("retagWithAi");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/tokens/workspace");
  await page.getByRole("searchbox",{name:"Search inspirations",exact:true}).fill("Motion");
  await page.getByRole("searchbox",{name:"Search inspirations",exact:true}).press("Enter");
  const card=page.locator(".reference-card").filter({hasText:"Motion reference"});
  await card.getByRole("button",{name:"Options for Motion reference"}).click();
  await page.getByRole("menuitem",{name:"Retag with AI",exact:true}).click();
  await expect(card.getByRole("status")).toHaveText("Retagging, click to cancel");
  await expect(card.locator('[data-loader="breathe"]')).toBeVisible();
  await expect(card.locator('[data-loader="breathe"]')).toHaveCSS("width","16px");
  await expect(card.getByRole("button",{name:"Cancel retagging"})).toBeEnabled();
  await expect(card.getByRole("button",{name:"Cancel retagging"})).toHaveCSS("height","28px");
  expect(await card.locator('[data-loader="breathe"]').evaluate(el=>getComputedStyle(el).animationName)).toBe("none");
  await card.screenshot({path:"test-results/retag-cancel-preview.png"});
  server.release();
  await expect(card.getByRole("status")).toHaveCount(0);
});

for(const editing of [false,true])test(`retag can be cancelled from ${editing?"the editor":"the preview"} without accepting a late answer`,async({page,context})=>{
  const server=await actions(context);server.pause("retagWithAi");
  await page.goto("/tokens/workspace");
  const search=page.getByRole("searchbox",{name:"Search inspirations",exact:true});
  await search.fill("Motion");await search.press("Enter");
  const card=page.locator(".reference-card").filter({hasText:"Motion reference"});
  await card.getByRole("button",{name:"Options for Motion reference"}).click();
  if(editing){
    await page.getByRole("menuitem",{name:"Edit",exact:true}).click();
    await card.getByRole("button",{name:"Retag with AI",exact:true}).click();
  } else await page.getByRole("menuitem",{name:"Retag with AI",exact:true}).click();
  const cancel=card.getByRole("button",{name:"Cancel retagging"});
  await expect(cancel).toHaveCSS("opacity","1");
  if(editing){await cancel.focus();await page.keyboard.press("Enter");}else await cancel.click();
  await expect(card.getByRole("status")).toHaveText("Stopping…");
  expect(server.calls.find(call=>call.name==="stop")?.args[0]).toMatchObject({kind:"retag"});
  server.release();
  await expect(card.getByRole("status")).toHaveCount(0);
  await expect(page.getByText(/^Tagged with AI:/)).toHaveCount(0);
  if(editing)await expect(card.locator("[data-card-editing]")).toBeVisible();
});

test("resource and account menus share concentric menu surfaces",async({page,context})=>{
  await actions(context);await page.goto("/tokens/workspace");
  const search=page.getByRole("searchbox",{name:"Search inspirations",exact:true});
  await search.fill("Motion");await search.press("Enter");
  await page.getByRole("button",{name:"Options for Motion reference"}).click();
  const geometry=()=>page.getByRole("menu").evaluate(el=>{
    const outer=getComputedStyle(el),inner=getComputedStyle(el.querySelector('[role="menuitem"]')!);
    return {outer:outer.borderRadius,inner:inner.borderRadius,padding:outer.padding,border:outer.borderTopWidth};
  });
  const card=await geometry();
  expect(parseFloat(card.outer)-parseFloat(card.inner)).toBe(parseFloat(card.padding)+parseFloat(card.border));
  await page.getByRole("menu").screenshot({path:"test-results/resource-menu-concentric.png"});
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Open profile menu"}).click();
  expect(await geometry()).toEqual(card);
});

test("feedback replaces its form with sending then a check confirmation",async({page,context})=>{
  const server=await actions(context);server.pause("submitFeedback");
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/tokens/workspace");
  await page.getByRole("button",{name:"Open profile menu"}).click();
  await page.getByRole("menuitem",{name:"Feedback",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Feedback",exact:true});
  await dialog.getByLabel("What could be better?").fill("A test suggestion");
  await dialog.getByRole("button",{name:"Send feedback",exact:true}).click();
  await expect(dialog.getByRole("status")).toHaveText("Sending feedback…");
  await expect(dialog.locator('[data-loader="breathe"]')).toBeVisible();
  server.release();
  await expect(dialog.getByRole("status")).toHaveText("Feedback sent");
  await expect(dialog.locator('[data-complete="true"] .breathe-check')).toBeVisible();
  expect(await dialog.locator('[data-loader="breathe"]').evaluate(el=>getComputedStyle(el).animationName)).toBe("none");
  await page.screenshot({path:"test-results/feedback-confirmation.png"});
  await dialog.getByRole("button",{name:"Done",exact:true}).click();
  await expect(dialog).not.toBeVisible();
});

test("phone drags starting on a node pan the graph",async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await actions(context);
  const page=await context.newPage();
  await page.addInitScript(()=>{
    const arc=CanvasRenderingContext2D.prototype.arc,clear=CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect=function(...args:Parameters<typeof clear>){if(this.canvas.closest('[aria-label="Graph canvas"]'))this.canvas.dataset.points="[]";return Reflect.apply(clear,this,args);};
    CanvasRenderingContext2D.prototype.arc=function(...args:Parameters<typeof arc>){
      if(this.canvas.closest('[aria-label="Graph canvas"]')){
        const p=new DOMPoint(args[0],args[1]).matrixTransform(this.getTransform());
        const points=JSON.parse(this.canvas.dataset.points??"[]");
        points.push({x:p.x*this.canvas.clientWidth/this.canvas.width,y:p.y*this.canvas.clientHeight/this.canvas.height});
        this.canvas.dataset.points=JSON.stringify(points.slice(-100));
      }
      return Reflect.apply(arc,this,args);
    };
  });
  await page.goto("/tokens/workspace");
  const canvas=page.getByRole("region",{name:"Graph canvas"}).locator("canvas").first();
  await expect(canvas).toHaveAttribute("data-points");
  const camera=()=>page.getByRole("region",{name:"Graph canvas"}).evaluate(el=>Array.from(el.querySelectorAll("*")).map(n=>(n as HTMLElement&{__zoom?:{x:number;y:number;k:number}}).__zoom).find(Boolean)!);
  const cdp=await context.newCDPSession(page);
  const before=await camera();
  await cdp.send("Input.synthesizePinchGesture",{x:195,y:350,scaleFactor:2,gestureSourceType:"touch"});
  await expect.poll(async()=>(await camera()).k).toBeGreaterThan(before.k*1.5);
  const point=await canvas.evaluate(el=>(JSON.parse(el.dataset.points??"[]") as {x:number;y:number}[]).find(p=>p.x>40&&p.x<300&&p.y>150&&p.y<550));
  expect(point).toBeTruthy();
  const start=await camera();
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point!]});
  await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:point!.x+60,y:point!.y+40}]});
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await expect.poll(async()=>{const end=await camera();return Math.hypot(end.x-start.x,end.y-start.y);}).toBeGreaterThan(20);
  await context.close();
});

test("a recovered search operation keeps the processing glow active",async({page,context})=>{
  await actions(context);
  await context.route("**/api/workspace-operation*",route=>route.fulfill({json:{operations:[{id:"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",kind:"search",status:"running",charged:false}]}}));
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/tokens/workspace");
  await expect(page.getByRole("button",{name:"Stop search",exact:true})).toBeVisible();
  await expect(page.locator(".workspace")).toHaveAttribute("data-loading","true");
  await expect(page.locator(".workspace-aura")).toHaveCSS("opacity","0.18");
});
