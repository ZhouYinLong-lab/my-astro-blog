import { existsSync } from "node:fs";

export const seasons = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
export const paintings: Record<string, string> = {};

for (const season of Object.keys(seasons)) {
  for (const light of ["day", "night"]) {
    const key = `${season}-${light}`;
    for (const ext of ["webp", "avif", "jpg", "png"]) {
      const file = `public/world/seasons/${key}.${ext}`;
      if (existsSync(file)) {
        paintings[key] = file;
        break;
      }
    }
  }
}
