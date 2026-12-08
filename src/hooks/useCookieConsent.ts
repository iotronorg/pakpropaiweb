"use client";

import { useSyncExternalStore } from "react";

const CONSENT_KEY = "realtron_cookie_consent";

export type ConsentChoice = "all" | "essential";

interface CookieConsent {
  consent:          ConsentChoice | null;
  analyticsAllowed: boolean;
  marketingAllowed: boolean;
  hasDecided:       boolean;
  accept:           (choice: ConsentChoice) => void;
}

/** Choices made in this tab notify through `listeners`; other tabs through the `storage` event. */
const listeners = new Set<() => void>();
/** The choice made in this page, kept for when localStorage can't be written. */
let chosen: ConsentChoice | null = null;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(): ConsentChoice | null {
  try {
    const stored = localStorage.getItem(CONSENT_KEY);
    return stored === "all" || stored === "essential" ? stored : chosen;
  } catch {
    return chosen; // localStorage unavailable (private browsing, etc.)
  }
}

export function useCookieConsent(): CookieConsent {
  // The server (and the first client render, for hydration) has no choice yet.
  const consent = useSyncExternalStore(subscribe, read, () => null);

  const accept = (choice: ConsentChoice) => {
    chosen = choice;
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // ignore write failures
    }
    listeners.forEach((l) => l());
  };

  return {
    consent,
    analyticsAllowed: consent === "all",
    marketingAllowed: consent === "all",
    hasDecided:       consent !== null,
    accept,
  };
}
