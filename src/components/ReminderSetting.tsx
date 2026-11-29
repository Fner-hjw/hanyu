"use client";

import { useState } from "react";
import { enableNotifications, notificationsSupported } from "@/lib/reminders";
import { updateSettings, useAppState } from "@/lib/store";

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6:00–22:00

export function ReminderSetting() {
  const s = useAppState();
  const [msg, setMsg] = useState<string | null>(null);
  const hour = s.settings.reminderHour ?? -1;
  const change = async (h: number) => {
    setMsg(null);
    if (h >= 0) {
      const ok = await enableNotifications();
      if (!ok) { setMsg(notificationsSupported() ? "Notifications are blocked for this site. Allow them in your browser settings, then try again." : "This browser can't show notifications."); return; }
      setMsg("On days you haven't studied by then, you'll get a reminder while the app is open. On Android and desktop Chrome with the app installed, it also works in the background. The app icon shows how many cards are due.");
    }
    updateSettings({ reminderHour: h });
  };
  return (
    <label className="block sm:col-span-2">
      <span className="eyebrow">Daily reminder</span>
      <select className="input mt-1" value={hour} onChange={(e) => void change(+e.target.value)}>
        <option value={-1}>Off</option>
        {HOURS.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00, if cards are due and you haven&apos;t studied yet</option>)}
      </select>
      {msg && <span className="mt-1 block text-xs text-muted">{msg}</span>}
    </label>
  );
}
