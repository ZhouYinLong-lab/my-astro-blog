import { existsSync, readFileSync, readdirSync } from "node:fs";
import { parse } from "parse5";
import sax from "sax";
import yaml from "js-yaml";

const root = new URL("../dist/", import.meta.url);
const files = new Set(readdirSync(root, { recursive: true, withFileTypes: false })
  .map(path => path.replaceAll("\\", "/")));
const read = path => readFileSync(new URL(path, root), "utf8");
const errors = new Set();
const articles = new Set();
const titles = [];
let images = 0;
let anchors = 0;
const origin = "https://example.invalid";
let pages = 0;
let links = 0;

function check(node, source, ids, references) {
  const attrs = Object.fromEntries((node.attrs ?? []).map(a => [a.name, a.value]));
  if ("data-pagefind-body" in attrs) articles.add(source.slice(0, -"index.html".length));
  if (attrs.id) {
    if (ids.has(attrs.id)) errors.add(source + " 重复 ID " + attrs.id);
    ids.add(attrs.id);
  }
  if (attrs["data-pagefind-meta"] === "title") {
    titles.push(node.childNodes.map(child => child.value).join("").trim());
  }
  if (attrs.href?.startsWith("#") && attrs.href.length > 1) references.add(decodeURIComponent(attrs.href.slice(1)));
  for (const key of ["aria-controls", "aria-labelledby", "aria-describedby"]) {
    if (attrs[key]) for (const id of attrs[key].trim().split(/\s+/)) references.add(id);
  }
  if (node.tagName === "img") {
    if (!("alt" in attrs)) errors.add(source + " 图片缺少 alt " + attrs.src);
    if (attrs.src?.startsWith("/") && !attrs.src.startsWith("//")) {
      images++;
      if (!(Number(attrs.width) > 0 && Number(attrs.height) > 0)) errors.add(source + " 图片缺少尺寸 " + attrs.src);
    }
  }
  const responsive = [attrs.srcset, attrs.imagesrcset]
    .filter(value => value?.startsWith("/"))
    .flatMap(value => value.split(",").map(candidate => candidate.trim().split(/\s+/)[0]));
  for (const target of [attrs.src, attrs.href, attrs.poster, ...responsive]) {
    if (!target || target.startsWith("#")) continue;
    const url = URL.parse(target, origin + "/" + source);
    if (url?.origin !== origin) continue;
    links++;
    const file = decodeURIComponent(url.pathname).slice(1);
    const path = file.endsWith("/") || !file ? file + "index.html" : file;
    if (!files.has(path) && !files.has(path + "/index.html")) errors.add(source + " → " + target);
  }
  for (const child of node.childNodes ?? []) check(child, source, ids, references);
}

// Astro emits redirects as HTML. Keep aliases reachable, but only advertise
// canonical pages in the sitemap. Standalone apps in public/ own their heads.
const site = "https://" + read("CNAME").trim();
const indexed = new Set();
const redirects = new Map();
const pageIds = new Map();

function checkHead(doc, path, route) {
  const head = doc.childNodes.find(n => n.tagName === "html").childNodes.find(n => n.tagName === "head");
  const meta = new Map();
  for (const node of head.childNodes) {
    const a = Object.fromEntries((node.attrs ?? []).map(attr => [attr.name, attr.value]));
    if (node.tagName === "meta") meta.set(a.property || a.name || a["http-equiv"], a.content);
    if (a.rel === "canonical") meta.set("canonical", a.href);
    if (a.type === "application/ld+json") meta.set("schema", JSON.parse(node.childNodes[0].value));
  }
  const noindex = /\bnoindex\b/i.test(meta.get("robots"));
  const refresh = meta.get("refresh");
  if (refresh) {
    const target = new URL(refresh.replace(/^0;\s*url=/i, ""), site + route);
    redirects.set(route, target);
    if (!noindex || target.origin !== site || meta.get("canonical") !== site + target.pathname) {
      errors.add(path + " 跳转目标、规范地址或 noindex 不一致");
    }
    return;
  }
  if (!noindex) indexed.add(route);
  const url = new URL(route, site).href;
  const schema = meta.get("schema");
  const image = URL.parse(meta.get("og:image"));
  if (!image || image.origin !== site || !files.has(decodeURIComponent(image.pathname.slice(1)))) {
    errors.add(path + " 分享图不存在");
  }
  if (meta.get("canonical") !== url || meta.get("og:url") !== url || schema?.url !== url
    || !meta.get("description") || meta.get("og:description") !== schema?.description
    || meta.get("og:title") !== schema?.headline || meta.get("og:image") !== schema?.image) {
    errors.add(path + " 规范地址、分享信息或结构化数据不一致");
  }
  if (articles.has(route.slice(1)) && (schema?.["@type"] !== "BlogPosting"
    || meta.get("og:type") !== "article" || !schema.datePublished
    || schema.datePublished !== meta.get("article:published_time"))) errors.add(path + " 文章元数据缺失");
}

for (const path of files) {
  if (path.endsWith(".html")) {
    pages++;
    const ids = new Set();
    const references = new Set();
    const doc = parse(read(path));
    check(doc, path, ids, references);
    const route = "/" + path.replace(/index\.html$/, "");
    pageIds.set(route, ids);
    if (!existsSync(new URL("../public/" + path, import.meta.url))) checkHead(doc, path, route);
    for (const id of references) {
      anchors++;
      if (!ids.has(id)) errors.add(path + " 缺少锚点或无障碍引用 #" + id);
    }
  }
}

for (const [alias, target] of redirects) {
  const route = decodeURIComponent(target.pathname);
  if (!indexed.has(route) || (target.hash && !pageIds.get(route)?.has(decodeURIComponent(target.hash.slice(1))))) {
    errors.add(alias + " 跳转到未收录页面或缺少目标锚点 " + target.href);
  }
}

// Validate each XML document strictly. Keep only direct child fields of the
// selected entries so embedded HTML in RSS bodies never counts as a link.
function xmlRows(path, selector) {
  const parser = sax.parser(true);
  const stack = [];
  const rows = [];
  let row;
  parser.onopentag = ({ name }) => {
    stack.push(name);
    if (stack.join("/") === selector) row = {};
  };
  parser.ontext = parser.oncdata = text => {
    if (row && stack.slice(0, -1).join("/") === selector) {
      const key = stack.at(-1);
      if (["loc", "link", "guid"].includes(key)) row[key] = (row[key] || "") + text;
    }
  };
  parser.onclosetag = () => {
    if (stack.join("/") === selector) {
      rows.push(row);
      row = undefined;
    }
    stack.pop();
  };
  parser.write(read(path)).close();
  if (!rows.length) throw new Error(path + " 未找到 " + selector);
  return rows;
}
function localPath(link) {
  const url = new URL(link);
  if (url.origin !== site || url.search || url.hash) errors.add("收录地址异常 " + link);
  return decodeURIComponent(url.pathname);
}
const listed = new Set();
if (!read("robots.txt").includes(site + "/sitemap-index.xml")) errors.add("robots.txt 未声明站点地图");
for (const { loc } of xmlRows("sitemap-index.xml", "sitemapindex/sitemap")) {
  const file = localPath(loc).slice(1);
  if (!/^sitemap-\d+\.xml$/.test(file)) throw new Error("异常站点地图 " + file);
  for (const { loc: link } of xmlRows(file, "urlset/url")) {
    const route = localPath(link);
    if (listed.has(route) || !indexed.has(route)) errors.add("站点地图重复收录或不应收录 " + route);
    listed.add(route);
  }
}
for (const route of indexed) if (!listed.has(route)) errors.add("站点地图缺少 " + route);

const feed = new Set();
for (const { link, guid } of xmlRows("rss.xml", "rss/channel/item")) {
  const path = localPath(link).slice(1);
  if (guid !== link || feed.has(path)) errors.add("订阅链接重复或 GUID 不一致 " + path);
  feed.add(path);
}
const content = new URL("../src/content/blog/", import.meta.url);
const expected = readdirSync(content, { recursive: true })
  .filter(file => /\.mdx?$/.test(file) && !file.startsWith("_"))
  .flatMap(file => {
    const source = readFileSync(new URL(file.replaceAll("\\", "/"), content), "utf8");
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
    const { draft, title } = yaml.load(frontmatter[1]);
    return draft ? [] : [title.trim()];
  });
if (!articles.size || articles.size !== expected.length) {
  errors.add(`应发布 ${expected.length} 篇，实际生成 ${articles.size} 篇`);
}
// Compare the full multiset. Equal counts alone cannot detect a draft replacing a public post.
if (JSON.stringify(expected.sort()) !== JSON.stringify(titles.sort())) {
  errors.add("构建后的文章标题与公开源文件不匹配，请检查草稿和发布范围");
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
  console.log(`验证通过，共 ${pages} 个 HTML 文件，${listed.size} 个收录页面，${redirects.size} 个跳转，${links} 处站内引用，${anchors} 处页面内引用，${images} 张本地图片，${articles.size} 篇文章及其 RSS 条目和分享图。`);
}
