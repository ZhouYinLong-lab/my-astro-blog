import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { getAllPosts } from "@/utils/blogUtils";
import { coverFile } from "@components/world/cover";

export const getStaticPaths: GetStaticPaths = async () =>
  (await getAllPosts()).flatMap(({ id, data }) => {
    const file = coverFile(data.image);
    return file ? [{ params: { slug: id }, props: { file } }] : [];
  });

// Card lists only need compact thumbnails; article detail pages keep full-res paintings.
export const GET: APIRoute<{ file: string }> = async ({ props }) => {
  const thumb = await sharp(props.file)
    .rotate()
    .resize(640, 640, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();

  return new Response(new Uint8Array(thumb), {
    headers: { "Content-Type": "image/webp" },
  });
};
