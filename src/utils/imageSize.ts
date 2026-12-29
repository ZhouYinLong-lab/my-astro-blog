import sharp from "sharp";
import { coverFile } from "../components/world/cover";

// Only inspect local images. Never probe an external URL during a build.
export async function imageSize(src: unknown) {
  if (typeof src !== "string" || !/\.(png|jpe?g|webp|avif|gif|svg)(?:[?#]|$)/i.test(src)) return;
  const file = coverFile(src);
  if (!file) return;
  const { autoOrient } = await sharp(file).metadata();
  return autoOrient;
}
