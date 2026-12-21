/**
 * Workspace motion helpers (UX-AUD-009, owner 2026-12-17: option A, "Quiet confidence"). Motion only
 * explains a change: a few rows added or removed, a number that changed, a save that worked. Never on a
 * first load, a page change or a new filter (the content just fades in, `animate-ds-content-in`).
 * Animations are CSS (`src/styles/tokens.css`); `prefers-reduced-motion` shortens them to nothing
 * (globals.css), and the timers here only keep a removed row on screen for the length of its fade.
 */
import { useEffect, useState } from "react";

/** How long a removed row stays (its `animate-ds-row-out`). */
export const ROW_EXIT_MS = 200;
/** At most this many rows added or removed at once are animated; more is a new list, not a change. */
export const MAX_ANIMATED_ROWS = 3;

const NONE = Symbol("none");

/**
 * Counts the changes of `value` once it is `ready` (loaded): 0 until it first changes. Use the count
 * as a `key` so the element showing the value plays `animate-ds-flash` again on each change.
 */
export function useChangeCount<V>(value: V, ready = true): number {
  const [seen, setSeen] = useState<V | typeof NONE>(ready ? value : NONE);
  const [count, setCount] = useState(0);
  if (ready && !Object.is(value, seen)) {
    setSeen(value);
    if (seen !== NONE) setCount(count + 1);
  }
  return count;
}

export type Presence = "stay" | "enter" | "exit";
export type PresentItem<T> = { item: T; key: string; presence: Presence };

type Exit<T> = { item: T; key: string; after: string | null };
type State<T> = { keys: string[]; items: readonly T[]; entering: ReadonlySet<string>; exiting: Exit<T>[] };

/** What changed between two key lists, or null when it is not a small change worth animating. */
export function diffKeys(before: readonly string[], after: readonly string[], max = MAX_ANIMATED_ROWS) {
  const now = new Set(after);
  const was = new Set(before);
  const added = after.filter((k) => !was.has(k));
  const removed = before.filter((k) => !now.has(k));
  const changed = added.length + removed.length;
  if (changed === 0 || changed > max) return null;
  // From or to nothing: the empty state and the list swap places (the list fades in), no row motion.
  if (before.length === 0 || after.length === 0) return null;
  // Everything else gone means a new list (a page or a filter), not rows added to this one.
  if (removed.length === before.length && added.length > 0) return null;
  return { added, removed };
}

/**
 * The list to render with each row's presence: `enter` for rows just added (play `animate-ds-row-in`),
 * `exit` for rows just removed, kept for {@link ROW_EXIT_MS} where they were (play `animate-ds-row-out`,
 * hide from assistive technology). Only small changes animate; anything else renders as is.
 */
export function useListPresence<T>(items: readonly T[], getKey: (item: T) => string): PresentItem<T>[] {
  const keys = items.map(getKey);
  const [state, setState] = useState<State<T>>(() => ({ keys, items, entering: new Set(), exiting: [] }));

  if (keys.length !== state.keys.length || keys.some((k, i) => k !== state.keys[i])) {
    const diff = diffKeys(state.keys, keys);
    const kept = state.exiting.filter((e) => !keys.includes(e.key));
    let exiting = diff ? kept : [];
    if (diff) {
      const now = new Set(keys);
      for (const key of diff.removed) {
        const at = state.keys.indexOf(key);
        let after: string | null = null;
        for (let i = at - 1; i >= 0; i--) {
          if (now.has(state.keys[i])) {
            after = state.keys[i];
            break;
          }
        }
        exiting = [...exiting, { item: state.items[at], key, after }];
      }
    }
    setState({ keys, items, entering: new Set(diff?.added ?? []), exiting });
  }

  const hasExits = state.exiting.length > 0;
  useEffect(() => {
    if (!hasExits) return;
    const id = setTimeout(() => setState((s) => ({ ...s, exiting: [] })), ROW_EXIT_MS);
    return () => clearTimeout(id);
  }, [hasExits, state.exiting]);

  const out: PresentItem<T>[] = [];
  const exitsAfter = (after: string | null) => {
    for (const e of state.exiting) if (e.after === after) out.push({ item: e.item, key: e.key, presence: "exit" });
  };
  exitsAfter(null);
  items.forEach((item, i) => {
    out.push({ item, key: keys[i], presence: state.entering.has(keys[i]) ? "enter" : "stay" });
    exitsAfter(keys[i]);
  });
  // Rows whose neighbour has gone too: at the end, so they still fade out.
  const placed = new Set(out.map((o) => o.key));
  for (const e of state.exiting) if (!placed.has(e.key)) out.push({ item: e.item, key: e.key, presence: "exit" });
  return out;
}

/** How long the save check stays (`Button` `done` / `justDone`). */
export const DONE_MS = 1600;

/**
 * True for {@link DONE_MS} each time `done` (a save mutation's `isSuccess`) turns true, not when it starts
 * true. A form that is rebuilt when its data reloads after the save (keyed by `dataUpdatedAt`) loses its
 * own state: call this in the parent that stays, with the mutation created there, and pass the result to
 * the rebuilt form's `Button` as `justDone`.
 */
export function useJustDone(done: boolean): boolean {
  const turns = useChangeCount(done);
  const [hidden, setHidden] = useState(turns);
  const showing = done && turns !== hidden;
  useEffect(() => {
    if (!showing) return;
    const id = setTimeout(() => setHidden(turns), DONE_MS);
    return () => clearTimeout(id);
  }, [showing, turns]);
  return showing;
}

/** Class for a row by its presence (`stay` has none). */
export function presenceClass(presence: Presence): string | undefined {
  if (presence === "enter") return "animate-ds-row-in";
  if (presence === "exit") return "pointer-events-none animate-ds-row-out overflow-hidden";
  return undefined;
}
