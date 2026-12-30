import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { preview } from "astro";
import axe from "axe-core";
import { chromium, firefox, webkit } from "playwright-core";
import { checkPreferences } from "./reader-preferences.mjs";
import { cssViewport } from "./viewport.mjs";
import { capturePages, screens, writeIndex } from "./screenshots.mjs";

const engine = process.argv.find(arg => arg.startsWith("--engine="))?.split("=")[1] ?? "chromium";
const browserType = { chromium, firefox, webkit }[engine];
assert(browserType?.launch, "请选择 chromium、firefox 或 webkit");

const visual = process.argv.includes("--screenshots");
const articles = process.argv.includes("--articles");

const server = await preview({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
const origin = `http://127.0.0.1:${server.port}`;
const errors = [];

async function inspect(browser, colorScheme, width, height) {
  const context = await browser.newContext({
    baseURL: origin, colorScheme, viewport: { width, height },
    reducedMotion: "reduce", locale: "zh-CN", serviceWorkers: "block",
  });
  const page = await context.newPage();
  const setViewport = await cssViewport(page);
  let dimensions;
  const resize = async (w, h) => {
    await setViewport(w, h);
    dimensions = w + "×" + h;
  };
  await resize(width, height);
  page.setDefaultTimeout(12000);
  const scenario = colorScheme + " " + dimensions;
  const label = () => [page.url(), colorScheme, dimensions].join(" ");
  page.on("pageerror", error => errors.push([label(), error.message]));
  page.on("response", res => {
    if (res.status() >= 400 && new URL(res.url()).origin === origin) errors.push([label(), res.url(), res.status()]);
  });
  let mediaRequests = 0;
  let labRequests = 0;
  await page.context().route("**/*", route => {
    const request = route.request();
    if (request.url() === origin + "/labs/smart-agent/index.html") {
      labRequests++;
      // Exercise the actual frame lifecycle without booting Godot in CI.
      return route.fulfill({ contentType: "text/html", body: "<title>本地实验</title>" });
    }
    if (request.resourceType() === "media") {
      mediaRequests++;
      return route.abort();
    }
    if (request.method() === "GET" && new URL(request.url()).origin === origin) return route.continue();
    // Keep third-party maps, comments and analytics offline.
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: "<title>离线地图</title>" });
    return route.abort();
  });
  async function open(path) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator("html").getAttribute("data-theme-type"), colorScheme, label());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), label());
  }
  async function audit() {
    // Expressive Code enables keyboard scrolling after its debounced resize observer.
    await page.waitForFunction(() => [...document.querySelectorAll(".expressive-code pre")]
      .every(el => el.scrollWidth <= el.clientWidth || el.tabIndex === 0));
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
  if (visual) {
    await capturePages(page, open, audit, colorScheme, width, engine);
    await context.close();
    return;
  }
  if (articles) {
    const posts = readdirSync("dist/og").filter(file => file.endsWith(".png"));
    assert(posts.length > 0);
    for (const file of posts) {
      await open("/blog/" + file.slice(0, -4) + "/");
      assert((await page.locator(".reader-body").innerText()).trim(), label());
      await audit();
    }
    await context.close();
    assert.equal(labRequests, 0, "阅读文章时不应启动实验");
    console.log(`${posts.length} 篇，${colorScheme} ${width}×${height}`);
    return;
  }

  await open("/");
  if (width === 390 || width === 1440) await audit();
  if (width === 320 || width === 1440) {
    await page.keyboard.press("Tab");
    // WebKit on Windows can default to tabbing through form controls only.
    // Exercise link activation directly when that browser preference is active.
    if (engine === "webkit" && await page.locator("#switch-scheme").evaluate(el => el === document.activeElement)) {
      await page.locator(".skip-content").focus();
    }
    assert(await page.locator(".skip-content").evaluate(el => el.matches(":focus-visible")), label());
    await page.keyboard.press("Enter");
    assert(await page.locator("#main-content").evaluate(el => el === document.activeElement), label());
  }
  const groupSize = width <= 680 ? 1 : 3;
  const visible = page.locator(".pick:visible");
  assert.equal(await visible.count(), groupSize, label());
  await page.waitForFunction(() => [...document.querySelectorAll(".pick:not([hidden]) img, .willow")]
    .every(img => img.complete && img.naturalWidth > 0));
  const images = await page.evaluate(() => performance.getEntriesByType("resource")
    .map(entry => new URL(entry.name).pathname));
  assert.equal(images.filter(path => path.includes("/willow")).length, 1, label());
  assert.equal(images.filter(path => path.startsWith("/img/thumbs/")).length, groupSize, label());
  const first = await visible.first().getAttribute("href");
  await page.getByRole("button", { name: "下一组选读" }).press("Enter");
  assert.notEqual(await visible.first().getAttribute("href"), first, label());
  await page.waitForFunction(() => [...document.querySelectorAll(".pick:not([hidden]) img")]
    .every(img => img.complete && img.naturalWidth > 0));
  await page.getByRole("button", { name: "上一组选读" }).press("Space");
  assert.equal(await visible.first().getAttribute("href"), first, label());

  if (width === 320) {
    await page.locator("#switch-menu").press("Enter");
    assert(await page.locator("#site-menu a").first().evaluate(el => el === document.activeElement), label());
    await page.keyboard.press("Escape");
    assert(await page.locator("#switch-menu").evaluate(el => el === document.activeElement), label());
  }
  if (width === 390 || width === 1440) {
    const scheme = page.locator("#switch-scheme");
    await scheme.press("Space");
    await page.keyboard.press("/");
    await page.waitForURL("**/blog/search/");
    assert.equal(await scheme.getAttribute("aria-pressed"), String(colorScheme === "light"), label());
    await scheme.press("Space");
    const search = page.getByRole("searchbox");
    await search.fill("兰波");
    await search.fill("抛硬币");
    await page.locator('.lib-result[href="/blog/bayesian-mcmc/"]').waitFor();
    assert(!(await page.locator("#search-status").innerText()).includes("暂不可用"), label());
    await audit();
    for (const [term, slug] of [
      ["C++", "fastapi-basics"], ["C#", "cpp-memory-ownership-raii"],
      ["A*", "smart-agent"], ["CI/CD", "nannahelper-docs"],
    ]) {
      await search.fill(term);
      await search.press("Enter");
      await page.locator('.lib-result[href="/blog/' + slug + '/"] mark').first().waitFor();
      assert.equal(new URL(page.url()).searchParams.get("q"), term, label());
      assert(await page.locator(".lib-result mark").evaluateAll((nodes, expected) =>
        nodes.every(n => n.textContent.toLowerCase() === expected), term.toLowerCase()), label());
      assert.equal(await page.locator('.lib-result[href="/blog/dog-skills-48/"]').count(), 0, label());
    }
    await page.route("**/pagefind/pagefind.js", route => route.abort(), { times: 1 });
    await open("/blog/search/?q=C%2B%2B");
    const retry = page.getByRole("button", { name: "重新检索正文" });
    await retry.waitFor();
    assert(await page.locator('.lib-result[href="/blog/cpp-memory-ownership-raii/"]').isVisible(), label());
    await retry.press("Enter");
    await page.locator('.lib-result[href="/blog/fastapi-basics/"] mark').first().waitFor();
    assert(await retry.isHidden(), label());
    assert(await search.evaluate(el => el === document.activeElement), label());
    await search.fill("CI");
    await search.press("/");
    assert.equal(await search.inputValue(), "CI/");
    await open("/blog/");
    await page.locator(".lib-toggle").press("Space");
    await page.locator("a[rel=next]").press("Enter");
    await page.waitForURL(/\/blog\/2\/?$/);
    assert.equal(await page.locator(".lib-toggle").getAttribute("aria-pressed"), "true", label());
    await open("/chores/heatmap/");
    const day = page.locator(".month button:enabled:visible").first();
    await day.press("Enter");
    assert.equal(await day.getAttribute("aria-pressed"), "true", label());
    assert(await page.locator(".entry:visible").count());
    await page.locator('nav[aria-label="选择月份"] a').last().press("Enter");
    await page.goBack();
    await page.locator('.month button[aria-pressed=true]:visible').waitFor();
    await audit();
  }
  if (width === 390 || width === 1440) {
    await open("/chores/gallery/");
    const firstArt = page.locator(".wall a").first();
    assert(await firstArt.locator("img").evaluate(img => img.currentSrc.includes("/preview/small/")), label());
    await firstArt.press("Enter");
    const modal = page.getByRole("dialog");
    await modal.waitFor();
    await page.keyboard.press("ArrowRight");
    assert.equal(await modal.locator("img").evaluate(img => img.src), await page.locator(".wall a").nth(1).evaluate(a => a.href));
    await page.keyboard.press("Escape");
    assert(await firstArt.evaluate(link => link === document.activeElement), label());
    await open("/blog/smart-agent/");
    const launch = page.locator(".lab-launch");
    await launch.waitFor();
    await audit();
    assert.equal(labRequests, 0, label());
    const labFrame = page.locator(".lab-demo iframe[title]");
    await launch.press("Enter");
    await labFrame.waitFor();
    await page.frameLocator(".lab-demo iframe").locator("title").waitFor({ state: "attached" });
    assert.equal(labRequests, 1, label());
    assert(await labFrame.evaluate(frame => Math.abs(frame.clientWidth * .75 - frame.clientHeight) <= 1), label());
    assert.equal(await launch.getAttribute("aria-expanded"), "true", label());
    await launch.press("Space");
    assert.equal(await labFrame.count(), 0, label());
    assert(await launch.evaluate(el => el === document.activeElement), label());
    assert.equal(await launch.getAttribute("aria-expanded"), "false", label());
    await open("/blog/2025-大雪/");
    assert.equal(await page.locator("video[controls][width][height][preload=none]").count(), 5);
    assert.equal(mediaRequests, 0);
  }
  if (width === 390) {
    await open("/blog/2025-年度回顾/");
    const track = page.locator(".music-player-card").first();
    const loop = track.locator("button");
    await loop.press("Space");
    assert.equal(await loop.getAttribute("aria-pressed"), "true");
    assert(await track.locator("audio").evaluate(el => el.loop && el.paused && el.preload === "none"));
    assert.equal(mediaRequests, 0);
    await audit();
    await open("/blog/gomoku-search/");
    await page.locator("table[tabindex]").first().waitFor();
    await audit();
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
    if (width === 390) {
      const status = page.locator(".map-status");
      await page.context().setOffline(true);
      await status.waitFor();
      assert.match(await status.innerText(), /离线/);
      await page.context().setOffline(false);
      await status.getByText(/恢复联网/).waitFor();
      const reloaded = page.waitForEvent("framenavigated", frame => frame !== page.mainFrame());
      await status.locator("[data-reload]").press("Enter");
      await reloaded;
      assert(await status.isHidden(), label());
      assert(await summary.evaluate(el => document.activeElement === el), label());
    }
  }
  if (width === 390 || width === 1440) {
    await page.goto("/project/");
    await page.waitForURL("**/chores/making/#experiments");
    await page.locator('[data-filter="experiment"][aria-pressed="true"]').waitFor();
    assert(await page.locator("#experiments").isVisible(), label());
    assert(await page.locator("#projects").isHidden(), label());
    await page.locator('[data-filter="case-study"]').press("Enter");
    await page.reload();
    await page.locator('[data-filter="case-study"][aria-pressed="true"]').waitFor();
    assert(await page.locator("#experiments").isHidden(), label());
    await page.locator('[data-filter="all"]').press("Space");
    assert.equal(new URL(page.url()).hash, "", label());
    assert(await page.locator("#experiments").isVisible(), label());
  }
  await open("/world/");
  const artwork = page.locator(".paper img");
  await artwork.waitFor();
  const initial = await artwork.evaluate(img => img.currentSrc);
  if (width <= 700) assert(initial.endsWith("/768.webp"), initial);
  assert.equal(await page.evaluate(() => performance.getEntriesByType("resource")
    .filter(entry => entry.name.includes("/world/paintings/")).length), 1, label());
  const dial = page.locator(".dial");
  assert((await dial.getAttribute("aria-label")).includes(await dial.locator("span").textContent()), label());
  if (width <= 700 || width < height) {
    assert.deepEqual(await page.locator(".room-index a:visible").evaluateAll(links => links.map(a => a.href)),
      await page.locator("a.room").evaluateAll(links => links.map(a => a.href)), label());
  }
  if (width === 320) {
    // A 320px window at 125% zoom has only 256 CSS pixels.
    await resize(256, 560);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), label());
    assert(await page.locator(".garden > header > h1").evaluate(el =>
      el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1), label());
  }
  if (width === 390 || width === 1440) {
    await audit();
    await dial.press("Enter");
    await page.locator("#garden-settings").waitFor();
    const light = colorScheme === "light" ? "day" : "night";
    await page.locator(`input[name=light][value=${light}]`).check();
    for (const season of ["spring", "summer", "autumn", "winter"]) {
      await page.locator(`input[name=season][value=${season}]`).check();
      await page.locator(`.paper img[src*="${season}-${light}"]`).waitFor();
      assert((await dial.getAttribute("aria-label")).includes(await dial.locator("span").textContent()), label());
    }
    await audit();
    await page.keyboard.press("Escape");
    await page.locator(".trail-toggle").press("Enter");
    await page.locator("#garden-trail [data-fetch]").press("Enter");
    assert(await page.locator("#garden-trail [data-pick]").evaluate(el => el === document.activeElement), label());
    await page.keyboard.press("Escape");
    assert(await page.locator("garden-air canvas").isHidden(), label());
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator("garden-air canvas").waitFor();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator("garden-air canvas").waitFor({ state: "hidden" });

    // Let the server-rendered article paint before hydration. An initially
    // expanded mobile outline would otherwise collapse under the reader.
    await page.addInitScript(() => {
      if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift")) return;
      window.initialShifts = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.initialShifts += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.route("**/*.js", async route => {
      await new Promise(resolve => setTimeout(resolve, 440));
      await route.fallback();
    });
    await open("/blog/bayesian-mcmc/");
    await page.locator(".expressive-code .ln").first().waitFor();
    await audit();
    const shift = await page.evaluate(() => window.initialShifts);
    if (engine === "chromium" || shift != null) assert(shift < 0.05, label() + " initial layout shift " + shift);
    if (width === 390) await page.locator(".reader-index summary").press("Enter");
    await page.locator("[data-section]").nth(2).press("Enter");
    await page.waitForFunction(() => document.querySelector(":target") === document.activeElement);
    assert(await page.evaluate(() => document.activeElement.getBoundingClientRect().top >=
      document.querySelector(".mast").getBoundingClientRect().bottom), label());
  }
  if (width === 932) {
    // Astro can inline small modules. Disable both inline and linked modules
    // in this local response while leaving the classic bootstrap intact.
    const html = readFileSync("dist/world/index.html", "utf8");
    assert(html.includes('<script type="module"'));
    await page.route("**/world/", route => route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: html.replaceAll('<script type="module"', '<script type="application/x-disabled"'),
    }));
    await page.reload();
    await checkStaticGarden(page, colorScheme, 1223);
  }
  if (width === 768) await checkPreferences(page, open);
  if (width === 390 || width === 1440) await checkComments(page, label, colorScheme);
  if (width === 1440) {
    // A4 with 15 mm margins leaves about 680 CSS pixels for the text.
    await resize(680, 960);
    await page.emulateMedia({ media: "print" });
    await open("/blog/gomoku-search/");
    const lines = page.locator(".expressive-code .code span");
    assert(await lines.count(), label());
    for (const target of [lines.first(), page.locator(".reader-body")]) {
      assert.equal(await target.evaluate(el => getComputedStyle(el).color), "rgb(17, 17, 17)", label());
    }
    assert.equal(await page.locator(".mast:visible, .skip-content:visible, .reader-index:visible, .reader-tools:visible").count(), 0);
    assert(await page.locator(".reader-body pre").evaluateAll(blocks =>
      blocks.every(el => el.scrollWidth <= el.clientWidth + 1)), label());
    assert(await page.locator(".reader-credit").evaluate(el =>
      getComputedStyle(el, "::after").content.includes("/blog/gomoku-search/")), label());
  }
  await context.close();
  console.log("通过 " + scenario);
}

// Keep the public discussion service offline. Exercise a failed request and
// a deferred client that replaces the widget contents on a successful retry.
async function checkComments(page, label, colorScheme) {
  let requests = 0;
  await page.route("https://giscus.app/client.js", route => {
    if (++requests === 1) return route.abort();
    return route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      contentType: "application/javascript",
      body: `const widget = document.querySelector(".giscus");
        setTimeout(() => {
          const frame = document.createElement("iframe");
          frame.src = "https://giscus.app/local-test";
          widget.replaceChildren(frame);
        }, 50);`,
    });
  });
  await page.route("https://giscus.app/local-test", route => route.fulfill({
    contentType: "text/html",
    body: `<title>评论测试</title><output></output><script>
      addEventListener("message", event => {
        const theme = event.data?.giscus?.setConfig?.theme;
        if (theme) document.querySelector("output").textContent = theme;
      });
    </script>`,
  }));
  await page.goto("/backyard/");
  const button = page.locator("#giscus-comments button");
  await button.waitFor();
  assert.equal(requests, 0, label());
  await button.press("Enter");
  await page.getByRole("button", { name: "重新加载评论" }).waitFor();
  assert(await button.evaluate(el => el === document.activeElement), label());
  await button.press("Enter");
  await page.locator("#discussion iframe[title]").waitFor();
  assert(await page.locator("#giscus-comments a").isVisible(), label());
  await button.press("Space");
  assert(await page.locator("#discussion").isHidden(), label());
  await button.press("Enter");
  assert.equal(await button.getAttribute("aria-expanded"), "true", label());
  const output = page.frameLocator("#discussion iframe").locator("output");
  await output.filter({ hasText: colorScheme }).waitFor();
  await page.locator("#switch-scheme").press("Space");
  await output.filter({ hasText: colorScheme === "light" ? "dark" : "light" }).waitFor();
  await page.locator("#switch-scheme").press("Space");
  assert.equal(requests, 2, label());
}

async function checkStaticGarden(page, colorScheme, width) {
  const garden = page.locator(".world[data-static]");
  await garden.waitFor();
  assert.equal(await garden.locator(".room-index a:visible").count(), 8);
  assert.equal(await garden.locator("button:visible").count(), 0);
  const expected = "/world/paintings/spring-" + (colorScheme === "dark" ? "night" : "day") + "/" + width + ".webp";
  const image = await garden.locator(".paper").evaluate(el => getComputedStyle(el).backgroundImage);
  assert(image.includes(expected), image);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
}

async function checkWithoutScript(browser) {
  const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const resize = await cssViewport(plain);
  await resize(390, 844);
  await plain.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await plain.goto(origin);
  assert.equal(await plain.locator(".pick:visible").count(), 9);
  assert.equal(await plain.locator("#site-menu a:visible").count(), 6);
  assert.equal(await plain.locator("button:visible").count(), 0);
  await plain.goto(origin + "/backyard/");
  assert(await plain.locator("#giscus-comments button").isHidden());
  assert(await plain.locator("#giscus-comments a").isVisible());
  await plain.goto(origin + "/blog/smart-agent/");
  assert(await plain.locator(".lab-demo a[href='/labs/smart-agent/index.html']").isVisible());
  assert.equal(await plain.locator(".lab-demo iframe, .lab-launch:visible").count(), 0);
  await plain.goto(origin + "/blog/search/");
  assert(await plain.locator("noscript a[href='/blog/archives/']").isVisible());
  assert.equal(await plain.locator("form:visible").count(), 0);
  await plain.goto(origin + "/blog/tags/");
  assert.equal(await plain.locator("#filter-tags:visible").count(), 0);
  await plain.goto(origin + "/chores/making/#experiments");
  assert(await plain.locator("#experiments:target").isVisible());
  assert(await plain.locator("#projects").isVisible());
  await plain.emulateMedia({ colorScheme: "light" });
  await plain.goto(origin + "/world/");
  await checkStaticGarden(plain, "light", 768);
  await plain.emulateMedia({ colorScheme: "dark" });
  await checkStaticGarden(plain, "dark", 768);
  await plain.close();
}

let browser;
try {
  browser = await browserType.launch({
    executablePath: engine === "chromium" ? process.env.CHROME_PATH || undefined : undefined,
  });
  console.log(engine, browser.version());
  const viewports = visual ? screens : articles ? [[360,800]]
    : [[320,568], [390,844], [768,1024], [1440,960], [932,430]];
  for (const [w, h] of viewports) {
    await Promise.all(["dark","light"].map(theme => inspect(browser, theme, w, h)));
  }
  if (visual) await writeIndex(browser, engine);
  else if (!articles) await checkWithoutScript(browser);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.stop();
}
