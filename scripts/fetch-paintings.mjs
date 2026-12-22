#!/usr/bin/env node
/**
 * Fetch dated public-domain paintings from Wikimedia Commons,
 * classify them into light (day) / dark (night) by image luminance,
 * generate main + soft WebP assets, and update src/components/paintings.ts.
 *
 * Usage:
 *   node scripts/fetch-paintings.mjs              # fetch ~25 light + ~25 dark
 *   node scripts/fetch-paintings.mjs --per-mode 40
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const GALLERY_DIR = join(ROOT, "public", "background", "gallery");
const SOFT_DIR = join(GALLERY_DIR, "soft");
const PAINTINGS_TS = join(ROOT, "src", "components", "paintings.ts");

const args = process.argv.slice(2);
const perModeIdx = args.indexOf("--per-mode");
const PER_MODE = perModeIdx !== -1 ? Number(args[perModeIdx + 1]) || 25 : 25;

mkdirSync(GALLERY_DIR, { recursive: true });
mkdirSync(SOFT_DIR, { recursive: true });

const QUERIES = {
  light: [
    "Claude Monet landscape oil painting",
    "Camille Pissarro landscape painting",
    "Vincent van Gogh landscape wheatfield",
    "John Constable landscape painting",
  ],
  dark: [
    "nocturne moonlight painting",
    "night landscape oil painting",
    "moonlight sea painting",
    "Aert van der Neer moonlight",
  ],
};

function parseExistingPaintings() {
  const src = readFileSync(PAINTINGS_TS, "utf8");
  const lightMatch = src.match(/light:\s*\[([\s\S]*?)\],\s*dark:/);
  const darkMatch = src.match(/dark:\s*\[([\s\S]*?)\],\s*\};/);

  const parseList = (block) => {
    if (!block) return [];
    const items = [];
    const re = /\{\s*id:\s*"([^"]+)",\s*label:\s*"([^"]+)",\s*year:\s*"([^"]+)",\s*focus:\s*(\d+)\s*\}/g;
    let m;
    while ((m = re.exec(block)) !== null) {
      items.push({ id: m[1], label: m[2], year: m[3], focus: Number(m[4]) });
    }
    return items;
  };

  return {
    light: parseList(lightMatch?.[1]),
    dark: parseList(darkMatch?.[1]),
  };
}

function writePaintingsTs(data) {
  const formatItem = (p) =>
    `    { id: ${JSON.stringify(p.id)}, label: ${JSON.stringify(p.label)}, year: ${JSON.stringify(p.year)}, focus: ${p.focus} },`;

  const out = `// Files and museum credits are listed in public/background/gallery/README.md.
export const paintings = {
  light: [
${data.light.map(formatItem).join("\n")}
  ],
  dark: [
${data.dark.map(formatItem).join("\n")}
  ],
};
`;
  writeFileSync(PAINTINGS_TS, out, "utf8");
}

async function ensureSoftForExisting(existing) {
  const all = [...existing.light, ...existing.dark];
  let created = 0;
  for (const item of all) {
    const mainFile = join(GALLERY_DIR, `${item.id}.webp`);
    const softFile = join(SOFT_DIR, `${item.id}.webp`);
    if (existsSync(mainFile) && !existsSync(softFile)) {
      await sharp(mainFile)
        .resize(640, 640, { fit: "inside", withoutEnlargement: true })
        .blur(12)
        .webp({ quality: 70 })
        .toFile(softFile);
      created++;
    }
  }
  if (created > 0) {
    console.log(`[soft] Generated ${created} missing soft/*.webp files for existing paintings.`);
  }
}

async function searchCommons(query, offset = 0) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", `${query} filetype:bitmap`);
  url.searchParams.set("gsrlimit", "25");
  url.searchParams.set("gsroffset", String(offset));
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|size|mime|extmetadata");
  url.searchParams.set("iiurlwidth", "1600");

  const res = await fetch(url, {
    headers: { "User-Agent": "HanliuBiyuanGalleryBot/1.0 (https://github.com/ZhouYinLong-lab/my-astro-blog)" },
  });
  if (!res.ok) throw new Error(`Commons API ${res.status}`);
  const data = await res.json();
  return Object.values(data.query?.pages || {});
}

async function measureLuminance(buffer) {
  const stats = await sharp(buffer).stats();
  const [r, g, b] = stats.channels.map((c) => c.mean);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function cleanTitle(rawTitle) {
  return rawTitle
    .replace(/^File:/i, "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 34);
}

async function processArtwork(page, targetMode, seenIds) {
  const info = page.imageinfo?.[0];
  if (!info || !info.thumburl) return null;
  if (!info.width || !info.height || info.width < 1000 || info.width <= info.height) return null;
  const metadata = info.extmetadata;
  if (!["Public domain", "CC0"].includes(metadata?.LicenseShortName?.value)) return null;
  // Only accept a single precise inception date. EXIF and upload dates can be centuries later.
  const date = metadata?.DateTimeOriginal?.value ?? "";
  const inception = date.match(/date QS:P571,\+(\d{4})-\d\d-\d\dT00:00:00Z\/(?:9|10|11)(?=<|$)/);
  if (!inception || date.split("date QS:")[0].replace(/<[^>]+>/g, "").trim() !== inception[1]) return null;

  const id = `wc${page.pageid}`;
  if (seenIds.has(id)) return null;

  const res = await fetch(info.thumburl, {
    headers: { "User-Agent": "HanliuBiyuanGalleryBot/1.0 (https://github.com/ZhouYinLong-lab/my-astro-blog)" },
  });
  if (!res.ok) return null;

  const buf = Buffer.from(await res.arrayBuffer());
  const luma = await measureLuminance(buf);
  if (targetMode === "light" && luma < 105) return null;
  if (targetMode === "dark" && luma > 105) return null;

  const mainFile = join(GALLERY_DIR, `${id}.webp`);
  const softFile = join(SOFT_DIR, `${id}.webp`);

  await sharp(buf)
    .rotate()
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(mainFile);

  await sharp(buf)
    .rotate()
    .resize(640, 640, { fit: "inside", withoutEnlargement: true })
    .blur(12)
    .webp({ quality: 70 })
    .toFile(softFile);

  seenIds.add(id);
  return {
    id,
    label: cleanTitle(page.title),
    year: inception[1],
    focus: 48,
  };
}

async function main() {
  const existing = parseExistingPaintings();
  await ensureSoftForExisting(existing);

  const seenIds = new Set([...existing.light, ...existing.dark].map((p) => p.id));
  const added = { light: 0, dark: 0 };

  for (const mode of ["light", "dark"]) {
    console.log(`\nFetching up to ${PER_MODE} ${mode} paintings from Wikimedia Commons...`);
    for (const q of QUERIES[mode]) {
      if (added[mode] >= PER_MODE) break;
      let pages;
      try {
        pages = await searchCommons(q);
      } catch (err) {
        console.warn(`Query failed (${q}): ${err.message}`);
        continue;
      }
      for (const page of pages) {
        if (added[mode] >= PER_MODE) break;
        try {
          const item = await processArtwork(page, mode, seenIds);
          if (item) {
            existing[mode].push(item);
            added[mode]++;
            console.log(`  [${mode} ${added[mode]}/${PER_MODE}] ${item.id} - ${item.label}`);
          }
        } catch {
          // Skip individual image fetch/decode errors
        }
      }
    }
  }

  writePaintingsTs(existing);
  console.log(
    `\nDone! Added ${added.light} light + ${added.dark} dark paintings. Total: ${existing.light.length} light, ${existing.dark.length} dark.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
