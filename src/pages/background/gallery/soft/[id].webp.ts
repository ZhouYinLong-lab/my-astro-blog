import type { APIRoute } from "astro";
import sharp from "sharp";
import { paintings } from "@/components/paintings";

// Astro renders one small backdrop per painting during the static build.
export function getStaticPaths() {
  return Object.values(paintings).flat().map(({ id }) => ({ params: { id } }));
}

export const GET: APIRoute = async ({ params }) => {
  const image = await sharp(`public/background/gallery/${params.id}.webp`)
    .resize(144)
    .blur(2.4)
    .webp({ quality: 85 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
};
