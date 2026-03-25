"use client";

import { useCallback } from "react";

/**
 * A safe wrapper around navigator.vibrate that prevents SSR errors
 * and gracefully degrades on devices without haptic support (like iOS Safari in some contexts, or Desktop).
 */
export function useHaptics() {
  const vibrate = useCallback((pattern: number | number[]) => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch (err) {
        // Ignore devices that block it
      }
    }
  }, []);

  const selection = useCallback(() => vibrate(10), [vibrate]);
  const light = useCallback(() => vibrate(15), [vibrate]);
  const medium = useCallback(() => vibrate(20), [vibrate]);
  const success = useCallback(() => vibrate([10, 20, 10]), [vibrate]);
  const error = useCallback(() => vibrate([15, 30, 10]), [vibrate]);

  return { vibrate, selection, light, medium, success, error };
}
