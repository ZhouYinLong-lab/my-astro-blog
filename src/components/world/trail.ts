const trailKey = "garden.read.v1";
const pausedKey = "garden.read.paused";

export function visits(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(trailKey) ?? "[]");
    return Array.isArray(saved) ? saved.filter(id => typeof id === "string").slice(0, 60) : [];
  } catch {
    return [];
  }
}

// null means the origin has no storage access. No recording in that case.
export function paused(): boolean | null {
  try { return localStorage.getItem(pausedKey) === "1"; }
  catch { return null; }
}

export function remember(id: string) {
  if (paused() !== false) return;
  const history = [id, ...visits().filter(other => other !== id)].slice(0, 60);
  try { localStorage.setItem(trailKey, JSON.stringify(history)); } catch { /* Storage unavailable */ }
}

export function isTrailChange(key: string | null) {
  return !key || key === trailKey || key === pausedKey;
}

export function editTrail(action: "clear" | "pause" | "resume") {
  try {
    if (action === "clear") localStorage.removeItem(trailKey);
    else localStorage.setItem(pausedKey, action === "pause" ? "1" : "0");
    return true;
  } catch { return false; }
}
