import { existsSync } from "node:fs";
import { join } from "node:path";

// The map and the static preview route must agree on eligible local covers.
export function coverFile(image?: string) {
  if (!image?.startsWith("/") || image.startsWith("//")) return;
  const path = image.split(/[?#]/, 1)[0];
  if (path.includes("\\") || path.split("/").includes("..")) return;
  const file = join(process.cwd(), "public", path);
  if (existsSync(file)) return file;
}
