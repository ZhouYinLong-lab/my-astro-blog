import { coverFile } from "@components/world/cover";

/** Resolve a build-time WebP thumbnail path for local card cover images. */
export function postThumbUrl(slug: string, image?: string): string | undefined {
  if (!image) return undefined;
  return coverFile(image) ? `/img/thumbs/${slug}.webp` : image;
}
