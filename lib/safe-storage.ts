"use client";

import type { StateStorage } from "zustand/middleware";

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22 ||
    e.code === 1014
  );
}

/**
 * Evict expendable localStorage caches (e.g. cached research packs) to reclaim
 * quota without losing user progress, notes, XP, or streaks.
 */
function evictExpendableCaches(): number {
  if (typeof window === "undefined") return 0;
  let removed = 0;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (key.startsWith("fey-research-v") || key.startsWith("fey_research_")) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
      removed++;
    }
  } catch {
    // Ignore storage enumeration failures
  }
  return removed;
}

/**
 * Recursively strip large inline `data:` media strings (e.g. base64 audio or
 * images) from a JSON string so a Zustand store payload can still be persisted
 * when localStorage is near its ~5MB origin limit.
 */
function stripInlineDataUris(rawJson: string): string | null {
  try {
    const parsed = JSON.parse(rawJson);
    const cleaned = JSON.stringify(parsed, (key, val) => {
      if (
        typeof val === "string" &&
        val.startsWith("data:") &&
        val.length > 4096 &&
        (key === "audioBase64" || key === "audioData" || key === "audioUrl" || key === "imageUrl" || key === "imageData")
      ) {
        return undefined;
      }
      return val;
    });
    return cleaned !== rawJson ? cleaned : null;
  } catch {
    return null;
  }
}

/**
 * Quota-resilient StateStorage for Zustand `persist`.
 * Never throws `QuotaExceededError` into React event handlers.
 */
export const safeLocalStorage: StateStorage = {
  getItem: (name: string): string | null => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string): void => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
      return;
    } catch (err) {
      if (!isQuotaError(err)) {
        console.warn(`[safeLocalStorage] Failed to write "${name}":`, err);
        return;
      }
    }

    // Recovery 1: Evict expendable research caches and retry
    evictExpendableCaches();
    try {
      window.localStorage.setItem(name, value);
      return;
    } catch {
      // Still full — continue to Recovery 2
    }

    // Recovery 2: Strip oversized inline data: URIs from this payload and retry
    const slimmed = stripInlineDataUris(value);
    if (slimmed) {
      try {
        window.localStorage.setItem(name, slimmed);
        return;
      } catch {
        // Still full — fall through
      }
    }

    console.warn(
      `[safeLocalStorage] Storage quota exceeded while persisting "${name}". In-memory state was preserved.`
    );
  },
  removeItem: (name: string): void => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Ignore
    }
  },
};
