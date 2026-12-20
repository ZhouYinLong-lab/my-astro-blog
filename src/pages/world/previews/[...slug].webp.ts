import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { getAllPosts } from "@/utils/blogUtils";
import { coverFile } from "@components/world/cover";

export const getStaticPaths: GetStaticPaths = async () =>
  (await getAllPosts()).flatMap(({ id, data }) => {
    const file = !data.draft && coverFile(data.image);
    return file ? [{ params: { slug: id }, props: { file } }] : [];
  });

// Match the pond's SVG viewport. The original cover stays on the article page.
export const GET: APIRoute<{ file: string }> = async ({ props }) => {
  const preview = await sharp(props.file)
    .rotate()
    .resize(690, 330, { fit: "cover", withoutEnlargement: true })
    .webp({ quality: 74 })
    .toBuffer();
  return new Response(new Uint8Array(preview), {
    headers: { "Content-Type": "image/webp" },
  });
};
