"use client";

import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useEffect, useRef, useState } from "react";
import {
  resolveRuntimeActivity,
  type RuntimeActivityState,
} from "@/lib/mobile-perf";

export interface UseRuntimeActivityOptions {
  debounceMs?: number;
  syncDocumentDataset?: boolean;
  onActivityChange?: (state: RuntimeActivityState) => void;
}

const DEFAULT_DEBOUNCE_MS = 120;

export function useRuntimeActivity(
  options: UseRuntimeActivityOptions = {},
): RuntimeActivityState {
  const {
    debounceMs = DEFAULT_DEBOUNCE_MS,
    syncDocumentDataset = true,
    onActivityChange,
  } = options;

  const [activity, setActivity] = useState<RuntimeActivityState>(() =>
    resolveRuntimeActivity({
      isAppActive: true,
      isDocumentHidden:
        typeof document !== "undefined" ? document.hidden : false,
    }),
  );

  const onActivityChangeRef = useRef(onActivityChange);
  onActivityChangeRef.current = onActivityChange;

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    let isAppActive = true;
    let isDocumentHidden = document.hidden;
    let lastActiveState = resolveRuntimeActivity({
      isAppActive,
      isDocumentHidden,
    }).isActive;
    let timerId: number | null = null;
    let removed = false;
    let appListenerHandle: { remove: () => Promise<void> } | null = null;

    const applyState = (next: RuntimeActivityState) => {
      if (syncDocumentDataset) {
        document.documentElement.dataset.tabHidden = next.shouldPauseAnimations
          ? "true"
          : "false";
      }
      setActivity(next);
      onActivityChangeRef.current?.(next);
    };

    const scheduleSync = () => {
      const next = resolveRuntimeActivity({ isAppActive, isDocumentHidden });
      if (next.isActive === lastActiveState && timerId === null) {
        return;
      }

      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }

      // Pause immediately when backgrounding; debounce rapid foreground resumes
      if (!next.isActive) {
        if (next.isActive !== lastActiveState) {
          lastActiveState = next.isActive;
          applyState(next);
        }
        return;
      }

      timerId = window.setTimeout(() => {
        timerId = null;
        if (removed) return;
        const resolved = resolveRuntimeActivity({
          isAppActive,
          isDocumentHidden,
        });
        if (resolved.isActive !== lastActiveState) {
          lastActiveState = resolved.isActive;
          applyState(resolved);
        }
      }, debounceMs);
    };

    if (syncDocumentDataset) {
      document.documentElement.dataset.tabHidden = !lastActiveState
        ? "true"
        : "false";
    }

    const handleVisibilityChange = () => {
      isDocumentHidden = document.hidden;
      scheduleSync();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    if (Capacitor.isNativePlatform()) {
      void App.addListener("appStateChange", ({ isActive }) => {
        if (removed) return;
        isAppActive = isActive;
        scheduleSync();
      })
        .then((handle) => {
          if (removed) {
            void handle.remove().catch(() => {});
          } else {
            appListenerHandle = handle;
          }
        })
        .catch(() => {});
    }

    return () => {
      removed = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (appListenerHandle) {
        void appListenerHandle.remove().catch(() => {});
        appListenerHandle = null;
      }
      if (syncDocumentDataset) {
        delete document.documentElement.dataset.tabHidden;
      }
    };
  }, [debounceMs, syncDocumentDataset]);

  return activity;
}
