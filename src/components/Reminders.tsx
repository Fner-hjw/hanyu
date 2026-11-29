"use client";

import { useEffect } from "react";
import { remindIfDue, syncReminders } from "@/lib/reminders";
import { getState, useAppState, useHydrated } from "@/lib/store";

/** keeps the app badge and reminder snapshot current; checks for a due reminder every 5 minutes */
export function Reminders() {
  const hydrated = useHydrated();
  const s = useAppState();
  useEffect(() => { if (hydrated) void syncReminders(s); }, [hydrated, s]);
  useEffect(() => {
    if (!hydrated) return;
    const check = () => void remindIfDue(getState());
    check();
    const id = setInterval(check, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", check); };
  }, [hydrated]);
  return null;
}
