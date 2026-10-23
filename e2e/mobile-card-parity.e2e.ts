import { expect, test } from "@playwright/test";

test("phone reference cards retain desktop action heights and tight tag rows", async ({ browser }) => {
  const metrics = [];
  for (const touch of [false, true]) {
    const context = await browser.newContext({ viewport: { width: touch ? 390 : 1280, height: 900 }, hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("http://localhost:3100/");
    if (!touch) {
      const heights = await page.locator(".landing-cards > .landing-card").evaluateAll(cards => cards.map(card => card.getBoundingClientRect().height));
      expect(heights).toEqual([530, 530, 530]);
    }
    const composerArt = (await page.locator(".landing-card-art-composer").boundingBox())!;
    const composer = (await page.locator(".landing-card-art-composer .workspace-composer").boundingBox())!;
    expect(Math.abs(composer.y + composer.height / 2 - composerArt.y - composerArt.height / 2)).toBeLessThan(1);
    expect(composer.x - composerArt.x).toBeCloseTo(28, 1);
    expect(composer.width).toBeCloseTo(480 * .95, 1);
    const tagArt = (await page.locator(".landing-card-art-tags").boundingBox())!;
    const tagPreview = (await page.locator(".landing-card-art-tags .reference-card").boundingBox())!;
    expect(tagPreview.y).toBeLessThan(tagArt.y);
    expect(tagPreview.y + tagPreview.height).toBeLessThanOrEqual(tagArt.y + tagArt.height - 20);
    for (const kind of ["composer", "search"]) {
      const preview = page.locator(`#ai-usage .landing-product-${kind}`);
      const art = (await preview.locator("..").boundingBox())!;
      const input = (await preview.locator(".workspace-composer").boundingBox())!;
      expect(Math.abs(input.y + input.height / 2 - art.y - art.height / 2)).toBeLessThan(1);
      expect(input.x - art.x).toBeCloseTo(30, 1);
      expect(input.width).toBeCloseTo(460 * 1.08, 1);
    }
    const card = page.locator("#ai-usage .reference-card");
    await card.scrollIntoViewIfNeeded();
    const action = card.locator('[data-card-actions] a');
    expect((await action.boundingBox())!.height).toBe(32);
    const tags = card.locator('ul[aria-label="Tags"]');
    metrics.push(await tags.evaluate(list => ({ gap: getComputedStyle(list).gap, heights: Array.from(list.querySelectorAll("li")).map(item => item.getBoundingClientRect().height) })));
    if (touch) {
      await page.screenshot({ path: "test-results/mobile-tag-card.png" });
      await page.locator("#how-popular").scrollIntoViewIfNeeded();
      expect((await page.locator("#how-popular").getByRole("button", { name: "Add to mine", exact: true }).boundingBox())!.height).toBe(32);
      await page.locator(".landing-bento-hero").scrollIntoViewIfNeeded();
      await expect(page.locator("[data-feature-graph-items]")).toHaveAttribute("data-feature-graph-items", "6");
      await expect(page.locator(".landing-bento-hero canvas")).toBeVisible();
      await expect(page.locator(".landing-bento-hero [data-scroll-through]")).toHaveCSS("opacity", "1");
      await expect.poll(() => page.locator(".landing-bento-hero canvas").evaluate(canvas => {
        const image = (canvas as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, (canvas as HTMLCanvasElement).width, (canvas as HTMLCanvasElement).height).data;
        let visible = 0;
        for (let i = 0; i < image.length; i += 4) if (image[i + 3] && Math.max(image[i], image[i + 1], image[i + 2]) > 100) visible++;
        return visible;
      })).toBeGreaterThan(100);
      expect((await page.locator(".landing-bento-hero").boundingBox())!.width).toBeLessThan(390);
      await page.screenshot({ path: "test-results/mobile-feature-graph.png" });
    }
    await context.close();
  }
  expect(metrics[1]).toEqual(metrics[0]);
});
