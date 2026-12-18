/** `/login`, keeping where the person was going. */
export const signInPath = (next?: string | null) => (next ? `/login?next=${encodeURIComponent(next)}` : "/login");
