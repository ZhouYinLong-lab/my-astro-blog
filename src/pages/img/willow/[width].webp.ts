import type { APIRoute } from "astro";
import sharp from "sharp";
import { widths } from "@/utils/willow";

export const getStaticPaths = () => widths.map(width => ({ params: { width: String(width) } }));

export const GET: APIRoute = async ({ params }) => {
  const image = await sharp("public/willow.webp")
    .resize(Number(params.width))
    .webp({ quality: 82 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
};
