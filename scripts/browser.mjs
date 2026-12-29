import assert from "node:assert/strict";
import { preview } from "astro";
import axe from "axe-core";
import { chromium } from "playwright-core";

const server = await preview({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
const origin = `http://127.0.0.1:${server.port}`;
const errors = [];

async function inspect(browser, colorScheme, width, height) {
  const page = await browser.newPage({
    baseURL: origin, colorScheme, viewport: { width, height },
    reducedMotion: "reduce", locale: "zh-CN", serviceWorkers: "block",
  });
  page.setDefaultTimeout(6000);
  const label = () => `${page.url()} ${colorScheme} ${width}×${height}`;
  page.on("pageerror", error => errors.push([label(), error.message]));
  page.on("response", res => {
    if (res.status() >= 400 && new URL(res.url()).origin === origin) errors.push([label(), res.url(), res.status()]);
  });
  await page.context().route("**/*", route => {
    const request = route.request();
    if (request.method() === "GET" && new URL(request.url()).origin === origin) return route.continue();
    // Keep third-party maps, comments and analytics offline.
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: "<title>离线地图</title>" });
    return route.abort();
  });
  async function open(path) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator("html").getAttribute("data-theme-type"), colorScheme, label());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label());
  }
  async function audit() {
    await page.evaluate(axe.source);
    const issues = await page.evaluate(async () => {
      const result = await window.axe.run(document, {
        iframes: false,
        runOnly: { type: "tag", values: ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa","best-practice"] },
      });
      return result.violations.map(v => [v.id, v.nodes.map(n => n.target.join(" ")), v.nodes[0].failureSummary]);
    });
    if (issues.length) errors.push([label(), issues]);
  }
  for (const kind of ["map", "garden"]) {
    await open(`/chores/${kind}/`);
    const summary = page.locator("aside summary");
    await summary.press("Enter");
    const panel = page.locator(`.${kind}-about-panel`);
    await panel.waitFor();
    const box = await panel.boundingBox();
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height,
      label() + JSON.stringify(box));
    await panel.locator("a").first().click({ trial: true });
    if (width === 390 || width === 1440) await audit();
    await page.keyboard.press("Escape");
    assert(await summary.evaluate(el => document.activeElement === el && !el.parentElement.open), label());
  }
  await open("/world/");
  const dial = page.locator(".dial");
  assert((await dial.getAttribute("aria-label")).includes(await dial.locator("span").textContent()), label());
  if (width <= 700 || width < height) {
    assert.deepEqual(await page.locator(".room-index a:visible").evaluateAll(links => links.map(a => a.href)),
      await page.locator("a.room").evaluateAll(links => links.map(a => a.href)), label());
  }
  if (width === 390 || width === 1440) {
    await audit();
    await open("/blog/bayesian-mcmc/");
    await page.locator(".expressive-code .ln").first().waitFor();
    // Expressive Code enables keyboard scrolling after its debounced resize observer.
    await page.waitForFunction(() => [...document.querySelectorAll(".expressive-code pre")]
      .every(el => el.scrollWidth <= el.clientWidth || el.tabIndex === 0));
    await audit();
  }
  await page.close();
  console.log(`通过 ${colorScheme} ${width}×${height}`);
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  for (const [w, h] of [[320,568], [390,844], [768,1024], [1440,960], [932,430]]) {
    await Promise.all(["dark","light"].map(theme => inspect(browser, theme, w, h)));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.stop();
}
