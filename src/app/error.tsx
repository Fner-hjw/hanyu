"use client"; // error boundaries must be Client Components

import Link from "next/link";
import { useEffect } from "react";
import { reportProblem } from "@/lib/problems";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { reportProblem("page crash", error); }, [error]);
  return (
    <div className="mx-auto max-w-lg py-10 text-center">
      <div className="hanzi text-5xl text-accent">哎呀</div>
      <h1 className="mt-3 text-xl font-semibold">Something went wrong on this page</h1>
      <p className="mt-2 text-sm text-muted">Your progress is safe. Try again; if it keeps happening, the details are saved under Account → Problems so you can report them.</p>
      <div className="mt-5 flex justify-center gap-2">
        <button className="btn btn-primary" onClick={() => retry()}>Try again</button>
        <Link href="/" className="btn">Today</Link>
        <Link href="/account#problems" className="btn">See details</Link>
      </div>
    </div>
  );
}
