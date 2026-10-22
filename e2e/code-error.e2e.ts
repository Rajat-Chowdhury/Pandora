import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("invalid recovery codes show red fields and a toast, then clear on edit", async ({ page }) => {
  await page.route("**/tokens/auth?mode=reset", async route => {
    const action = route.request().headers()["next-action"];
    if (!action) return route.continue();
    const manifest = JSON.parse(readFileSync(".next/dev/server/server-reference-manifest.json", "utf8"));
    const name = manifest.node[action]?.exportedName;
    if (name !== "sendReset" && name !== "verifyCode") return route.continue();
    const result = { step: "verify", type: "recovery", email: "ada@example.test", ...(name === "verifyCode" ? { codeError: true, message: "That code didn't work. Check it, or send a new one." } : {}) };
    await route.fulfill({ contentType: "text/x-component", body: `0:{"a":"$@1","f":"","b":"development"}\n1:${JSON.stringify(result)}\n` });
  });
  await page.goto("/tokens/auth?mode=reset");
  await page.getByLabel("Email", { exact: true }).fill("ada@example.test");
  await page.getByRole("button", { name: "Send reset code", exact: true }).click();
  await page.getByRole("textbox", { name: "Digit 1 of 6", exact: true }).fill("123456");
  await expect(page.getByRole("textbox", { name: "Digit 6 of 6", exact: true })).toHaveValue("6");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  const digits = page.getByRole("textbox", { name: /Digit \d of 6/ });
  for (const digit of await digits.all()) {
    await expect(digit).toHaveAttribute("aria-invalid", "true");
    await expect(digit).toHaveCSS("box-shadow", /3px/);
    await expect(digit).toHaveCSS("border-radius", "12px");
    await expect.poll(() => digit.evaluate(input => getComputedStyle(input).borderColor === getComputedStyle(document.querySelector("legend")!).color)).toBe(true);
  }
  await expect(page.locator('[data-sonner-toast][data-type="error"]')).toContainText("That code didn't work");
  await page.screenshot({ path: "test-results/recovery-code-error.png", fullPage: true });
  await digits.first().fill("7");
  for (const digit of await digits.all()) await expect(digit).not.toHaveAttribute("aria-invalid");
  await expect(page.locator("#code-status")).toBeEmpty();
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(digits.first()).toHaveAttribute("aria-invalid", "true");
});
