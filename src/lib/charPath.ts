"use client";

import { pinyin } from "pinyin-pro";
import { loadChars, loadLevels, type CharInfo, type Word } from "./data";
import { COMPONENTS } from "@/data/components";
import { RADICALS } from "@/data/radicals";

/**
 * Learning characters by their components: every character comes after the parts it is built
 * from, so 好 follows 女 and 子, 请 follows 讠 and 青. Parts that are characters themselves are
 * learned as characters; common parts that aren't (亻, 氵, 艮…) are learned as components.
 * Card ids: `ch:<字>` for characters, `cp:<部件>` for components.
 */

export type CharNode = {
  id: string;
  glyph: string;
  kind: "char" | "comp";
  py: string;
  meaning: string;
  level: number; // HSK level (0 for components)
  strokes?: number;
  parts: { glyph: string; meaning: string; known: boolean }[];
};

const HAN = /[⺀-鿿㐀-䶿\u{20000}-\u{2FFFF}]/u;
export const UNIT = 10;

/** meaning of a part that isn't an HSK character: radicals first, then the component list */
const radicalByForm = new Map<string, { py: string; meaning: string }>();
for (const r of RADICALS) {
  radicalByForm.set(r.r, { py: r.py, meaning: r.meaning });
  for (const f of (r.forms ?? "").split(/[,，、\s]*/).filter(Boolean)) radicalByForm.set(f, { py: r.py, meaning: `${r.meaning} (a form of ${r.r})` });
}
export function componentInfo(p: string): { py: string; meaning: string } | null {
  const r = radicalByForm.get(p);
  if (r) return r;
  const c = COMPONENTS[p];
  return c ? { py: c.py ?? "", meaning: c.meaning } : null;
}

const TONED = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹḿ]/;
/** the data keeps some characters' neutral-tone reading (子 zi as in 包子) or none: use the main reading on its own */
function readingOf(glyph: string, py: string): string {
  if (TONED.test(py)) return py;
  const main = (pinyin(glyph, { multiple: true, type: "array" }) as string[])[0];
  return main || py;
}
const shortMeaning = (m: string) => m.split(";").slice(0, 2).join(";").trim();
/** the two first-level parts recorded for a character (single parts only) */
export const partsOf = (info?: CharInfo) => (info ? [info[5], info[6]].filter((p) => p && [...p].length === 1 && HAN.test(p)) : []);

export function nodeFor(glyph: string, chars: Record<string, CharInfo>, kind?: "char" | "comp"): CharNode | null {
  const info = chars[glyph];
  if (info && kind !== "comp") {
    return {
      id: `ch:${glyph}`, glyph, kind: "char", py: readingOf(glyph, info[1]), meaning: shortMeaning(info[2]), level: info[0], strokes: info[3],
      parts: partsOf(info).filter((p) => p !== glyph).map((p) => ({ glyph: p, meaning: chars[p] ? shortMeaning(chars[p][2]) : componentInfo(p)?.meaning ?? "a part", known: !!chars[p] || !!componentInfo(p) })),
    };
  }
  const c = componentInfo(glyph);
  return c ? { id: `cp:${glyph}`, glyph, kind: "comp", py: c.py, meaning: c.meaning, level: 0, parts: [] } : null;
}

/** how many HSK words use each character: the more, the earlier it is worth learning */
export function charUsage(words: { zh: string }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of words) for (const ch of new Set(w.zh)) m.set(ch, (m.get(ch) ?? 0) + 1);
  return m;
}

/**
 * Characters up to `maxLevel`, each preceded by the parts it needs (depth first, no repeats).
 * Within a level, characters used in more HSK words come first.
 */
export function buildPath(chars: Record<string, CharInfo>, maxLevel: number, usage?: Map<string, number>): CharNode[] {
  const out: CharNode[] = [];
  const seen = new Set<string>();
  const visit = (g: string, depth: number) => {
    if (seen.has(g) || depth > 6) return;
    seen.add(g);
    const info = chars[g];
    for (const p of partsOf(info)) if (p !== g) visit(p, depth + 1);
    const node = nodeFor(g, chars);
    if (node) out.push(node);
  };
  const targets = Object.entries(chars).filter(([, v]) => v[0] >= 1 && v[0] <= maxLevel)
    .sort(([a, x], [b, y]) => x[0] - y[0] || (usage?.get(b) ?? 0) - (usage?.get(a) ?? 0))
    .map(([k]) => k);
  for (const g of targets) visit(g, 0);
  return out;
}

let charsP: Promise<Record<string, CharInfo>> | null = null;
export const getChars = () => (charsP ??= loadChars());

/** HSK words that contain a character, easiest first */
export async function wordsWith(glyph: string, maxLevel: number, limit = 4): Promise<Word[]> {
  const words = await loadLevels([1, 2, 3, 4, 5, 6].filter((l) => l <= Math.max(2, maxLevel + 1)));
  return words.filter((w) => w.zh.includes(glyph) && w.zh.length <= 3).sort((a, b) => a.level - b.level || a.zh.length - b.zh.length).slice(0, limit);
}

const toneless = (py: string) => py.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** characters that share this part and sound alike: the part is (probably) a sound hint */
export function soundFamily(part: string, chars: Record<string, CharInfo>, maxLevel = 6): { glyph: string; py: string }[] {
  const withPart = Object.entries(chars).filter(([g, v]) => g !== part && v[0] <= maxLevel && partsOf(v).includes(part));
  const partSound = chars[part] ? toneless(chars[part][1]) : COMPONENTS[part]?.py ? toneless(COMPONENTS[part].py!) : null;
  // group by toneless syllable and keep the largest group that includes the part's own sound if it has one
  const groups = new Map<string, { glyph: string; py: string }[]>();
  for (const [g, v] of withPart) {
    const k = toneless(v[1]).replace(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/, ""); // rhymes match even when initials differ (青 qīng → 请 qǐng, 情 qíng, 精 jīng)
    groups.set(k, [...(groups.get(k) ?? []), { glyph: g, py: v[1] }]);
  }
  const partRhyme = partSound?.replace(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/, "");
  const best = (partRhyme && groups.get(partRhyme)) || [...groups.values()].sort((a, b) => b.length - a.length)[0] || [];
  return best.length >= 2 ? best.slice(0, 8) : [];
}
