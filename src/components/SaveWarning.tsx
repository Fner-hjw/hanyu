"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { useSaveError } from "@/lib/store";
import { reportProblem } from "@/lib/problems";

/** a banner that stays up while progress can't be saved on this device */
export function SaveWarning() {
  const err = useSaveError();
  useEffect(() => { if (err) reportProblem("saving progress", err); }, [err]);
  if (!err) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-accent/40 bg-accent-soft px-4 py-2 text-center text-sm">
      <TriangleAlert size={16} className="shrink-0 text-accent" />
      <span><b>Progress isn&apos;t being saved:</b> {err}. Keep this tab open, then <Link href="/account" className="font-semibold underline">export a backup or sign in to sync</Link>, and free up space on the device.</span>
    </div>
  );
}
