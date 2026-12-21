"use client";

import { useSyncExternalStore } from "react";

function subscribe(l: () => void) {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
}

/** False when the browser knows it has no connection. */
export const isOnline = () => typeof navigator === "undefined" || navigator.onLine !== false;

export const useOnline = () => useSyncExternalStore(subscribe, isOnline, () => true);
