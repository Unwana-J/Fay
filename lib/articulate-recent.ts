/**
 * Local registry of Online Articulate rooms this device has joined, so Live Arenas
 * can surface rooms you can rejoin. Live room state is always re-fetched from the API.
 */

export interface RecentArticulateRoom {
  code: string;
  name?: string;
  hostName?: string;
  joinedAt: number;
}

const KEY = "fey_articulate_recent_rooms";
const MAX_ROOMS = 10;

export function getRecentArticulateRooms(): RecentArticulateRoom[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((r) => r && typeof r.code === "string") : [];
  } catch {
    return [];
  }
}

export function saveRecentArticulateRoom(entry: Omit<RecentArticulateRoom, "joinedAt">) {
  if (typeof window === "undefined" || !entry.code) return;
  try {
    const code = entry.code.toUpperCase();
    const existing = getRecentArticulateRooms().filter((r) => r.code !== code);
    const next = [{ ...entry, code, joinedAt: Date.now() }, ...existing].slice(0, MAX_ROOMS);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
}

export function removeRecentArticulateRoom(code: string) {
  if (typeof window === "undefined" || !code) return;
  try {
    const upper = code.toUpperCase();
    localStorage.setItem(
      KEY,
      JSON.stringify(getRecentArticulateRooms().filter((r) => r.code !== upper))
    );
  } catch {}
}
