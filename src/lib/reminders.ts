"use client";

/**
 * Study reminders without a push server:
 *  - the installed app's icon shows how many cards are due (Badging API, where supported);
 *  - while the app is open, a notification appears at the chosen hour if nothing has been studied today;
 *  - where Periodic Background Sync exists (Chromium, installed app), the service worker does the same
 *    check in the background from a small snapshot this module saves to Cache Storage.
 * Elsewhere (e.g. iOS) reminders only work while the app is open.
 */
import { todayKey, type AppState } from "./store";

const CACHE = "hanyu-reminder";
const SNAP = "/__reminder.json";
const NOTIFIED = "hanyu:reminded";

export type ReminderSnapshot = { hour: number; due: number[]; studied: string; at: number };

export const notificationsSupported = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
export const backgroundSupported = async () => {
  if (!notificationsSupported()) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return !!reg && "periodicSync" in reg;
};

function snapshot(s: AppState): ReminderSnapshot {
  const due = Object.values(s.cards).map((c) => new Date(c.due).getTime()).sort((a, b) => a - b).slice(0, 2000);
  const active = (k: string) => (s.log[k]?.reviews ?? 0) + (s.log[k]?.practice ?? 0) > 0;
  const today = todayKey();
  return { hour: s.settings.reminderHour, due, studied: active(today) ? today : "", at: Date.now() };
}

export const dueNow = (snap: ReminderSnapshot, now = Date.now()) => snap.due.filter((t) => t <= now).length;
/** notify when the hour has come, nothing was studied today, cards are due, and we haven't already today */
export function shouldRemind(snap: ReminderSnapshot, notifiedDay: string | null, now = new Date()): boolean {
  if (snap.hour < 0) return false;
  const today = todayKey(now);
  return now.getHours() >= snap.hour && snap.studied !== today && notifiedDay !== today && dueNow(snap, now.getTime()) > 0;
}

let lastSaved = "";
/** keep the badge, the background snapshot and the periodic-sync registration up to date */
export async function syncReminders(s: AppState) {
  if (typeof window === "undefined") return;
  const snap = snapshot(s);
  const n = dueNow(snap);
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  try { if (n > 0) await nav.setAppBadge?.(n); else await nav.clearAppBadge?.(); } catch { /* not installed / unsupported */ }
  const key = JSON.stringify([snap.hour, snap.studied, snap.due.length, snap.due[0], n]);
  if (key === lastSaved || !("caches" in window)) return;
  lastSaved = key;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(SNAP, new Response(JSON.stringify(snap), { headers: { "Content-Type": "application/json" } }));
  } catch { /* storage blocked */ }
  if (snap.hour >= 0) await registerPeriodic();
}

async function registerPeriodic() {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const ps = (reg as ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } })?.periodicSync;
    if (!ps) return;
    const perm = await navigator.permissions.query({ name: "periodic-background-sync" as PermissionName }).catch(() => null);
    if (perm && perm.state !== "granted") return;
    await ps.register("hanyu-reminder", { minInterval: 60 * 60 * 1000 });
  } catch { /* not allowed: in-app reminders still work */ }
}

/** in-app check: call every few minutes while the app is open */
export async function remindIfDue(s: AppState) {
  if (!notificationsSupported() || Notification.permission !== "granted") return;
  const snap = snapshot(s);
  let notified: string | null = null;
  try { notified = localStorage.getItem(NOTIFIED); } catch { /* ignore */ }
  if (!shouldRemind(snap, notified)) return;
  try { localStorage.setItem(NOTIFIED, todayKey()); } catch { /* ignore */ }
  // tell the service worker too, so the background check doesn't repeat it
  try { await (await caches.open(CACHE)).put("/__reminded", new Response(todayKey())); } catch { /* ignore */ }
  const n = dueNow(snap);
  const reg = await navigator.serviceWorker.getRegistration();
  const body = `${n} card${n === 1 ? "" : "s"} due. A short session keeps your streak going.`;
  if (reg) await reg.showNotification("Time for Chinese 学中文", { body, tag: "hanyu-reminder", icon: "/icon-192.png", data: { url: "/session" } });
  else new Notification("Time for Chinese 学中文", { body, tag: "hanyu-reminder", icon: "/icon-192.png" });
}

/** ask for permission; returns whether notifications are allowed */
export async function enableNotifications(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}
