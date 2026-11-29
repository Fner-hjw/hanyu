"use client";

import { useState } from "react";
import { Copy, ExternalLink, Trash2, TriangleAlert } from "lucide-react";
import { clearProblems, problemReport, useProblems } from "@/lib/problems";

const REPORT_URL = process.env.NEXT_PUBLIC_REPORT_URL ?? "";

/** Account → Problems: recent errors on this device, with a copy-ready report */
export function Problems() {
  const list = useProblems();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(problemReport(list)); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  return (
    <section id="problems" className="card scroll-mt-20 p-5">
      <h2 className="flex items-center gap-2 font-semibold"><TriangleAlert size={18} /> Problems</h2>
      <p className="mt-1 text-sm text-muted">
        Errors on this device (crashes, failed saves, AI or sync errors) are noted here so you can report them. Nothing is sent automatically;
        the report holds your browser, screen size and the messages below, never your progress, keys or email.
      </p>
      {list.length === 0 ? <p className="mt-3 text-sm">No problems recorded. 一切正常.</p> : (
        <>
          <ul className="mt-3 max-h-64 divide-y divide-line overflow-auto rounded-xl border border-line text-sm">
            {list.map((p, i) => (
              <li key={i} className="px-3 py-2">
                <div className="text-xs text-muted">{new Date(p.at).toLocaleString()} · {p.where} · {p.page}</div>
                <div className="break-words font-mono text-xs">{p.message}</div>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-sm" onClick={() => void copy()}><Copy size={14} /> {copied ? "Copied" : "Copy report"}</button>
            {REPORT_URL && <a className="btn btn-sm" href={REPORT_URL} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Where to send it</a>}
            <button className="btn btn-sm" onClick={clearProblems}><Trash2 size={14} /> Clear</button>
          </div>
        </>
      )}
    </section>
  );
}
