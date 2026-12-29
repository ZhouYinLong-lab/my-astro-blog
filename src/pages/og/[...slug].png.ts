import { readFileSync } from "node:fs";
import type { APIRoute, GetStaticPaths } from "astro";
import { createElement as h } from "react";
import satori from "satori";
import sharp from "sharp";
import { SITE_TITLE, USER_NAME } from "@config";
import { getAllPosts } from "@/utils/blogUtils";

// Only published collection IDs generate files. No filesystem paths come from the URL.
export const getStaticPaths: GetStaticPaths = async () =>
  (await getAllPosts()).filter(post => !post.data.draft).map(({ id, data }) => ({
    params: { slug: id },
    props: { title: data.title, date: data.pubDate.toISOString().slice(0, 10) },
  }));

const font = readFileSync("src/styles/mashanzheng.woff");
const background = sharp("public/willow.webp").resize(1200, 400).png().toBuffer();

export const GET: APIRoute<{ title: string; date: string }> = async ({ props }) => {
  const { title, date } = props;
  const caption = h("div", {
    style: { display: "flex", flexDirection: "column", padding: "55px 65px", color: "#203931" },
  },
    h("div", { style: { fontSize: 36, color: "#a6402c" } },
      SITE_TITLE + "   ·   " + USER_NAME + "   /   " + date),
    h("div", { style: { marginTop: 30, fontSize: title.length > 35 ? 52 : 64, lineHeight: 1.35, wordBreak: "break-all", lineClamp: 3 } }, title),
  );
  const svg = await satori(caption, {
    width: 1200, height: 630,
    fonts: [{ name: "Ma Shan Zheng", data: font, weight: 400, style: "normal" }],
  });
  const image = await sharp({
    create: { width: 1200, height: 630, channels: 3, background: "#faeede" },
  }).composite([
    { input: await background, top: 230, left: 0 },
    { input: Buffer.from(svg), top: 0, left: 0 },
  ]).png({ palette: true, quality: 82, effort: 2 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/png" } });
};
