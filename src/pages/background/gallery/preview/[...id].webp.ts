import type { APIRoute } from "astro";
import sharp from "sharp";
import { paintings } from "@/components/paintings";

export function getStaticPaths() {
  return Object.values(paintings).flat().flatMap(({ id }) =>
    [480, 960].map(width => ({
      params: { id: width === 480 ? `small/${id}` : id },
      props: { width, id },
    }))
  );
}

// Keep existing preview URLs for dense screens. The dialog still uses the original.
export const GET: APIRoute<{ id: string; width: number }> = async ({ props }) => {
  const preview = await sharp(`public/background/gallery/${props.id}.webp`)
    .resize({ width: props.width })
    .webp({ quality: 72 })
    .toBuffer();
  return new Response(new Uint8Array(preview), { headers: { "Content-Type": "image/webp" } });
};
