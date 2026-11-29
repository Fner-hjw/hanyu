"use client";

import { coverage, coverageNote, coverageTone } from "@/lib/coverage";
import { Badge } from "./ui";

/** "you know 94%": how much of a text is made of words the learner has learned */
export function CoverageBadge({ text, known }: { text: string; known: Set<string> | null }) {
  if (!known || known.size === 0) return null;
  const pct = coverage(text, known);
  if (pct === null) return null;
  return <span title={`You know about ${pct}% of this text: ${coverageNote(pct)}`}><Badge tone={coverageTone(pct)}>you know {pct}%</Badge></span>;
}
