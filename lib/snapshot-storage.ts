"use client";

import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import {
  createSnapshotCache,
  type SnapshotCache,
  type StorageAdapter,
} from "@/lib/mobile-perf";

function createLocalStorageAdapter(): StorageAdapter {
  return {
    getItem(key: string): string | null {
      if (typeof window === "undefined") return null;
      return window.localStorage.getItem(key);
    },
    setItem(key: string, value: string): void {
      if (typeof window === "undefined") return;
      window.localStorage.setItem(key, value);
    },
    removeItem(key: string): void {
      if (typeof window === "undefined") return;
      window.localStorage.removeItem(key);
    },
    keys(): string[] {
      if (typeof window === "undefined") return [];
      const result: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key) result.push(key);
      }
      return result;
    },
  };
}

function createCapacitorPreferencesAdapter(): StorageAdapter {
  return {
    async getItem(key: string): Promise<string | null> {
      const { value } = await Preferences.get({ key });
      return value ?? null;
    },
    async setItem(key: string, value: string): Promise<void> {
      await Preferences.set({ key, value });
    },
    async removeItem(key: string): Promise<void> {
      await Preferences.remove({ key });
    },
    async keys(): Promise<string[]> {
      const { keys } = await Preferences.keys();
      return keys;
    },
  };
}

let sharedFeedSnapshotCache: SnapshotCache | null = null;

export function getFeedSnapshotCache(): SnapshotCache {
  if (!sharedFeedSnapshotCache) {
    const adapter = Capacitor.isNativePlatform()
      ? createCapacitorPreferencesAdapter()
      : createLocalStorageAdapter();
    sharedFeedSnapshotCache = createSnapshotCache({
      storage: adapter,
      schemaVersion: 1,
      ttlMs: 5 * 60 * 1000,
      maxBytes: 150_000,
      namespace: "ecobid:feed",
    });
  }
  return sharedFeedSnapshotCache;
}

export async function clearUserSnapshots(userId: string): Promise<void> {
  if (!userId || typeof window === "undefined") return;
  await getFeedSnapshotCache().clearUserSnapshots(userId);
}
