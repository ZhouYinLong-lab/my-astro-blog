export type Entry = { title: string; href: string; date: string; image: string };

// Pick from older entries using the visitor's calendar day. No tracking or server state.
export function pickScene(scenes: Entry[], now: Date) {
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  const older = scenes.filter(scene => day - Date.parse(scene.date) / 86400000 >= 7);
  const pool = older.length ? older : scenes;
  const seed = Math.imul(day ^ (day >>> 16), 0x45d9f3b) >>> 0;
  const scene = pool[Math.floor((seed / 2 ** 32) * pool.length)];
  return { index: scenes.indexOf(scene), label: older.length ? "今日旧文" : "今日借景" };
}
