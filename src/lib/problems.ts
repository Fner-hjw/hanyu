"use client";

import { useSyncExternalStore } from "react";

/**
 * A small, local log of problems (crashes, failed saves, AI and sync errors), so a learner can
 * copy the details into a bug report. Nothing is sent anywhere. Messages are trimmed and
 * anything that looks like a key or token is masked.
 */
export type Problem = { at: string; where: string; message: string; page: string };
const KEY = "hanyu:problems";
const MAX = 30;
const listeners = new Set<() => void>();
let cache: Problem[] | null = null;

const mask = (s: string) => s
  .replace(/\b(sk|pk|rk|AIza|ghp|gho|xox[abp])[-_A-Za-z0-9]{8,}/g, "[key]")
  .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[token]")
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
  .slice(0, 500);

function read(): Problem[] {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { cache = []; }
  return cache!;
}

export function reportProblem(where: string, err: unknown) {
  if (typeof window === "undefined") return;
  const message = mask(err instanceof Error ? `${err.name}: ${err.message}` : typeof err === "string" ? err : JSON.stringify(err) ?? String(err));
  const list = read();
  // the same problem repeating (e.g. every save) is logged once a minute at most
  const last = list[0];
  if (last && last.message === message && last.where === where && Date.now() - +new Date(last.at) < 60000) return;
  cache = [{ at: new Date().toISOString(), where, message, page: location.pathname }, ...list].slice(0, MAX);
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}

export function clearProblems() {
  cache = [];
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}

export function useProblems(): Problem[] {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    read,
    () => [] as Problem[],
  );
}

/** a plain-text report: browser, screen, recent problems. No progress data, keys or personal details. */
export function problemReport(list: Problem[]): string {
  const nav = typeof navigator !== "undefined" ? navigator : null;
  return [
    "Hanyu Easy problem report",
    `Time: ${new Date().toISOString()}`,
    `Browser: ${nav?.userAgent ?? "?"}`,
    `Screen: ${typeof window !== "undefined" ? `${window.innerWidth}×${window.innerHeight}` : "?"} · online: ${nav?.onLine ?? "?"}`,
    "",
    ...list.map((p) => `${p.at} [${p.where}] ${p.page}\n  ${p.message}`),
  ].join("\n");
}

/** catch errors nobody else handled */
let installed = false;
export function installProblemHandlers() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (e) => reportProblem("page", e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    if (r instanceof DOMException && r.name === "AbortError") return; // stopped on purpose
    reportProblem("background task", r);
  });
}
