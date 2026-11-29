"use client";

import { useEffect } from "react";
import { useAppState, useHydrated } from "@/lib/store";

const HAN = /[一-鿿]/;
/** never touch what the learner types, or text that must stay as stored */
const SKIP = "input,textarea,[contenteditable],script,style,[data-no-convert]";

/**
 * Shows Chinese in traditional characters when the learner chooses it. All study data stays in
 * simplified (the HSK lists, cards, answers); only the text on screen is converted, using OpenCC's
 * phrase-aware tables (头发 → 頭髮, 干净 → 乾淨), loaded only when this setting is on.
 */
export function ScriptConverter() {
  const hydrated = useHydrated();
  const script = useAppState().settings.script ?? "simplified";
  useEffect(() => {
    document.documentElement.dataset.script = script;
    if (!hydrated || script === "simplified") return;
    let observer: MutationObserver | null = null;
    let cancelled = false;
    void (async () => {
      const OpenCC = await import("opencc-js/cn2t");
      if (cancelled) return;
      const convert = OpenCC.Converter({ from: "cn", to: script === "hk" ? "hk" : "tw" });
      const fix = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const t = node.nodeValue ?? "";
          if (!HAN.test(t) || node.parentElement?.closest(SKIP)) return;
          const c = convert(t);
          if (c !== t) node.nodeValue = c;
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE || (node as Element).matches(SKIP)) return;
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) fix(n);
      };
      fix(document.body);
      observer = new MutationObserver((records) => {
        for (const r of records) {
          if (r.type === "characterData") fix(r.target);
          else r.addedNodes.forEach(fix);
        }
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    })();
    return () => { cancelled = true; observer?.disconnect(); };
  }, [hydrated, script]);
  return null;
}
