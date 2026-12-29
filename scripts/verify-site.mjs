import { readFileSync, readdirSync } from "node:fs";
import { parse } from "parse5";
import yaml from "js-yaml";

const root = new URL("../dist/", import.meta.url);
const files = new Set(readdirSync(root, { recursive: true, withFileTypes: false })
  .map(path => path.replaceAll("\\", "/")));
const read = path => readFileSync(new URL(path, root), "utf8");
const errors = new Set();
const articles = new Set();
const origin = "https://example.invalid";
let pages = 0;
let links = 0;

function check(node, source) {
  const attrs = Object.fromEntries((node.attrs ?? []).map(a => [a.name, a.value]));
  if ("data-pagefind-body" in attrs) articles.add(source.slice(0, -"index.html".length));
  for (const target of [attrs.src, attrs.href, attrs.poster]) {
    if (!target || target.startsWith("#")) continue;
    const url = URL.parse(target, origin + "/" + source);
    if (url?.origin !== origin) continue;
    links++;
    const file = decodeURIComponent(url.pathname).slice(1);
    const path = file.endsWith("/") || !file ? file + "index.html" : file;
    if (!files.has(path) && !files.has(path + "/index.html")) errors.add(source + " → " + target);
  }
  for (const child of node.childNodes ?? []) check(child, source);
}

for (const path of files) {
  if (path.endsWith(".html")) {
    pages++;
    check(parse(read(path)), path);
  }
}

const rss = read("rss.xml");
const feed = new Set([...rss.matchAll(/<item>.*?<link>([^<]+)<\/link>/gs)]
  .map(([,link]) => decodeURIComponent(new URL(link).pathname.slice(1))));
const content = new URL("../src/content/blog/", import.meta.url);
const expected = readdirSync(content, { recursive: true })
  .filter(file => /\.mdx?$/.test(file) && !file.startsWith("_"))
  .filter(file => {
    const source = readFileSync(new URL(file.replaceAll("\\", "/"), content), "utf8");
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
    return !yaml.load(frontmatter[1]).draft;
  });
if (!articles.size || articles.size !== expected.length) {
  errors.add(`应发布 ${expected.length} 篇，实际生成 ${articles.size} 篇`);
}
for (const path of articles) {
  if (!feed.has(path)) errors.add("订阅缺少文章 " + path);
  const og = "og/" + path.slice("blog/".length, -1) + ".png";
  if (!files.has(og)) errors.add("缺少分享图 " + og);
}
for (const path of feed) if (!articles.has(path)) errors.add("订阅含有未知文章 " + path);
for (const path of ["pagefind/pagefind.js","sitemap-index.xml","robots.txt","404.html","CNAME"]) {
  if (!files.has(path)) errors.add("缺少文件 " + path);
}
if (errors.size) {
  console.error([...errors].join("\n"));
  process.exitCode = 1;
} else {
  console.log(`验证通过，共 ${pages} 个 HTML 文件，${links} 处站内引用，${articles.size} 篇文章及其 RSS 条目和分享图。`);
}
