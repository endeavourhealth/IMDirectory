/* globals gauge */

const { chromium } = require("@playwright/test");
const { pw } = require("./playwright");
const path = require("path");
require("dotenv").config();

const BASE_URL = process.env.BASE_URL || "http://localhost:8082";
const PRIVATE_MODE = process.env.MODE === "private";
let currentSpec, currentScenario;

gauge.customScreenshotWriter = async function () {
  const screenshotFilePath = path.join(process.env["gauge_screenshots_dir"], `${currentSpec.name}-${currentScenario.name}.png`);
  await pw.page.screenshot({ path: screenshotFilePath });
  return screenshotFilePath;
};

beforeSpec(async context => {
  currentSpec = context.currentSpec;
});

beforeScenario(async context => {
  currentScenario = context.currentScenario;
  pw.browser = await chromium.launch({
    headless: process.env.headless_chrome === "true" || false
  });
  pw.context = await pw.browser.newContext();
  pw.page = await pw.context.newPage();
});

afterScenario(async () => {
  await pw.context.close();
  await pw.browser.close();
});

step("Open IMDirectory", async () => {
  await pw.page.goto(`${BASE_URL}/`);

  if (!PRIVATE_MODE) {
    await pw.page.waitForSelector('[data-testid="license-dialog"]');
    await pw.page.click('[data-testid="agree-button"]');
    await pw.page.waitForSelector("#cookies-sidebar");
    await pw.page.click('[data-testid="accept-all-cookies"]');
    await pw.page.waitForSelector("#cookies-sidebar", { state: "hidden" });

    await pw.page.waitForSelector('[data-testid="account-menu"]');
    await pw.page.click('[data-testid="account-menu"]');
    await pw.page.click("#account-menu >> text=Login");
  }

  const username = process.env.TEST_USERNAME || "testuser";
  const password = process.env.TEST_PASSWORD || "testpass";

  await pw.page.fill('input[placeholder="username, Email or phone"]', username);
  await pw.page.fill("#password", password);
  await pw.page.click("button >> text=Sign In");

  await pw.page.waitForSelector("#topbar");

  if (PRIVATE_MODE) {
    await pw.page.waitForSelector('[data-testid="license-dialog"]');
    await pw.page.click('[data-testid="agree-button"]');
    await pw.page.waitForSelector("#cookies-sidebar");
    await pw.page.click('[data-testid="accept-all-cookies"]');
    await pw.page.waitForSelector("#cookies-sidebar", { state: "hidden" });
  }

  const favourites = pw.page.locator(".favourites-container").filter({ hasText: "No favourites" });
  try {
    await favourites.waitFor({ state: "visible", timeout: 1000 });
  } catch (e) {
    // Favourites leftover from previous test so clear them
    await pw.page.click("button >> text=Clear favourites");
    await pw.page.locator(".p-confirmdialog").locator(".p-confirmdialog-accept-button").click();
  }
});

step("Goto route <route>", async route => {
  await pw.page.goto(`${process.env.BASE_URL || "http://localhost:8082"}${route}`);
});

step("Click logo to return to homepage", async () => {
  await pw.page.locator('[data-testid="im-logo"]').click();
  await pw.page.waitForSelector("#shortcuts-container");
});

step("Click shortcut <text> and switch tabs", async text => {
  const shortcut = await pw.page.locator("#shortcuts-container .shortcut-container").filter({ hasText: text });
  const [newPage] = await Promise.all([pw.context.waitForEvent("page"), shortcut.click()]);
  await newPage.waitForLoadState("domcontentloaded");
  pw.page = newPage;
});

step("Click shortcut <text>", async text => {
  await pw.page.waitForSelector("#shortcuts-container");
  await pw.page.locator("#shortcuts-container .shortcut-container").filter({ hasText: text }).click();
});

step("Click <text> button", async text => {
  await pw.page.getByRole("button", { name: text, exact: true }).click();
});

step("Type <text> into <input>", async (text, input) => {
  await pw.page.getByPlaceholder(input).fill(text);
});

step("Search for <text>", async text => {
  const searchInput = pw.page.getByTestId("search-input");
  const searchButton = pw.page.getByRole("button", {
    name: "Search",
    exact: true
  });

  await searchInput.fill(text);

  await searchButton.click();

  await pw.page.locator("#search-results-main-container tr").first().waitFor({ state: "visible" });
});

step("Select <text> result", async text => {
  const result = pw.page.locator("#search-results-main-container tr").filter({ hasText: text }).first();

  await result.click();

  await pw.page.locator(".back-to-search").waitFor({ state: "visible" });
});

step("Click dialog confirm", async () => {
  await pw.page.locator(".p-confirmdialog").locator(".p-confirmdialog-accept-button").click();
});
