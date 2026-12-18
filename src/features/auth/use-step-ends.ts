"use client";

import { useEffect, useEffectEvent } from "react";

/** Calls `onEnd` when the 5-minute sign-in step runs out, so nobody types a code into a step that is already over. */
export function useStepEnds(endsAt: number | null, onEnd: () => void) {
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    if (endsAt == null) return;
    const id = setTimeout(() => end(), Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(id);
  }, [endsAt]);
}
