/* globals gauge */

const assert = require("node:assert");
const { pw } = require("../playwright");

step("Click help menu link <text>", async text => {
  await pw.page.locator('[data-testid="help-menu"]').click();
  await pw.page.locator("#help-menu-items").locator("span").filter({ hasText: text }).click();
});

step("Title <text> is displayed", async text => {
  const titleElement = pw.page.locator(".topbar-content > .title > strong");
  const titleText = await titleElement.textContent();
  assert.strictEqual(titleText, text);
});

step("Click cookie settings button", async () => {
  await pw.page.locator('[data-testid="help-menu"]').click();
  await pw.page.locator("#help-menu-items").locator("span").filter({ hasText: "Cookie settings" }).click();
});

step("Cookie settings drawer is displayed", async () => {
  const drawer = pw.page.locator(".p-drawer");
  await drawer.waitFor({ state: "visible" });
  const heading = drawer.locator("h1");
  const text = await heading.textContent();
  assert.strictEqual(text, "Our use of cookies");
});
