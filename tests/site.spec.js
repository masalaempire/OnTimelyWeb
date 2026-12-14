import { test, expect } from "@playwright/test";
const releaseAPI = "https://api.github.com/repos/masalaempire/OnTimely/releases/latest";
const download = "https://github.com/masalaempire/OnTimely/releases/latest/download/OnTimely.dmg";
test.beforeEach(async ({ page }) => {
  await page.route(releaseAPI, (route) => route.fulfill({ json: {
    tag_name: "v0.1.1", assets: [{ name: "OnTimely.dmg", browser_download_url: "https://github.com/masalaempire/OnTimely/releases/download/v0.1.1/OnTimely.dmg" }]
  } }));
});
test("download, logo, navigation, and responsive layout", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "A little less last-minute." })).toBeVisible();
  for (const link of await page.locator("[data-download]").all()) await expect(link).toHaveAttribute("href", download);
  await expect(page.locator("[data-release]").first()).toHaveText("v0.1.1");
  await expect(page.locator("[data-download]")).toHaveCount(3);
  await expect(page.locator(".app-icon")).toHaveAttribute("src", "/assets/ontimely.png");
  await expect(page.locator(".hero [data-download]")).toBeInViewport();
  await expect(page.locator(".download-meta")).toContainText("macOS 14+");
  for (const id of ["reminders", "notes", "payments", "faq"]) {
    await page.locator("#" + id).scrollIntoViewIfNeeded();
  }
  await expect.poll(() => page.locator("img:visible").evaluateAll((images) =>
    images.every((img) => img.complete && img.naturalWidth > 0)
  )).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const menu = page.getByRole("button", { name: "Menu", includeHidden: true });
  if (await menu.isVisible()) {
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await menu.click();
  }
  await page.getByRole("banner").getByRole("link", { name: "FAQ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Good questions." })).toBeInViewport();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(errors).toEqual([]);
});

test("installation shortcut and footer links lead to the right sections", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "How to install" }).click();
  await expect(page.locator("#install")).toHaveAttribute("open", "");
  await expect(page.locator("#install p")).toBeInViewport();
  const footer = page.getByRole("contentinfo");
  await footer.scrollIntoViewIfNeeded();
  await expect(footer.locator(".wordmark")).toBeInViewport();
  await expect(footer.getByRole("link", { name: "Download for Mac" })).toHaveAttribute("href", download);
  await footer.getByRole("link", { name: "Payments" }).click();
  await expect(page.getByRole("heading", { name: "Track subscriptions" })).toBeInViewport();
});

test("app tour keeps the selected view until the visitor changes it", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  const tour = page.getByRole("region", { name: "OnTimely screenshots" });
  const views = {
    Inbox: "inbox.png", Planning: "review-plan.png", Active: "active.png",
    Calendar: "calendar-month.png", Notes: "notes.png", Payments: "payments.webp"
  };
  const header = page.getByRole("banner");
  const menu = header.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await header.getByRole("link", { name: "App tour" }).click();
  await expect(tour.getByRole("tablist")).toBeInViewport();
  for (const [name, file] of Object.entries(views)) {
    await tour.getByRole("tab", { name }).click();
    await expect(tour.getByRole("tab", { selected: true })).toHaveText(name);
    const panel = tour.getByRole("tabpanel", { name });
    await expect(panel).toBeVisible();
    await expect(tour.getByRole("tabpanel")).toHaveCount(1);
    const img = panel.locator("img").first();
    await expect(img).toHaveAttribute("src", "./assets/screenshots/" + file);
    await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(panel.getByRole("link")).toHaveAttribute("href", "./assets/screenshots/" + file);
  }
  await page.clock.fastForward(15000);
  await expect(tour.getByRole("tabpanel", { name: "Payments" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("keyboard navigation and the complete how-to FAQ", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Inbox" }).focus();
  for (const [key, name] of [
    ["ArrowRight", "Planning"], ["ArrowLeft", "Inbox"], ["ArrowLeft", "Payments"],
    ["ArrowRight", "Inbox"], ["End", "Payments"], ["Home", "Inbox"]
  ]) {
    await page.keyboard.press(key);
    await expect(page.getByRole("tab", { name, selected: true })).toBeFocused();
    await expect(page.getByRole("tabpanel", { name })).toBeVisible();
  }
  const faq = page.locator(".faq-list details").filter({ has: page.locator("summary", { hasText: "How to use" }) });
  await faq.locator("summary").focus();
  await faq.locator("summary").press("Enter");
  await expect(faq).toHaveAttribute("open", "");
  await expect(faq.locator("li")).toHaveCount(5);
  await expect(faq).toContainText("Use current settings");
  await expect(faq).toContainText("⌘N");
  await expect(faq).toContainText("Activate reminders");
  await expect(faq).toContainText("I’m Working");
  await expect(faq).toContainText("Submitted / Done");
  await expect(faq).toContainText("Reopen in Inbox");
  await expect(faq).toContainText("You can close its window and leave the app open.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("planner subtracts both estimated time and safety buffer from the deadline", async ({ page }) => {
  await page.goto("/#about");
  const result = page.locator("output");
  await expect(result).toHaveText("4:00 PM");
  await page.getByLabel("Estimated work").selectOption("120");
  await expect(result).toHaveText("3:30 PM");
  await page.getByLabel("Safety buffer").selectOption("5");
  await expect(result).toHaveText("3:55 PM");
  await page.getByLabel("Estimated work").selectOption("15");
  await page.getByLabel("Safety buffer").selectOption("0");
  await expect(result).toHaveText("5:45 PM");
});

test("feature details include both native notifications and the Payments dashboard", async ({ page }) => {
  await page.goto("/");
  const reminders = page.locator("#reminders");
  await reminders.scrollIntoViewIfNeeded();
  await expect(reminders).toContainText("Choose how often reminders repeat");
  await expect(reminders.getByRole("img")).toHaveCount(2);
  await expect.poll(() => reminders.locator("img").evaluateAll((images) =>
    images.every((img) => img.complete && img.naturalWidth === 740)
  )).toBe(true);

  await page.getByRole("link", { name: /Subscription tracking in Payments/ }).click();
  await expect(page.getByRole("heading", { name: "Track subscriptions" })).toBeInViewport();
  for (const [id, file] of [
    ["estimate", "estimate.png"], ["calendar", "calendar-day.png"], ["webcal", "webcal-import.png"],
    ["notes", "notes.png"], ["payments", "payments.webp"]
  ]) {
    const img = page.locator("#" + id + " img");
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveAttribute("src", "./assets/screenshots/" + file);
    await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
  }
});

test("mobile app tour supports horizontal touch swipes", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Touch navigation is checked on mobile.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const viewport = page.locator(".screens");
  await viewport.scrollIntoViewIfNeeded();
  const box = await viewport.boundingBox();
  const session = await page.context().newCDPSession(page);
  const y = box.y + box.height / 2;
  const from = box.x + box.width * 0.8;
  const to = box.x + box.width * 0.2;
  const swipe = async (start, end) => {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: start, y }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: end, y }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await swipe(from, to);
  await expect(page.getByRole("tab", { name: "Planning", selected: true })).toBeVisible();
  await swipe(to, from);
  await expect(page.getByRole("tab", { name: "Inbox", selected: true })).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);
  await session.detach();
});

test("downloads still work when GitHub metadata is unavailable", async ({ page }) => {
  await page.route(releaseAPI, (route) => route.fulfill({ status: 403, body: "{}" }));
  await page.goto("/");
  await expect(page.locator("[data-release]").first()).toHaveText("Latest on GitHub");
  await expect(page.locator("[data-download]").first()).toHaveAttribute("href", download);
});

test("Cloudflare serves a styled custom 404 for nested paths", async ({ page }) => {
  const response = await page.goto("/missing/page");
  expect(response.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page wandered off." })).toBeVisible();
  expect(await page.locator("img").evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.getByRole("link", { name: "Back to the homepage" })).toHaveAttribute("href", "/");
});
