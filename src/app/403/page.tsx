"use client";

/** SCR-AUTH-008 Access denied (stand-alone). */
import { AccessDenied } from "@/features/workspace";
import { useSession } from "@/lib/session/use-session";

export default function ForbiddenPage() {
  const { data: session } = useSession();
  return <AccessDenied session={session ?? null} />;
}
