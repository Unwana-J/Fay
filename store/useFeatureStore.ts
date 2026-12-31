"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  FeatureFlags,
  DEFAULT_FEATURE_FLAGS,
  FeatureFlagsStorageStatus,
} from "@/lib/feature-flags";

interface FeatureStoreState {
  features: FeatureFlags;
  isLoading: boolean;
  lastFetchedAt: number | null;
  error: string | null;
  storageStatus: FeatureFlagsStorageStatus | null;

  // Actions
  fetchFeatures: () => Promise<FeatureFlags>;
  fetchAdminFeatures: () => Promise<FeatureFlags>;
  setFeature: (key: keyof FeatureFlags, enabled: boolean) => Promise<boolean>;
  resetAllFeatures: () => Promise<boolean>;
  setLocalFeatures: (features: FeatureFlags) => void;
}

const BROADCAST_CHANNEL_NAME = "fey_feature_flags_sync";

export const useFeatureStore = create<FeatureStoreState>()(
  persist(
    (set, get) => ({
      features: { ...DEFAULT_FEATURE_FLAGS },
      isLoading: false,
      lastFetchedAt: null,
      error: null,
      storageStatus: null,

      fetchFeatures: async () => {
        try {
          set({ isLoading: true, error: null });
          const res = await fetch("/api/features", {
            cache: "no-store",
          });
          if (res.ok) {
            const data = await res.json();
            if (data.success && data.features) {
              set({
                features: data.features,
                lastFetchedAt: Date.now(),
                isLoading: false,
              });
              return data.features;
            }
          }
          set({ isLoading: false });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Failed to fetch features";
          console.warn("Failed to fetch feature flags from server:", err);
          set({ error: message, isLoading: false });
        }
        return get().features;
      },

      fetchAdminFeatures: async () => {
        try {
          set({ isLoading: true, error: null });
          const res = await fetch("/api/admin/features", {
            cache: "no-store",
          });
          if (res.ok) {
            const data = await res.json();
            if (data.success && data.features) {
              set({
                features: data.features,
                storageStatus: data.storage || null,
                lastFetchedAt: Date.now(),
                isLoading: false,
                error: data.storage?.lastError || null,
              });
              return data.features;
            }
          }
          set({ isLoading: false });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Failed to fetch admin features";
          console.warn("Failed to fetch admin feature flags:", err);
          set({ error: message, isLoading: false });
        }
        return get().features;
      },

      setFeature: async (key: keyof FeatureFlags, enabled: boolean) => {
        // Optimistic local update
        const current = get().features;
        const optimistic = { ...current, [key]: enabled };
        set({ features: optimistic, error: null });

        const broadcast = (payload: FeatureFlags) => {
          if (typeof window !== "undefined" && "BroadcastChannel" in window) {
            try {
              const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
              channel.postMessage({ type: "SYNC_FEATURES", features: payload });
              channel.close();
            } catch {
              // Ignore channel errors
            }
          }
        };

        broadcast(optimistic);

        try {
          const res = await fetch("/api/admin/features", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key, enabled }),
          });

          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success && data.features) {
            set({ features: data.features, lastFetchedAt: Date.now(), error: null });
            broadcast(data.features);
            return true;
          }

          // Revert on failure and surface persistence error
          set({
            features: current,
            error: data.error || "Failed to save feature flag to database.",
          });
          broadcast(current);
          return false;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Network error while saving feature flag.";
          console.error("Failed to persist feature flag update:", err);
          set({
            features: current,
            error: message,
          });
          broadcast(current);
          return false;
        }
      },

      resetAllFeatures: async () => {
        try {
          set({ error: null });
          const res = await fetch("/api/admin/features", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "reset" }),
          });

          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success && data.features) {
            set({ features: data.features, lastFetchedAt: Date.now(), error: null });

            if (typeof window !== "undefined" && "BroadcastChannel" in window) {
              try {
                const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
                channel.postMessage({ type: "SYNC_FEATURES", features: data.features });
                channel.close();
              } catch {
                // Ignore channel errors
              }
            }
            return true;
          }
          set({ error: data.error || "Failed to reset feature flags in database." });
          return false;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Network error while resetting feature flags.";
          console.error("Failed to reset features:", err);
          set({ error: message });
          return false;
        }
      },

      setLocalFeatures: (features: FeatureFlags) => {
        set({ features, lastFetchedAt: Date.now() });
      },
    }),
    {
      name: "fey_feature_store_v1",
      partialize: (state) => ({
        features: state.features,
        lastFetchedAt: state.lastFetchedAt,
      }),
    }
  )
);

// Tab synchronization setup on client
if (typeof window !== "undefined" && "BroadcastChannel" in window) {
  try {
    const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.onmessage = (event) => {
      if (event.data?.type === "SYNC_FEATURES" && event.data.features) {
        useFeatureStore.getState().setLocalFeatures(event.data.features);
      }
    };
  } catch {
    // Graceful fallback
  }
}
