// Runs every scripts/test-*.mts plus the content checks that fail on real problems. Usage: npm test
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const runs = [
  ...readdirSync("scripts").filter((f) => /^test-.*\.mts$/.test(f)).sort().map((f) => `scripts/${f}`),
  "scripts/check-confusables.mts",
  "scripts/check-levels.mts",
];
const failed = [];
for (const file of runs) {
  const t = Date.now();
  const r = spawnSync(process.execPath, ["--import", "tsx", file], { encoding: "utf8" });
  const ok = r.status === 0;
  console.log(`${ok ? "✓" : "✗"} ${file} (${Date.now() - t} ms)`);
  if (!ok) { failed.push(file); process.stdout.write(r.stdout + r.stderr); }
}
console.log(failed.length ? `\n${failed.length} failed: ${failed.join(", ")}` : `\nall ${runs.length} passed`);
process.exitCode = failed.length ? 1 : 0;
