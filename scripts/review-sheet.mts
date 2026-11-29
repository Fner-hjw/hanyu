// Writes docs/native-review-look-alikes.md: a checklist for a native speaker to review the look-alikes content.
// Usage: npx tsx scripts/review-sheet.mts
import { writeFileSync } from "node:fs";
import { CONFUSABLES } from "../src/data/confusables.ts";

const lines: string[] = [
  "# Native-speaker review: look-alikes",
  "",
  "Generated from `src/data/confusables.ts` by `scripts/review-sheet.mts`. Regenerate after edits.",
  "",
  "Each drill shows a sentence with a gap and the options from its set. The app marks exactly one option right,",
  "so for each drill please check:",
  "",
  "1. Is the sentence natural, everyday Mandarin (mainland, simplified)?",
  "2. Is the intended answer right?",
  "3. **Would any other option also be natural?** If so, the drill is ambiguous and must change or go.",
  "4. Are the tip and explanation accurate?",
  "",
  "Tick the box when a drill is fine; otherwise write a note under it. Questions marked ❓ are ones we're unsure about.",
  "",
];
for (const c of CONFUSABLES) {
  lines.push(`## ${c.title} (${c.kind === "chars" ? "look-alike characters" : "words"}, HSK ${c.level})`, "");
  lines.push(c.items.map((i) => `**${i.zh}** ${i.py}: ${i.en}`).join(" · "), "");
  lines.push(`Tip: ${c.tip}`, "");
  for (const d of c.drills) {
    const filled = d.prompt.replace(/＿+/, `【${d.answer}】`);
    lines.push(`- [ ] ${filled}  `, `  ${d.en}  `, `  Options: ${c.items.map((i) => i.zh).join(" / ")} · Why: ${d.why}`);
    if (d.check) lines.push(`  ❓ ${d.check}`);
    lines.push("");
  }
}
writeFileSync("docs/native-review-look-alikes.md", lines.join("\n"));
console.log(`wrote docs/native-review-look-alikes.md (${CONFUSABLES.length} sets, ${CONFUSABLES.reduce((a, c) => a + c.drills.length, 0)} drills)`);
