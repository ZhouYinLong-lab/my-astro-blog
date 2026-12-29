import type { APIRoute } from "astro";
import rss from "@astrojs/rss";
import { marked } from "marked";
import { parseFragment, serialize, type DefaultTreeAdapterMap } from "parse5";
import { SITE_DESCRIPTION, SITE_LANGUAGE, SITE_TITLE, USER_NAME } from "@config";
import { getAllPosts, sortPostsByDate } from "@/utils/blogUtils";

const elements = new Set("a blockquote br code del div em h1 h2 h3 h4 h5 h6 hr img li ol p pre span strong table tbody td th thead tr ul".split(" "));

// Feed readers cannot hydrate MDX islands. Keep text and static media only.
async function feedBody(source: string, url: URL) {
  const markdown = source
    .replace(/^import .+ from ["'][^"']+["'];?\s*$/gm, "")
    .replace(/^<\/?[A-Z][a-zA-Z0-9]*(?:\s[^>]*)?\/?>[ \t]*$/gm, "");
  const tree = parseFragment(await marked(markdown));
  function clean(parent: DefaultTreeAdapterMap["parentNode"]) {
    parent.childNodes = parent.childNodes.filter(node => {
      if (!("tagName" in node)) return node.nodeName === "#text";
      if (["script","style","iframe","svg","template","object","form"].includes(node.tagName)) return false;
      if (!elements.has(node.tagName)) node.tagName = node.nodeName = "div";
      node.attrs = node.attrs.filter(attr => {
        if (attr.name === "alt" || attr.name === "title") return true;
        if (attr.name !== "src" && attr.name !== "href") return false;
        const target = URL.parse(attr.value, url);
        if (!target || !["https:","http:","mailto:"].includes(target.protocol)) return false;
        attr.value = target.href;
        return true;
      });
      if (node.tagName === "img" && node.attrs.some(a => a.name === "src" && /\.(mp4|webm)$/i.test(a.value))) return false;
      clean(node);
      return true;
    });
  }
  clean(tree);
  return serialize(tree) + '<p><a href="' + url.href + '">阅读原文与互动内容 ↗</a></p>';
}

const xml = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");

export const GET: APIRoute = async ({ site }) => {
  const posts = sortPostsByDate(await getAllPosts()).filter(p => !p.data.draft);
  const items = await Promise.all(posts.map(async ({ id, data, body }) => {
    const url = new URL("/blog/" + id + "/", site);
    const media = data.image
      ? '<media:content url="' + xml(new URL(data.image, site).href) + '" medium="image" />' : "";
    return {
      title: data.title,
      description: data.description,
      pubDate: data.pubDate,
      link: url.href,
      guid: url.href,
      content: await feedBody(body ?? "", url),
      customData: media + "<dc:creator>" + xml(data.author ?? USER_NAME) + "</dc:creator>",
    };
  }));
  return rss({
    title: SITE_TITLE, description: SITE_DESCRIPTION, site: site!, items,
    customData: "<language>" + SITE_LANGUAGE + "</language>",
    xmlns: { dc: "http://purl.org/dc/elements/1.1/", media: "http://search.yahoo.com/mrss/" },
  });
};
