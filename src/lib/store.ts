"use client";

import { useSyncExternalStore } from "react";
import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from "ts-fsrs";
import { mergeStates } from "./merge";
import { idbGet, idbPut, requestPersistence } from "./persist";

const KEY = "hanyu:v1";

/** retention the scheduler aims for when the learner hasn't chosen one */
export const DEFAULT_RETENTION = 0.9;
let schedKey = "";
let sched = fsrs({ enable_fuzz: true });
/** FSRS scheduler for the learner's retention target and (optionally) their own fitted parameters */
export function scheduler() {
  const { retention, fsrsW } = state.settings;
  const k = `${retention}|${fsrsW?.join(",") ?? ""}`;
  if (k !== schedKey) {
    schedKey = k;
    sched = fsrs({ enable_fuzz: true, request_retention: retention || DEFAULT_RETENTION, ...(fsrsW?.length ? { w: fsrsW } : {}) });
  }
  return sched;
}

export type StoredCard = Omit<Card, "due" | "last_review"> & { due: string; last_review?: string };

export type TestResult = {
  date: string;
  /** missing on results saved before speaking tests existed (placement/mock exam) */
  kind?: "placement" | "exam" | "speaking" | "full";
  estimated: number;
  bySection: Record<string, { correct: number; total: number }>;
  byLevel: Record<string, { correct: number; total: number }>;
};

/** `ex`: the sentence the word was saved from (reader mining) */
export type BankWord = { zh: string; py: string; en: string; added: string; ex?: { zh: string; en?: string; src?: string } };
export type Mistake = { count: number; last: string; kind: "word" | "sentence" | "char" | "grammar" | "listen" };
/** a correction from Talk or Compose, reviewed later as a sentence card (`fix:<id>`) */
/** `g`: the grammar point the mistake is about (a grammar id), when the AI could tell */
export type Fix = { you: string; better: string; why: string; en?: string; src: "talk" | "compose" | "write"; added: string; g?: string };
/** two words the learner mixed up (key `idA|idB`, sorted) */
export type Confusion = { count: number; last: string };

/* ---------- card ids ----------
 * Each word has up to three cards, one per skill, so recognising a word and producing it
 * keep separate memories:  `<wordId>` recognise · `p:<wordId>` produce · `e:<wordId>` listen.
 * Everything else that can be scheduled uses the same key as its mistake entry:
 *   listen:<sentence> · speak:s|p|d:… · build:<sentence> · grammar:<point>:<n> · gp:<point>
 *   read:<reading>:<n> · dlg:<dialogue>:<n> · char:<字> · fix:<id> · conf:<idA>|<idB> · cs:<set>:<n> · ime:<wordId> · tone:<text> · ch:<字> · cp:<部件> · ph:<group>:<n>
 */
export type Skill = "rec" | "prod" | "ear";
export const SKILLS: Skill[] = ["rec", "prod", "ear"];
export const SKILL_LABEL: Record<Skill, string> = { rec: "Recognise", prod: "Produce", ear: "Listen" };
const SKILL_PREFIX: Record<Skill, string> = { rec: "", prod: "p:", ear: "e:" };
export const skillCardId = (wordId: string, skill: Skill) => SKILL_PREFIX[skill] + wordId;
export const isWordId = (id: string) => !id.includes(":") || id.startsWith("bank:");
export type ParsedCard = { type: "word"; skill: Skill; wordId: string } | { type: "item"; key: string };
export function parseCardId(id: string): ParsedCard {
  if (id.startsWith("p:")) return { type: "word", skill: "prod", wordId: id.slice(2) };
  if (id.startsWith("e:")) return { type: "word", skill: "ear", wordId: id.slice(2) };
  if (isWordId(id)) return { type: "word", skill: "rec", wordId: id };
  return { type: "item", key: id };
}
/** study modes per skill (the flashcard "direction" setting picks one) */
export const skillOfMode = (m: AppState["settings"]["direction"]): Skill => (m === "en-zh" || m === "cloze" ? "prod" : m === "listen" ? "ear" : "rec");

/** production cards open once a word has been recognised reliably for a few days */
export const PROD_UNLOCK_DAYS = 3;
export function skillUnlocked(s: AppState, wordId: string, skill: Skill): boolean {
  if (skill === "rec") return true;
  const c = s.cards[wordId];
  if (!c || c.state !== State.Review) return false;
  return skill === "ear" || c.stability >= PROD_UNLOCK_DAYS;
}

/** cards failed this many times are leeches: they get extra help instead of the same card again */
export const LEECH_LAPSES = 4;
export const isLeech = (c?: StoredCard) => !!c && c.lapses >= LEECH_LAPSES;

/* ---------- skills (for accuracy tracking and the daily session) ---------- */
export type SkillArea = "vocab" | "recall" | "listening" | "speaking" | "grammar" | "reading" | "writing";
export const AREAS: { id: SkillArea; label: string }[] = [
  { id: "vocab", label: "Word recognition" }, { id: "recall", label: "Word recall" }, { id: "listening", label: "Listening" },
  { id: "speaking", label: "Speaking" }, { id: "grammar", label: "Grammar" }, { id: "reading", label: "Reading" }, { id: "writing", label: "Writing" },
];
export function areaOf(id: string): SkillArea {
  const p = parseCardId(id);
  if (p.type === "word") return p.skill === "rec" ? "vocab" : p.skill === "prod" ? "recall" : "listening";
  const kind = id.split(":")[0];
  return ({ listen: "listening", speak: "speaking", build: "grammar", grammar: "grammar", gp: "grammar", read: "reading", dlg: "reading", char: "writing", fix: "recall", conf: "vocab", cs: "vocab", ime: "writing", tone: "speaking", ch: "vocab", cp: "vocab", ph: "recall" } as Record<string, SkillArea>)[kind] ?? "vocab";
}

export type AppState = {
  cards: Record<string, StoredCard>;
  log: Record<string, DayLog>;
  /** review history per card for fitting FSRS: each entry is minutes-since-epoch × 10 + rating */
  revlog: Record<string, number[]>;
  fixes: Record<string, Fix>;
  confusions: Record<string, Confusion>;
  /** the sentence a word was met in (imported documents, shared text): shown on its card */
  contexts: Record<string, { zh: string; src?: string }>;
  /** word ids the learner marked as already known (excluded from queues) */
  known: Record<string, true>;
  notes: Record<string, string>;
  mistakes: Record<string, Mistake>;
  bank: Record<string, BankWord>;
  writing: Record<string, number>; // char -> best accuracy %
  grammarDone: Record<string, boolean>;
  dialoguesDone: Record<string, number>; // best comprehension score %
  readingsDone: Record<string, number>; // best comprehension score %
  tests: TestResult[];
  settings: {
    newPerDay: number;
    direction: "zh-en" | "en-zh" | "listen" | "type" | "cloze";
    showPinyin: boolean;
    speed: number;
    dailyGoal: number; // reviews + practice items per day
    deck: string;
    targetLevel: number;
    examDate: string; // ISO date or ""
    /** desired retention, 0.75–0.97 */
    retention: number;
    /** FSRS parameters fitted to this learner's reviews (null = defaults) */
    fsrsW: number[] | null;
    /** daily reminder: hour of day (0–23), or -1 when off */
    reminderHour: number;
    /** work fields whose vocabulary the learner wants (office is always included) */
    fields: string[];
    /** the first-run setup has been completed or skipped */
    onboarded: boolean;
    /** HSK level where the Path (and the daily session's new words) starts */
    pathLevel: number;
    /** characters course: characters up to this HSK level (0 = based on pathLevel) */
    charLevel: number;
    /** how Chinese is displayed: simplified, or traditional (Taiwan / Hong Kong forms) */
    script: "simplified" | "tw" | "hk";
  };
};
/** `sk`: attempts per skill area that day, as [right, total] */
export type DayLog = { reviews: number; newCards: number; correct: number; practice?: number; sk?: Partial<Record<SkillArea, [number, number]>> };

export const DEFAULT_STATE: AppState = {
  cards: {},
  log: {},
  revlog: {},
  fixes: {},
  confusions: {},
  contexts: {},
  known: {},
  notes: {},
  mistakes: {},
  bank: {},
  writing: {},
  grammarDone: {},
  dialoguesDone: {},
  readingsDone: {},
  tests: [],
  settings: { newPerDay: 10, direction: "zh-en", showPinyin: true, speed: 0.9, dailyGoal: 30, deck: "hsk-4", targetLevel: 5, examDate: "", retention: DEFAULT_RETENTION, fsrsW: null, reminderHour: -1, fields: ["office"], onboarded: false, pathLevel: 1, charLevel: 0, script: "simplified" },
};

let state: AppState = DEFAULT_STATE;
let loaded = false;
const listeners = new Set<() => void>();

function normalize(parsed: unknown): AppState {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Not a progress file");
  const p = parsed as Partial<AppState>;
  const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  return migrateMistakes({
    ...DEFAULT_STATE,
    cards: obj(p.cards) as AppState["cards"],
    log: obj(p.log) as AppState["log"],
    revlog: obj(p.revlog) as AppState["revlog"],
    fixes: obj(p.fixes) as AppState["fixes"],
    confusions: obj(p.confusions) as AppState["confusions"],
    contexts: obj(p.contexts) as AppState["contexts"],
    known: obj(p.known) as AppState["known"],
    notes: obj(p.notes) as AppState["notes"],
    mistakes: obj(p.mistakes) as AppState["mistakes"],
    bank: obj(p.bank) as AppState["bank"],
    writing: obj(p.writing) as AppState["writing"],
    grammarDone: obj(p.grammarDone) as AppState["grammarDone"],
    dialoguesDone: obj(p.dialoguesDone) as AppState["dialoguesDone"],
    readingsDone: obj(p.readingsDone) as AppState["readingsDone"],
    tests: Array.isArray(p.tests) ? p.tests : [],
    settings: {
      ...DEFAULT_STATE.settings,
      // people who already have progress have obviously got going: don't show them the first-run setup
      onboarded: Object.keys(obj(p.cards)).length > 0 || Object.keys(obj(p.log)).length > 0,
      ...(obj(p.settings) as Partial<AppState["settings"]>),
    },
  });
}

const SCHEDULABLE = new Set(["listen", "build", "speak", "grammar", "gp", "read", "dlg", "char", "cs", "conf", "ime", "tone", "ch", "cp", "ph"]);
/**
 * Open mistakes logged before every module fed the scheduler have no card, so they would never
 * come back on their own. Give each one a card that is due right away. Idempotent.
 */
export function migrateMistakes(st: AppState): AppState {
  let cards: AppState["cards"] | null = null;
  for (const [key, m] of Object.entries(st.mistakes)) {
    if (st.cards[key] || !(isWordId(key) || SCHEDULABLE.has(key.split(":")[0]))) continue;
    const due = new Date(m.last);
    (cards ??= { ...st.cards })[key] = fromCard(createEmptyCard(isNaN(+due) ? new Date() : due));
  }
  return cards ? { ...st, cards } : st;
}

/* ---------- persistence ----------
 * Progress lives in IndexedDB. The first load reads it asynchronously; until then `useHydrated()`
 * stays false, so pages don't render (or save) a half-loaded state. Older versions kept progress
 * in localStorage: it's moved over once and then removed there. If IndexedDB isn't available,
 * localStorage is used as before. A failed save is reported through `useSaveError()`.
 */
let ready = false;
let dirtyBeforeReady = false;
let idbOk = true;
let saveError: string | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let channel: BroadcastChannel | null = null;
const readyListeners = new Set<() => void>();
const readyWaiters: (() => void)[] = [];
const notify = () => listeners.forEach((l) => l());
type Saved = { savedAt: number; data: AppState };
/** written synchronously when the page closes with a save still pending (IndexedDB may not finish in time) */
const UNSAVED = KEY + ":unsaved";
function readUnsaved(): Saved | null {
  try { const raw = localStorage.getItem(UNSAVED); return raw ? (JSON.parse(raw) as Saved) : null; } catch { return null; }
}
const clearUnsaved = () => { try { localStorage.removeItem(UNSAVED); } catch { /* ignore */ } };

function readLegacy(): AppState | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null; // corrupt or blocked
  }
}

function markReady() {
  ready = true;
  // changes made (or recovered) before loading finished: save them now
  if (dirtyBeforeReady) { dirtyBeforeReady = false; scheduleSave(); }
  readyListeners.forEach((l) => l());
  readyWaiters.splice(0).forEach((r) => r());
  notify();
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  const legacy = readLegacy();
  if (legacy) state = legacy;
  void (async () => {
    try {
      let saved = await idbGet<Saved>(KEY);
      // the last session closed before its final save landed: its emergency copy is newer
      const unsaved = readUnsaved();
      if (unsaved?.data && unsaved.savedAt > (saved?.savedAt ?? 0)) { saved = unsaved; dirtyBeforeReady = true; state = normalize(unsaved.data); }
      else if (unsaved) clearUnsaved();
      if (saved?.data) {
        const fromDb = normalize(saved.data);
        // anything changed in the moment before loading finished is merged in, not lost
        state = dirtyBeforeReady ? mergeStates(fromDb, state) : fromDb;
        if (dirtyBeforeReady) scheduleSave();
      } else if (legacy) {
        await idbPut(KEY, { savedAt: Date.now(), data: state } satisfies Saved);
        try { localStorage.removeItem(KEY); } catch { /* ignore */ }
      }
      void requestPersistence();
    } catch {
      idbOk = false; // private mode in some browsers, or storage disabled: keep using localStorage
    }
    markReady();
  })();
  try {
    channel = new BroadcastChannel("hanyu-progress");
    // another tab saved progress: adopt it instead of overwriting it later
    channel.onmessage = async () => {
      try { const saved = await idbGet<Saved>(KEY); if (saved?.data) { state = normalize(saved.data); notify(); } } catch { /* ignore */ }
    };
  } catch { /* BroadcastChannel unsupported */ }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY || idbOk) return;
    const l = readLegacy();
    if (l) { state = l; notify(); }
  });
  // don't lose the last few changes when the tab closes or goes to the background
  const flush = () => {
    if (!saveTimer) return;
    clearTimeout(saveTimer); saveTimer = null;
    // the page may be gone before IndexedDB finishes: keep a synchronous copy (removed once the real save lands)
    if (idbOk) { try { localStorage.setItem(UNSAVED, JSON.stringify({ savedAt: Date.now(), data: state } satisfies Saved)); } catch { /* too big or blocked */ } }
    void save();
  };
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
}

function setSaveError(e: string | null) {
  if (e === saveError) return;
  saveError = e;
  notify();
}

async function save() {
  const snapshot = state;
  if (idbOk) {
    try {
      await idbPut(KEY, { savedAt: Date.now(), data: snapshot } satisfies Saved);
      if (snapshot === state) clearUnsaved();
      setSaveError(null);
      channel?.postMessage("saved");
      return;
    } catch (e) {
      const full = e instanceof DOMException && e.name === "QuotaExceededError";
      setSaveError(full ? "This device is out of storage space for Hanyu" : "Your browser refused to save progress");
      return;
    }
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(snapshot));
    setSaveError(null);
  } catch (e) {
    const full = e instanceof DOMException && /quota/i.test(e.name);
    setSaveError(full ? "Browser storage is full" : "Your browser is blocking storage for this site");
  }
}

function scheduleSave() {
  if (typeof window === "undefined") return;
  if (!ready) { dirtyBeforeReady = true; return; }
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; void save(); }, 250);
}

function commit(next: AppState) {
  state = next;
  scheduleSave();
  notify();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => DEFAULT_STATE,
  );
}

/** resolves once saved progress has been loaded (use before reading state outside React) */
export function whenReady(): Promise<void> {
  load();
  return ready || typeof window === "undefined" ? Promise.resolve() : new Promise((r) => readyWaiters.push(r));
}

/** why the last save failed, or null when saving works */
export function useSaveError(): string | null {
  return useSyncExternalStore(subscribe, () => saveError, () => null);
}

/** false on the server, during hydration and until saved progress has loaded; true afterwards */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => { load(); readyListeners.add(cb); return () => readyListeners.delete(cb); },
    () => { load(); return ready; },
    () => false,
  );
}

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ---------- FSRS helpers ----------
export function toCard(s: StoredCard): Card {
  return { ...s, due: new Date(s.due), last_review: s.last_review ? new Date(s.last_review) : undefined } as Card;
}
const r4 = (x: number) => Math.round(x * 10000) / 10000;
function fromCard(c: Card): StoredCard {
  // 4 decimals is far more precision than scheduling needs, and keeps saved progress small
  return { ...c, stability: r4(c.stability), difficulty: r4(c.difficulty), due: c.due.toISOString(), last_review: c.last_review?.toISOString() };
}

export function previewIntervals(id: string, s: AppState): Record<Grade, string> {
  const card = s.cards[id] ? toCard(s.cards[id]) : createEmptyCard();
  const rec = scheduler().repeat(card, new Date());
  const fmt = (c: Card) => {
    const mins = (c.due.getTime() - Date.now()) / 60000;
    if (mins < 60) return `${Math.max(1, Math.round(mins))}m`;
    if (mins < 60 * 24) return `${Math.round(mins / 60)}h`;
    const days = Math.round(mins / 1440);
    return days < 31 ? `${days}d` : `${Math.round(days / 30)}mo`;
  };
  return {
    [Rating.Again]: fmt(rec[Rating.Again].card),
    [Rating.Hard]: fmt(rec[Rating.Hard].card),
    [Rating.Good]: fmt(rec[Rating.Good].card),
    [Rating.Easy]: fmt(rec[Rating.Easy].card),
  } as Record<Grade, string>;
}

const isPass = (r: Grade) => r >= Rating.Good;
function tally(log: DayLog, id: string, ok: boolean): DayLog {
  const a = areaOf(id);
  const [r, t] = log.sk?.[a] ?? [0, 0];
  return { ...log, sk: { ...log.sk, [a]: [r + (ok ? 1 : 0), t + 1] } };
}
export const REVLOG_MAX = 24; // per card; older entries matter little for fitting
function withRevlog(id: string, rating: Grade, at: Date) {
  const list = state.revlog[id] ?? [];
  const entry = Math.round(at.getTime() / 60000) * 10 + rating;
  return { ...state.revlog, [id]: [...list, entry].slice(-REVLOG_MAX) };
}
export const revlogEntry = (n: number) => ({ at: Math.floor(n / 10) * 60000, rating: (n % 10) as Grade });

/** grade one card. `asReview: false` for practice results, which are logged as practice by the caller */
function grade(id: string, rating: Grade, asReview = true) {
  const existing = state.cards[id];
  const p = parseCardId(id);
  const isNew = !existing && p.type === "word" && p.skill === "rec";
  const now = new Date();
  const card = existing ? toCard(existing) : createEmptyCard(now);
  const next = scheduler().repeat(card, now)[rating].card;
  const day = todayKey();
  let prev: DayLog = state.log[day] ?? { reviews: 0, newCards: 0, correct: 0 };
  if (asReview) {
    prev = tally({ ...prev, reviews: prev.reviews + 1, newCards: prev.newCards + (isNew ? 1 : 0), correct: prev.correct + (isPass(rating) ? 1 : 0) }, id, isPass(rating));
  }
  return { cards: { ...state.cards, [id]: fromCard(next) }, log: { ...state.log, [day]: prev }, revlog: withRevlog(id, rating, now) };
}

export function reviewCard(id: string, rating: Grade) {
  load();
  const g = grade(id, rating);
  let mistakes = state.mistakes;
  const p = parseCardId(id);
  // the open-mistakes list follows the scheduler: fail → listed, pass → cleared
  const mkey = p.type === "word" ? (p.skill === "rec" ? p.wordId : null) : p.key;
  if (mkey && rating === Rating.Again) mistakes = bump(mistakes, mkey, kindOf(mkey));
  else if (mkey && isPass(rating) && mistakes[mkey]) { mistakes = { ...mistakes }; delete mistakes[mkey]; }
  commit({ ...state, ...g, mistakes });
}

const kindOf = (key: string): Mistake["kind"] => {
  const k = key.split(":")[0];
  return isWordId(key) || k === "conf" || k === "cs" || k === "ime" ? "word" : k === "char" || k === "ch" || k === "cp" ? "char" : k === "grammar" || k === "gp" ? "grammar" : k === "listen" ? "listen" : "sentence";
};
function bump(m: AppState["mistakes"], key: string, kind: Mistake["kind"]) {
  return { ...m, [key]: { kind, count: (m[key]?.count ?? 0) + 1, last: new Date().toISOString() } };
}

/**
 * The single entry point for results from practice (listening, speaking, writing, grammar,
 * quizzes, games, readings…). `pct` is 0–100.
 *  - below 60 is a miss: it is listed under Mistakes and scheduled with FSRS (a card is created
 *    if needed), so it comes back on its own;
 *  - 60–84 is shaky, 85+ is solid: existing cards are graded Hard/Good, mistakes are cleared.
 * Word ids only take misses (a quiz isn't a substitute for the word's scheduled review).
 * Counts as practice toward the daily goal unless `practice: false` (the caller logs it already).
 * `schedule: true` creates a card even on a pass (used for grammar patterns once studied).
 */
export function recordResult(key: string, pct: number, opts: { practice?: boolean; kind?: Mistake["kind"]; schedule?: boolean } = {}) {
  load();
  const rating: Grade = pct < 60 ? Rating.Again : pct < 85 ? Rating.Hard : Rating.Good;
  const ok = rating !== Rating.Again;
  const isWord = isWordId(key);
  let next: AppState = state;
  // `schedule`: always keep a card for this item (grammar patterns), not only after a miss
  if (!ok || (!isWord && (state.cards[key] || opts.schedule))) next = { ...next, ...grade(key, rating, false) };
  const day = todayKey();
  const prev: DayLog = next.log[day] ?? { reviews: 0, newCards: 0, correct: 0 };
  const logged = tally({ ...prev, practice: (prev.practice ?? 0) + (opts.practice === false ? 0 : 1) }, key, ok);
  let mistakes = next.mistakes;
  if (!ok) mistakes = bump(mistakes, key, opts.kind ?? kindOf(key));
  else if (mistakes[key]) { mistakes = { ...mistakes }; delete mistakes[key]; }
  commit({ ...next, log: { ...next.log, [day]: logged }, mistakes });
}

/** credit answers that have no card (e.g. questions on a generated story) to a skill area and the daily goal */
export function logAnswers(area: SkillArea, right: number, total: number) {
  load();
  if (total <= 0) return;
  const day = todayKey();
  const prev: DayLog = state.log[day] ?? { reviews: 0, newCards: 0, correct: 0 };
  const [r, t] = prev.sk?.[area] ?? [0, 0];
  commit({ ...state, log: { ...state.log, [day]: { ...prev, practice: (prev.practice ?? 0) + total, sk: { ...prev.sk, [area]: [r + right, t + total] } } } });
}

/** remember that the learner picked word `b` when the answer was `a` (and grade `a` as missed) */
export function addConfusion(a: string, b: string) {
  load();
  if (a === b) return;
  const key = [a, b].sort().join("|");
  const prev = state.confusions[key];
  const count = (prev?.count ?? 0) + 1;
  const confusions = { ...state.confusions, [key]: { count, last: new Date().toISOString() } };
  // a pair mixed up twice gets its own contrast card, so it comes back until it's sorted out
  const cid = `conf:${key}`;
  const g = count >= 2 && !state.cards[cid] ? grade(cid, Rating.Again, false) : {};
  commit({ ...state, ...g, confusions });
}

/** keep an AI correction as a card that comes back for review */
export function saveFix(f: Omit<Fix, "added">): string {
  load();
  const id = "fix:" + hash(f.better + "|" + f.you);
  if (!state.fixes[id]) {
    const g = grade(id, Rating.Again, false);
    commit({ ...state, ...g, fixes: { ...state.fixes, [id]: { ...f, added: new Date().toISOString() } } });
  }
  return id;
}
export function removeFix(id: string) {
  load();
  const fixes = { ...state.fixes }; delete fixes[id];
  const cards = { ...state.cards }; delete cards[id];
  commit({ ...state, fixes, cards });
}
export const fixId = (better: string, you: string) => "fix:" + hash(better + "|" + you);
function hash(str: string) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return (h >>> 0).toString(36);
}

/**
 * Add words met in the learner's own material: each gets a card (due now) and keeps the
 * sentence it came from. Words outside HSK and the work vocabulary go to the personal word bank.
 */
export function addFoundWords(items: { id: string; zh: string; py: string; en: string; sentence: string; src?: string }[]) {
  load();
  const cards = { ...state.cards }, contexts = { ...state.contexts }, bank = { ...state.bank };
  const now = new Date().toISOString();
  for (const it of items) {
    if (it.id.startsWith("bank:") && !bank[it.id]) bank[it.id] = { zh: it.zh, py: it.py, en: it.en, added: now, ex: { zh: it.sentence, src: it.src } };
    if (!contexts[it.id]) contexts[it.id] = { zh: it.sentence, src: it.src };
    if (!cards[it.id]) cards[it.id] = fromCard(createEmptyCard());
  }
  commit({ ...state, cards, contexts, bank });
}

/** drop a card (e.g. a practice card the learner no longer wants) */
export function removeCard(id: string) {
  load();
  const cards = { ...state.cards }; delete cards[id];
  commit({ ...state, cards });
}

/** put words into the review queue right away (bypasses the daily new-card limit) */
export function addCards(ids: string[]) {
  load();
  const cards = { ...state.cards };
  let added = 0;
  for (const id of ids) if (!cards[id]) { cards[id] = fromCard(createEmptyCard()); added++; }
  if (added) commit({ ...state, cards });
  return added;
}

export function updateSettings(patch: Partial<AppState["settings"]>) {
  load();
  commit({ ...state, settings: { ...state.settings, ...patch } });
}
export function markGrammar(id: string) {
  load();
  commit({ ...state, grammarDone: { ...state.grammarDone, [id]: true } });
}
export function saveDialogueScore(id: string, pct: number) {
  load();
  commit({ ...state, dialoguesDone: { ...state.dialoguesDone, [id]: Math.max(pct, state.dialoguesDone[id] ?? 0) } });
}
export function saveReadingScore(id: string, pct: number) {
  load();
  commit({ ...state, readingsDone: { ...state.readingsDone, [id]: Math.max(pct, state.readingsDone[id] ?? 0) } });
}
export function saveTest(r: TestResult) {
  load();
  commit({ ...state, tests: [...state.tests, r] });
}
export function exportData(): string {
  load();
  return JSON.stringify(state, null, 2);
}
export function importData(json: string) {
  commit(normalize(JSON.parse(json)));
}
function bumpLog(patch: { practice?: number }) {
  const day = todayKey();
  const prev = state.log[day] ?? { reviews: 0, newCards: 0, correct: 0 };
  return { ...state.log, [day]: { ...prev, practice: (prev.practice ?? 0) + (patch.practice ?? 0) } };
}
/** credit n practice items (listening, speaking, writing, …) toward the daily goal & streak */
export function logPractice(n = 1) {
  load();
  commit({ ...state, log: bumpLog({ practice: n }) });
}
export function markKnown(ids: string[], known = true) {
  load();
  const next = { ...state.known };
  for (const id of ids) {
    if (known) next[id] = true;
    else delete next[id];
  }
  commit({ ...state, known: next });
}
export function setNote(id: string, note: string) {
  load();
  const notes = { ...state.notes };
  if (note.trim()) notes[id] = note; else delete notes[id];
  commit({ ...state, notes });
}
/** take an item off the open-mistakes list (its card keeps its schedule) */
export function clearMistake(key: string) {
  load();
  const mistakes = { ...state.mistakes };
  delete mistakes[key];
  commit({ ...state, mistakes });
}
export function addToBank(id: string, w: Omit<BankWord, "added">) {
  load();
  commit({ ...state, bank: { ...state.bank, [id]: { ...w, added: new Date().toISOString() } } });
}
export function removeFromBank(id: string) {
  load();
  const bank = { ...state.bank };
  delete bank[id];
  commit({ ...state, bank });
}
export function saveWriting(ch: string, pct: number) {
  load();
  commit({ ...state, writing: { ...state.writing, [ch]: Math.max(pct, state.writing[ch] ?? 0) } });
}

export function getState(): AppState {
  load();
  return state;
}
/** replace the whole state (used by cloud sync) */
export function replaceState(next: AppState) {
  load();
  commit(normalize(next));
}
export function resetData() {
  commit(DEFAULT_STATE);
}

// ---------- queue / stats ----------
export function buildQueue(
  s: AppState,
  words: { id: string }[],
  opts: { newLimit: number; skill?: Skill; unlockLimit?: number },
): { due: string[]; fresh: string[] } {
  const skill = opts.skill ?? "rec";
  const now = Date.now();
  const due = words
    .map((w) => skillCardId(w.id, skill))
    .filter((id) => s.cards[id] && new Date(s.cards[id].due).getTime() <= now)
    .sort((a, b) => +new Date(s.cards[a].due) - +new Date(s.cards[b].due));
  let fresh: string[];
  if (skill === "rec") {
    const newToday = s.log[todayKey()]?.newCards ?? 0;
    const room = Math.max(0, opts.newLimit - newToday);
    fresh = words.filter((w) => !s.cards[w.id] && !s.known[w.id]).slice(0, room).map((w) => w.id);
  } else {
    // produce/listen cards aren't new words: they open as the recognition card matures
    fresh = words
      .filter((w) => !s.cards[skillCardId(w.id, skill)] && skillUnlocked(s, w.id, skill))
      .slice(0, opts.unlockLimit ?? 15)
      .map((w) => skillCardId(w.id, skill));
  }
  return { due, fresh };
}

export function streak(s: AppState): number {
  let n = 0;
  const d = new Date();
  const active = (k: string) => (s.log[k]?.reviews ?? 0) + (s.log[k]?.practice ?? 0) > 0;
  if (!active(todayKey(d))) d.setDate(d.getDate() - 1); // today doesn't break the streak yet
  while (active(todayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export const isKnown = (c?: StoredCard) => !!c && c.state === State.Review && c.stability >= 7;
/** recognition cards only (one per word) */
export const wordCardIds = (s: Pick<AppState, "cards">) => Object.keys(s.cards).filter((id) => !id.includes(":") || id.startsWith("bank:"));
/** words the learner can be expected to recognise in a text: reviewed at least once successfully, or marked known */
export const isLearned = (s: AppState, id: string) => !!s.known[id] || (!!s.cards[id] && (s.cards[id].state === State.Review || s.cards[id].state === State.Relearning));

/** number of cards due now (optionally limited to a set of ids, or to word / practice cards) */
export function dueCount(s: AppState, ids?: Iterable<string> | "words" | "items"): number {
  const now = Date.now();
  const all = Object.keys(s.cards);
  const list = ids === "words" ? all.filter((id) => parseCardId(id).type === "word")
    : ids === "items" ? all.filter((id) => parseCardId(id).type === "item")
    : ids ? [...ids].filter((id) => s.cards[id]) : all;
  return list.filter((id) => new Date(s.cards[id].due).getTime() <= now).length;
}
/** ids of practice cards (everything that isn't a word card) due now, most overdue first */
export function dueItems(s: AppState): string[] {
  const now = Date.now();
  return Object.keys(s.cards)
    .filter((id) => parseCardId(id).type === "item" && new Date(s.cards[id].due).getTime() <= now)
    .sort((a, b) => +new Date(s.cards[a].due) - +new Date(s.cards[b].due));
}
/** accuracy per skill area over the last `days` days: null where there were fewer than `min` attempts */
export function areaAccuracy(s: AppState, days = 30, min = 5): Record<SkillArea, { ok: number; total: number; pct: number | null }> {
  const out = Object.fromEntries(AREAS.map((a) => [a.id, { ok: 0, total: 0, pct: null as number | null }])) as Record<SkillArea, { ok: number; total: number; pct: number | null }>;
  const d = new Date();
  for (let i = 0; i < days; i++) {
    const sk = s.log[todayKey(d)]?.sk;
    if (sk) for (const [a, [ok, t]] of Object.entries(sk) as [SkillArea, [number, number]][]) { out[a].ok += ok; out[a].total += t; }
    d.setDate(d.getDate() - 1);
  }
  for (const a of Object.values(out)) a.pct = a.total >= min ? Math.round((a.ok / a.total) * 100) : null;
  return out;
}
export const totalRevlog = (s: AppState) => Object.values(s.revlog).reduce((a, l) => a + l.length, 0);
