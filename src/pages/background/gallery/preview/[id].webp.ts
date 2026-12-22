import type { APIRoute } from "astro";
import sharp from "sharp";
import { paintings } from "@/components/paintings";

export function getStaticPaths() {
  return Object.values(paintings).flat().map(({ id }) => ({ params: { id } }));
}

// The footer is at most 836 CSS pixels wide. Keep full detail for the dialog.
export const GET: APIRoute = async ({ params }) => {
  const preview = await sharp(`public/background/gallery/${params.id}.webp`)
    .resize({ width: 1080, withoutEnlargement: true })
    .webp({ quality: 72 })
    .toBuffer();
  return new Response(new Uint8Array(preview), { headers: { "Content-Type": "image/webp" } });
};
