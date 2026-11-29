"use client";

import { Check } from "lucide-react";
import { FIELDS } from "@/data/fields";
import { fieldWords } from "@/lib/data";
import { updateSettings, useAppState } from "@/lib/store";

/** choose the work fields whose vocabulary you study; office essentials are always on */
export function FieldPicker({ compact = false }: { compact?: boolean }) {
  const s = useAppState();
  const chosen = new Set(["office", ...(s.settings.fields ?? [])]);
  const toggle = (id: string) => {
    if (id === "office") return;
    const next = chosen.has(id) ? [...chosen].filter((x) => x !== id) : [...chosen, id];
    updateSettings({ fields: next });
  };
  return (
    <div className={`grid gap-2 ${compact ? "sm:grid-cols-3" : "sm:grid-cols-2"}`} role="group" aria-label="Work fields">
      {FIELDS.map((f) => {
        const on = chosen.has(f.id);
        const always = f.id === "office";
        return (
          <button key={f.id} type="button" aria-pressed={on} disabled={always} onClick={() => toggle(f.id)}
            className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${on ? "border-accent bg-accent-soft" : "border-line hover:bg-card2"} ${always ? "cursor-default" : ""}`}>
            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? "border-accent bg-accent text-accent-fg" : "border-line"}`}>{on && <Check size={14} />}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{f.title} <span className="text-xs font-normal text-muted">· {fieldWords(f.id).length} words{always ? " · always on" : ""}</span></span>
              {!compact && <span className="block text-xs text-muted">{f.desc}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
