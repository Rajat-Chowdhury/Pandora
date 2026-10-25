import {expect,test} from "@playwright/test";

for(const width of [360,1280])test(`footer has round filled-icon buttons and split alignment at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  const bar=page.locator(".landing-footer-bar");
  await bar.scrollIntoViewIfNeeded();
  await expect(bar.getByText("Find me on",{exact:true})).toBeVisible();
  await expect(bar.getByText("Find me on",{exact:true})).toHaveCSS("font-size", await bar.getByRole("link",{name:"Privacy policy",exact:true}).evaluate(el=>getComputedStyle(el).fontSize));
  for(const [name,url] of [["LinkedIn","https://www.linkedin.com/in/rajat-chowdhury-b75755170/"],["Portfolio","https://rajatchowdhury.vercel.app/"]]){
    const link=bar.getByRole("link",{name:`${name} (opens in a new tab)`,exact:true});
    await expect(link).toHaveAttribute("href",url);
    await expect(link).not.toHaveAttribute("title");
    await expect(async()=>{
      await page.mouse.move(0,0,{steps:5});
      await link.hover();
      await expect(page.getByRole("tooltip")).toHaveText(name,{timeout:1000});
    }).toPass();
    await page.keyboard.press("Escape");
    await expect(link).toHaveAttribute("rel","noopener noreferrer");
    await expect(link).toHaveText("");
    await expect(link.locator("svg")).toHaveCount(1);
    await expect(link).toHaveCSS("border-width","1px");
    await expect(link).toHaveCSS("border-radius","999px");
    await expect(link).toHaveCSS("width","44px");
    await expect(link.locator("svg")).toHaveCSS("width","20px");
    await expect(link).toHaveCSS("height","44px");
    expect(await link.locator("svg path").evaluate(el=>getComputedStyle(el).fill)).toBe(await link.evaluate(el=>getComputedStyle(el).color));
    const icon=(await link.locator("svg").boundingBox())!,target=(await link.boundingBox())!;
    expect(Math.abs(icon.x+icon.width/2-target.x-target.width/2)).toBeLessThan(1);
    expect(Math.abs(icon.y+icon.height/2-target.y-target.height/2)).toBeLessThan(1);
    await link.focus();
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS("outline-style","solid");
    await link.evaluate(el=>(el as HTMLElement).blur());
    await page.mouse.move(0,0,{steps:5});
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  }
  const legal=(await bar.locator(".landing-footer-legal").boundingBox())!;
  const socials=(await bar.locator(".landing-footer-socials").boundingBox())!;
  const copyright=(await bar.locator(".landing-footer-small").boundingBox())!;
  const row=(await bar.boundingBox())!;
  expect(Math.abs(copyright.x+copyright.width/2-row.x-row.width/2)).toBeLessThan(1);
  if(width>900){
    expect(socials.x).toBeGreaterThan(legal.x);
    expect(Math.abs(socials.y+socials.height/2-legal.y-legal.height/2)).toBeLessThan(1);
  }else{
    expect(socials.y+socials.height).toBeLessThan(legal.y);
    expect(legal.y+legal.height).toBeLessThan(copyright.y);
  }
  const policy=bar.getByRole("link",{name:"Privacy policy",exact:true});
  await expect(policy).toHaveCSS("height","36px");
  await policy.focus();
  await expect(policy).toHaveCSS("outline-style","solid");
  await policy.evaluate(el=>(el as HTMLElement).blur());
  await page.mouse.move(0,0,{steps:5});
  await expect(policy).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
  const before=await policy.evaluate(el=>getComputedStyle(el).backgroundColor);
  await policy.hover();
  await expect(policy).not.toHaveCSS("background-color",before);
  await expect(policy).toHaveCSS("border-radius","999px");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.mouse.move(0,0,{steps:5});
  await page.locator(".landing-footer-inner").screenshot({path:`test-results/footer-socials-${width}.png`});
});
