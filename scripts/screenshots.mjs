import { cssViewport } from "./viewport.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const pages = [
  ["home", "首页", "/"],
  ["library", "文章", "/blog/"],
  ["archive", "归档", "/blog/archives/"],
  ["tags", "标签", "/blog/tags/"],
  ["categories", "分类", "/blog/categories/"],
  ["search", "正文检索", "/blog/search/?q=抛硬币"],
  ["read", "随笔", "/blog/火苗越过手套-风从侧面吹来/"],
  ["essay", "诗歌", "/blog/兰波-我的流浪/"],
  ["math", "公式和代码", "/blog/bayesian-mcmc/"],
  ["work", "造物录", "/chores/making/"],
  ["author", "居士自序", "/about/"],
  ["friends", "友链", "/friend/"],
  ["parlor", "会客间", "/backyard/"],
  ["tools", "别苑杂务", "/chores/"],
  ["gallery", "画廊", "/chores/gallery/"],
  ["calendar", "写作日历", "/chores/heatmap/"],
  ["spring", "春", "/world/"],
  ["summer", "夏", "/world/"],
  ["autumn", "秋", "/world/"],
  ["winter", "冬", "/world/"],
  ["garden", "语义花园", "/chores/garden/"],
  ["map", "旅蚁足迹", "/chores/map/"],
];

const folderFor = engine => engine === "chromium" ? "test-results/pages" : "test-results/pages-" + engine;
export const screens = [[390, 844], [1440, 960]];

export async function capturePages(page, open, audit, theme, width, engine) {
  const output = folderFor(engine);
  const folder = `${output}/${width}-${theme}`;
  await mkdir(folder, { recursive: true });
  for (const [id, , path] of pages) {
    if (path === "/world/") {
      await page.evaluate(({ id, theme }) => {
        localStorage.setItem("garden.season", id);
        localStorage.setItem("garden.light", theme === "dark" ? "night" : "day");
      }, { id, theme });
    }
    await open(path);
    if (path === "/world/") await page.locator(`.paper img[src*="${id}-"]`).waitFor();
    if (id === "search") await page.locator(".lib-result").first().waitFor();
    if (id === "map" || id === "garden") await page.locator("aside summary").press("Enter");
    // Only force below-the-fold images for the full-page render. This is
    // separate from the first-visit resource tests in browser.mjs.
    await page.evaluate(async () => {
      const local = [...document.images].filter(img =>
        img.getClientRects().length && img.src && new URL(img.src).origin === location.origin);
      await Promise.all(local.map(img => {
        img.loading = "eager";
        return img.decode();
      }));
      await document.fonts.ready;
      window.scrollTo(0, 0);
    });
    await audit();
    await page.screenshot({
      path: `${folder}/${id}.jpg`, fullPage: true, quality: 88, animations: "disabled", timeout: 30000,
    });
  }
  console.log(`${folder} · ${pages.length} 张截图`);
}

export async function writeIndex(browser, engine) {
  const output = folderFor(engine);
  const columns = screens.flatMap(([w]) => [[w, "light", "浅色"], [w, "dark", "深色"]]);
  const headings = columns.map(([w, , mode]) => `<th>${w}px · ${mode}</th>`).join("");
  const rows = pages.map(([id, name]) => {
    const cells = columns.map(([w, theme, mode]) => {
      const file = `${w}-${theme}/${id}.jpg`;
      return `<td><a href="${file}"><span aria-hidden="true">${w}px · ${mode}</span><img loading="lazy" src="${file}" alt="${name} ${mode} ${w}px"></a></td>`;
    });
    return `<tr><th scope="row">${name}</th>${cells.join("")}</tr>`;
  });
  await writeFile(output + "/index.html", `<!doctype html><html lang="zh-CN">
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>寒柳别苑 · 截图复查</title>
    <style>
      body{color:#20332c;background:#f9f8f3;font:16px/1.6 system-ui;margin:2vw}
      table{border-collapse:collapse;width:100%;table-layout:fixed}
      th,td{border:1px solid #bac8c2;padding:.4rem}
      thead{position:sticky;top:0;background:#edf2ee}th:first-child{width:12%}
      img{width:100%;height:clamp(90px,15vw,250px);object-fit:cover;object-position:top;display:block}
      a{display:block;color:inherit;text-decoration:none}a:focus-visible{outline:3px solid #973921}
      td span{display:none}
      @media(max-width:760px){
        body{margin:4vw}h1{font-size:1.45rem}
        table,tbody{display:block}thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
        tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem;margin-bottom:1.4rem}
        th:first-child{width:auto;grid-column:1/-1;text-align:left;background:#edf2ee}
        td{padding:.3rem}td span{display:block;font-size:.84rem;padding-bottom:.3rem}
        img{height:clamp(115px,38vw,225px)}
      }
    </style>
    <h1>寒柳别苑 · 截图复查</h1>
    <p>${engine} ${browser.version()} · 点击预览可查看整页。截图期间屏蔽外部请求，地图仅检查导航和说明面板。</p>
    <table><thead><tr><th>页面</th>${headings}</tr></thead><tbody>${rows.join("")}</tbody></table></html>`);
  // Check the generated links in a real file:// context, including the narrow layout.
  const index = await browser.newPage();
  try {
    await index.goto(pathToFileURL(output + "/index.html").href);
    const resize = await cssViewport(index);
    const pics = await index.locator("td a").evaluateAll(links => links.map(link => {
      const img = link.querySelector("img");
      return [link.href, img.src, img.alt];
    }));
    assert.equal(new Set(pics.map(([href]) => href)).size, pages.length * columns.length);
    assert(pics.every(([href, src, alt]) => href === src && alt));
    // Decode the files from disk, not the source images in the live page.
    // Sequential reads avoid a burst of 88 full-page decodes on small machines.
    for (const [width, height] of screens) {
      const failures = await index.evaluate(async ({ width, height, tolerance }) => {
        const failures = [];
        for (const img of document.querySelectorAll('img[src^="' + width + '-"]')) {
          img.loading = "eager";
          try {
            await img.decode();
            if (Math.abs(img.naturalWidth - width) > tolerance || img.naturalHeight < height - tolerance) {
              failures.push([img.src, img.naturalWidth, img.naturalHeight]);
            }
          } catch { failures.push([img.src, "解码失败"]); }
        }
        return failures;
      }, { width, height, tolerance: engine === "webkit" ? 1 : 0 });
      assert.deepEqual(failures, []);
    }
    for (const width of [320, 390, 768, 1280]) {
      await resize(width, 820);
      assert(await index.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth &&
        [...document.querySelectorAll("td")].every(cell => cell.scrollWidth <= cell.clientWidth + 1)));
    }
  } finally {
    await index.close();
  }
  console.log(`打开 ${output}/index.html 查看全部截图`);
}
