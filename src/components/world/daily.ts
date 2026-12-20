export type Entry = { title: string; href: string; date: string; image: string };

// Editors can pin an existing public article for one date or a recurring month/day.
const occasions: Record<string, { label: string; href: string }> = {};

// Pick from older entries using the visitor's calendar day. No tracking or server state.
export function pickScene(scenes: Entry[], now: Date) {
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  const iso = new Date(day * 86400000).toISOString().slice(0, 10);
  const occasion = occasions[iso] ?? occasions[iso.slice(5)];
  if (occasion) {
    const index = scenes.findIndex(scene => scene.href === occasion.href);
    if (index >= 0) return { index, label: occasion.label };
  }
  const anniversary = scenes.findIndex(scene =>
    scene.date < iso && scene.date.slice(5) === iso.slice(5)
  );
  if (anniversary >= 0) return { index: anniversary, label: "往年今日" };

  const older = scenes.filter(scene => day - Date.parse(scene.date) / 86400000 >= 7);
  const pool = older.length ? older : scenes;
  const seed = Math.imul(day ^ (day >>> 16), 0x9e3779b1) >>> 0;
  const scene = pool[Math.floor((seed / 2 ** 32) * pool.length)];
  return { index: scenes.indexOf(scene), label: older.length ? "今日旧文" : "今日借景" };
}
