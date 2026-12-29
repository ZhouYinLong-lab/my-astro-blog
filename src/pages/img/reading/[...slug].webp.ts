import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { getAllPosts } from "@/utils/blogUtils";
import { coverFile } from "@components/world/cover";

export const getStaticPaths: GetStaticPaths = async () =>
  (await getAllPosts()).flatMap(({ id, data }) => {
    const file = coverFile(data.image);
    return file ? [{ params: { slug: id }, props: { file } }] : [];
  });

// The widest article column is 750px. Keep enough detail for high-DPI screens
// and the full height of the mobile cover (7:4) without serving a multi-MB original.
export const GET: APIRoute<{ file: string }> = async ({ props }) => {
  const image = await sharp(props.file).rotate()
    .resize(1470, 840, { fit: "cover", withoutEnlargement: true })
    .webp({ quality: 83 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
};
