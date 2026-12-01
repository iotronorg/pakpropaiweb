/**
 * Shell UI preferences (FRONTEND_ARCHITECTURE: Zustand for UI state only),
 * persisted per user so a shared browser doesn't mix preferences.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

type ShellState = {
  /** userId → sidebar collapsed (lg+). */
  collapsedByUser: Record<string, boolean>;
  setCollapsed: (userId: string, collapsed: boolean) => void;
};

export const useShellStore = create<ShellState>()(
  persist(
    (set) => ({
      collapsedByUser: {},
      setCollapsed: (userId, collapsed) => set((s) => ({ collapsedByUser: { ...s.collapsedByUser, [userId]: collapsed } })),
    }),
    { name: "realtron-shell" },
  ),
);
