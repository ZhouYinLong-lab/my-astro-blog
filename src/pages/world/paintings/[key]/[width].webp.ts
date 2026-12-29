import type { APIRoute } from "astro";
import sharp from "sharp";
import { paintings } from "@/components/world/paintings";

export function getStaticPaths() {
  return Object.entries(paintings).flatMap(([key, file]) => [768, 1223].map(width => ({
    params: { key, width: String(width) }, props: { file, width },
  })));
}

export const GET: APIRoute<{ file: string; width: number }> = async ({ props }) => {
  const image = await sharp(props.file).resize(props.width).webp({ quality: 90 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
};
