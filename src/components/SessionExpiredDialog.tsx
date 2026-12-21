"use client";

/**
 * SCR-AUTH-011 Session expired (FE-AUTH-004). Can't be dismissed. Checks by itself when the tab gets focus
 * again; someone else signing in reloads the app, so one person's page never continues as another.
 */
import axios from "axios";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { api } from "@/lib/api";
import { activeUserId, isExpired, signedInAgain, subscribeExpiry } from "@/lib/session/expiry";

/** Full page loads; an object so tests can replace it. */
export const leave = { to: (path: string) => window.location.assign(path) };

export function SessionExpiredDialog() {
  const open = useSyncExternalStore(subscribeExpiry, isExpired, () => false);
  return open ? <Expired /> : null;
}

function Expired() {
  const t = useTranslations("sessionExpired");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<"notYet" | "failed" | null>(null);
  const checking = useRef(false);

  const check = useCallback(async (asked: boolean) => {
    if (checking.current) return;
    checking.current = true;
    if (asked) {
      setBusy(true);
      setNote(null); // QA-FE-007: the same answer again is a new alert, so screen readers announce it
    }
    try {
      // Plain axios: the shared client would wait for this very sign-in.
      const { data } = await axios.get<{ id: string }>(`${api.defaults.baseURL}/auth/me/`, { withCredentials: true });
      if (String(data.id) === activeUserId()) signedInAgain();
      else leave.to("/");
    } catch (e) {
      if (asked) setNote(axios.isAxiosError(e) && e.response?.status === 401 ? "notYet" : "failed");
    } finally {
      checking.current = false;
      if (asked) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const onFocus = () => void check(false);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [check]);

  return (
    <Dialog open>
      <DialogContent
        size="sm"
        hideClose
        title={t("title")}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" loading={busy} onClick={() => void check(true)}>
              {t("done")}
            </Button>
            <a href="/login" target="_blank" rel="noopener" className={buttonClasses("primary")}>
              {t("signIn")}
            </a>
          </>
        }
      >
        {note && <p role="alert" className="mb-2 text-sm text-danger-fg">{t(note)}</p>}
        <button
          type="button"
          className="text-sm text-muted underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          onClick={() => leave.to(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
        >
          {t("leave")}
        </button>
      </DialogContent>
    </Dialog>
  );
}
