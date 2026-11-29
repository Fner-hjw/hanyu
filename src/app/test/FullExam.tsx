"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, Volume2 } from "lucide-react";
import { Badge, Progress } from "@/components/ui";
import { AiError, chat, parseJson, useAiConfig } from "@/lib/ai";
import { playUrl, speak, stopAll } from "@/lib/audio";
import { sentenceAudio } from "@/lib/data";
import type { ExamQ } from "@/lib/exam";
import { FORMATS, sectionScore, type FullExam as Exam, type WriteQ } from "@/lib/fullExam";
import { logPractice, recordResult, saveTest } from "@/lib/store";

type Sec = "listening" | "reading" | "writing";
const LABEL: Record<Sec, string> = { listening: "Listening 听力", reading: "Reading 阅读", writing: "Writing 书写" };
type Answers = { listening: Record<number, number>; reading: Record<number, number>; writing: Record<number, string> };

export function FullExam({ exam, onQuit }: { exam: Exam; onQuit: () => void }) {
  const f = FORMATS[exam.level];
  const sections: Sec[] = ["listening", "reading", ...(exam.writing.length ? (["writing"] as const) : [])];
  const [si, setSi] = useState(0);
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<Answers>({ listening: {}, reading: {}, writing: {} });
  const [done, setDone] = useState(false);
  const sec = sections[si];
  const finishSection = () => {
    stopAll();
    if (si + 1 < sections.length) { setSi(si + 1); setStarted(false); } else setDone(true);
  };
  if (done) return <Results exam={exam} answers={answers} onBack={onQuit} />;
  const minutes = sec === "writing" ? f.writing!.minutes : f[sec].minutes;
  const count = sec === "writing" ? exam.writing.length : exam[sec].length;
  if (!started) {
    return (
      <div className="card mx-auto max-w-lg p-6 text-center">
        <div className="eyebrow">HSK {exam.level} full exam · part {si + 1} of {sections.length}</div>
        <h2 className="mt-1 text-2xl font-semibold">{LABEL[sec]}</h2>
        <p className="mt-2 text-muted">{count} questions · {minutes} minutes</p>
        <p className="mt-2 text-sm text-muted">
          {sec === "listening" ? "Each recording plays automatically once; you can play it one more time." : sec === "reading" ? "You can move between questions freely until time runs out." : "Put words in order, and write sentences with the words given."}
          {" "}When the time is up, the section ends and unanswered questions count as wrong.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button className="btn btn-primary" onClick={() => setStarted(true)}>Start {sec}</button>
          <button className="btn" onClick={onQuit}>Leave the exam</button>
        </div>
      </div>
    );
  }
  return sec === "writing"
    ? <WritingSection key="w" qs={exam.writing} minutes={minutes} answers={answers.writing} onAnswer={(i, v) => setAnswers((a) => ({ ...a, writing: { ...a.writing, [i]: v } }))} onFinish={finishSection} />
    : <ChoiceSection key={sec} sec={sec} qs={exam[sec]} minutes={minutes} answers={answers[sec]} onAnswer={(i, k) => setAnswers((a) => ({ ...a, [sec]: { ...a[sec], [i]: k } }))} onFinish={finishSection} />;
}

function useCountdown(minutes: number, onEnd: () => void) {
  const [end] = useState(() => Date.now() + minutes * 60000);
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(false);
  const cb = useRef(onEnd);
  useEffect(() => { cb.current = onEnd; });
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= end && !ended.current) { ended.current = true; cb.current(); }
    }, 1000);
    return () => clearInterval(id);
  }, [end]);
  const left = Math.max(0, end - now);
  return { left, label: `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}` };
}

function Header({ title, i, n, timer, onFinish }: { title: string; i: number; n: number; timer: { left: number; label: string }; onFinish: () => void }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
      <span className="font-semibold">{title}</span>
      <span className="text-muted">{i + 1}/{n}</span>
      <span className={`ml-auto flex items-center gap-1 font-mono ${timer.left < 60000 ? "text-accent" : ""}`} role="timer" aria-label={`Time left ${timer.label}`}><Clock size={14} /> {timer.label}</span>
      <button className="btn btn-sm" onClick={() => { if (confirm("Finish this section now?")) onFinish(); }}>Finish section</button>
    </div>
  );
}

function Navigator({ n, i, answered, onGo }: { n: number; i: number; answered: (k: number) => boolean; onGo: (k: number) => void }) {
  return (
    <div className="mt-4 flex flex-wrap gap-1" aria-label="Questions">
      {Array.from({ length: n }, (_, k) => (
        <button key={k} onClick={() => onGo(k)} aria-label={`Question ${k + 1}${answered(k) ? ", answered" : ""}`} aria-current={k === i ? "step" : undefined}
          className={`h-7 w-7 rounded-md text-xs ${k === i ? "bg-accent text-accent-fg" : answered(k) ? "bg-good-soft" : "bg-card2 text-muted"}`}>{k + 1}</button>
      ))}
    </div>
  );
}

function ChoiceSection({ sec, qs, minutes, answers, onAnswer, onFinish }: { sec: "listening" | "reading"; qs: ExamQ[]; minutes: number; answers: Record<number, number>; onAnswer: (i: number, k: number) => void; onFinish: () => void }) {
  const [i, setI] = useState(0);
  const [plays, setPlays] = useState<Record<number, number>>({});
  const timer = useCountdown(minutes, onFinish);
  const q = qs[i];
  const play = (k: number) => {
    const qq = qs[k];
    if (!qq?.audio) return;
    setPlays((p) => ({ ...p, [k]: (p[k] ?? 0) + 1 }));
    stopAll();
    void (qq.audio.sentence ? playUrl(sentenceAudio(qq.audio.sentence), qq.audio.text) : speak(qq.audio.text, 0.9));
  };
  // listening: the recording plays once by itself when a question is first shown
  useEffect(() => {
    if (sec !== "listening" || plays[i]) return;
    const t = setTimeout(() => play(i), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, sec]);
  return (
    <div className="mx-auto max-w-2xl">
      <Header title={LABEL[sec]} i={i} n={qs.length} timer={timer} onFinish={onFinish} />
      <Progress value={(Object.keys(answers).length / qs.length) * 100} className="mb-4" label="Answered" />
      <div className="card space-y-4 p-5">
        {q.audio && (
          <button className="btn" disabled={(plays[i] ?? 0) >= 2} onClick={() => play(i)}>
            <Volume2 size={16} /> {(plays[i] ?? 0) >= 2 ? "Played twice" : (plays[i] ?? 0) === 1 ? "Play once more" : "Play"}
          </button>
        )}
        {q.passage && <div className="han max-h-72 overflow-y-auto rounded-xl bg-card2 p-4 text-[1.05rem] leading-relaxed">{q.passage.split("\n").map((p, k) => <p key={k} className="mb-2">{p}</p>)}</div>}
        <p className={q.optionsHan ? "han text-lg" : "text-lg"}>{q.prompt}</p>
        <div className="grid gap-2">
          {q.options.map((o, k) => <button key={k} className={`opt ${q.optionsHan ? "han text-[1.05rem]" : ""}`} data-state={answers[i] === k ? "picked" : undefined} onClick={() => onAnswer(i, k)}>{o}</button>)}
        </div>
        <div className="flex justify-between">
          <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
          {i + 1 < qs.length ? <button className="btn btn-primary" onClick={() => setI(i + 1)}>Next</button> : <button className="btn btn-primary" onClick={onFinish}>Finish section</button>}
        </div>
      </div>
      <Navigator n={qs.length} i={i} answered={(k) => answers[k] !== undefined} onGo={(k) => { stopAll(); setI(k); }} />
    </div>
  );
}

function WritingSection({ qs, minutes, answers, onAnswer, onFinish }: { qs: WriteQ[]; minutes: number; answers: Record<number, string>; onAnswer: (i: number, v: string) => void; onFinish: () => void }) {
  const [i, setI] = useState(0);
  const timer = useCountdown(minutes, onFinish);
  const q = qs[i];
  return (
    <div className="mx-auto max-w-2xl">
      <Header title={LABEL.writing} i={i} n={qs.length} timer={timer} onFinish={onFinish} />
      <div className="card space-y-4 p-5">
        {q.kind === "order" ? <OrderQ key={q.id} q={q} value={answers[i] ?? ""} onChange={(v) => onAnswer(i, v)} /> : (
          <div>
            <p className="text-sm text-muted">Write a sentence using this word.</p>
            <div className="mt-2 flex items-baseline gap-2"><span className="hanzi text-4xl">{q.word.zh}</span><span className="text-accent">{q.word.py}</span><span className="text-sm text-muted">{q.word.en.split(";")[0]}</span></div>
            <textarea className="han input mt-3 min-h-24 text-lg" value={answers[i] ?? ""} onChange={(e) => onAnswer(i, e.target.value)} placeholder="用这个词写一个句子……" aria-label="Your sentence" />
          </div>
        )}
        <div className="flex justify-between">
          <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
          {i + 1 < qs.length ? <button className="btn btn-primary" onClick={() => setI(i + 1)}>Next</button> : <button className="btn btn-primary" onClick={onFinish}>Finish the exam</button>}
        </div>
      </div>
      <Navigator n={qs.length} i={i} answered={(k) => !!answers[k]?.trim()} onGo={setI} />
    </div>
  );
}

function OrderQ({ q, value, onChange }: { q: Extract<WriteQ, { kind: "order" }>; value: string; onChange: (v: string) => void }) {
  // the answer is stored as the indices picked so far, e.g. "2,0,3"
  const picked = value ? value.split(",").map(Number) : [];
  const built = picked.map((k) => q.pieces[k]).join("");
  return (
    <div>
      <p className="text-sm text-muted">Put the words in the right order to make a sentence.</p>
      <div className="han mt-3 min-h-12 rounded-xl bg-card2 p-3 text-2xl">{built || <span className="text-base text-muted">…</span>}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {q.pieces.map((p, k) => <button key={k} className="opt han px-3 text-xl" disabled={picked.includes(k)} onClick={() => onChange([...picked, k].join(","))}>{p}</button>)}
      </div>
      {picked.length > 0 && <button className="btn btn-sm mt-3" onClick={() => onChange(picked.slice(0, -1).join(","))}>Undo</button>}
    </div>
  );
}

/* ---------- results ---------- */

type Verdict = { ok: boolean; note?: string };

function Results({ exam, answers, onBack }: { exam: Exam; answers: Answers; onBack: () => void }) {
  const cfg = useAiConfig();
  const f = FORMATS[exam.level];
  const composeIdx = exam.writing.map((q, i) => (q.kind === "compose" ? i : -1)).filter((i) => i >= 0);
  const [verdicts, setVerdicts] = useState<Record<number, Verdict>>({});
  const [checking, setChecking] = useState(false);
  const [saved, setSaved] = useState(false);

  // sentences written with a given word: the AI marks them, or the learner does against a model
  useEffect(() => {
    const todo = composeIdx.filter((i) => answers.writing[i]?.trim());
    if (!cfg || !todo.length) return;
    let live = true;
    const t = setTimeout(() => setChecking(true), 0);
    const list = todo.map((i) => { const q = exam.writing[i] as Extract<WriteQ, { kind: "compose" }>; return { i, word: q.word.zh, text: answers.writing[i] }; });
    chat(cfg, {
      system: "You mark HSK writing answers. Reply with JSON only.",
      messages: [{ role: "user", content: `HSK ${exam.level}. Each learner sentence must use the given word correctly and be grammatical, natural Chinese. Return [{"i": number, "ok": true/false, "note": short English reason}].\n${JSON.stringify(list)}` }],
      effort: "low", maxTokens: 2000,
    }).then((out) => {
      const j = parseJson<{ i: number; ok: boolean; note?: string }[]>(out);
      if (live && Array.isArray(j)) setVerdicts(Object.fromEntries(j.filter((x) => typeof x.i === "number").map((x) => [x.i, { ok: !!x.ok, note: x.note }])));
    }, (e) => { if (!(e instanceof AiError)) console.error(e); }).finally(() => live && setChecking(false));
    return () => { live = false; clearTimeout(t); };
    // marked once when the results open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const right = (sec: "listening" | "reading") => exam[sec].filter((q, i) => answers[sec][i] === q.answer).length;
  const writingRight = exam.writing.filter((q, i) => {
    if (q.kind === "order") return answers.writing[i] && answers.writing[i].split(",").map((k) => q.pieces[+k]).join("") === q.answer;
    return !!answers.writing[i]?.trim() && verdicts[i]?.ok === true;
  }).length;
  const scores = {
    listening: sectionScore(right("listening"), exam.listening.length),
    reading: sectionScore(right("reading"), exam.reading.length),
    ...(exam.writing.length ? { writing: sectionScore(writingRight, exam.writing.length) } : {}),
  } as Record<Sec, number>;
  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  const max = Object.keys(scores).length * 100;
  const passed = total >= f.pass;
  const pendingSelf = composeIdx.some((i) => answers.writing[i]?.trim() && verdicts[i] === undefined) && !checking;

  const save = () => {
    if (saved) return;
    setSaved(true);
    const all = [...exam.listening.map((q, i) => ({ q, ok: answers.listening[i] === q.answer })), ...exam.reading.map((q, i) => ({ q, ok: answers.reading[i] === q.answer }))];
    logPractice(all.length + exam.writing.length);
    for (const { q, ok } of all) if (q.mistake) recordResult(q.mistake.key, ok ? 100 : 0, { practice: false, kind: q.mistake.kind });
    const bySection = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, { correct: v, total: 100 }]));
    saveTest({ date: new Date().toISOString(), kind: "full", estimated: passed ? exam.level : Math.max(0, exam.level - 1), bySection, byLevel: { [exam.level]: { correct: total, total: max } } });
  };
  // save once the writing marks are in (or straight away when there's nothing to mark)
  useEffect(() => { if (!checking && !pendingSelf) { const t = setTimeout(save, 0); return () => clearTimeout(t); } });

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="card pop p-6 text-center">
        <div className="eyebrow">HSK {exam.level} full practice exam</div>
        <div className={`mt-1 text-5xl font-bold ${passed ? "text-good" : "text-accent"}`}>{total}<span className="text-2xl text-muted"> / {max}</span></div>
        <p className="mt-1 font-semibold">{passed ? "Pass, 合格！" : `Not yet: the pass mark is ${f.pass}`}</p>
      </div>
      <div className="card space-y-2 p-4">
        {(Object.keys(scores) as Sec[]).map((k) => (
          <div key={k} className="flex items-center gap-3 text-sm"><span className="w-28">{LABEL[k]}</span><Progress className="flex-1" value={scores[k]} tone={scores[k] >= 60 ? "good" : "accent"} label={`${LABEL[k]} score`} /><span className="w-14 text-right">{scores[k]}/100</span></div>
        ))}
        {checking && <p className="text-xs text-muted">Your AI is marking the sentences you wrote…</p>}
      </div>
      {composeIdx.length > 0 && (
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">Your sentences</h2>
          {composeIdx.map((i) => {
            const q = exam.writing[i] as Extract<WriteQ, { kind: "compose" }>;
            const v = verdicts[i];
            return (
              <div key={i} className="rounded-xl bg-card2 p-3 text-sm">
                <div><b className="hanzi text-lg">{q.word.zh}</b> · <span className="han">{answers.writing[i] || "—"}</span></div>
                {q.model && <div className="mt-1 text-muted">Example: <span className="han">{q.model.zh}</span> {q.model.en}</div>}
                {v ? <div className={`mt-1 ${v.ok ? "text-good" : "text-accent"}`}>{v.ok ? "✓ Correct" : "✗ Not quite"}{v.note ? `: ${v.note}` : ""}</div>
                  : answers.writing[i]?.trim() && !checking && (
                    <div className="mt-2 flex items-center gap-2"><span className="text-muted">Was yours correct?</span>
                      <button className="btn btn-sm" onClick={() => setVerdicts((m) => ({ ...m, [i]: { ok: true } }))}>Yes</button>
                      <button className="btn btn-sm" onClick={() => setVerdicts((m) => ({ ...m, [i]: { ok: false } }))}>No</button>
                    </div>
                  )}
              </div>
            );
          })}
        </section>
      )}
      <ReviewList exam={exam} answers={answers} />
      <div className="flex justify-center"><button className="btn btn-primary" onClick={onBack}>Back to tests</button></div>
    </div>
  );
}

function ReviewList({ exam, answers }: { exam: Exam; answers: Answers }) {
  const wrong = useMemo(() => (["listening", "reading"] as const).flatMap((sec) => exam[sec].map((q, i) => ({ q, picked: answers[sec][i], sec })).filter((x) => x.picked !== x.q.answer)), [exam, answers]);
  const order = exam.writing.flatMap((q, i) => (q.kind === "order" ? [{ q, i }] : []));
  return (
    <details className="card p-4">
      <summary className="cursor-pointer font-semibold">Review answers ({wrong.length} wrong in listening and reading, added to Mistakes)</summary>
      <ul className="mt-3 space-y-3 text-sm">
        {wrong.map(({ q, picked, sec }) => (
          <li key={q.id} className="border-b border-line pb-3 last:border-0">
            <Badge>{LABEL[sec]}</Badge> <span className="han">{q.prompt}</span>
            <div className="han mt-0.5">Your answer: {picked !== undefined ? q.options[picked] : "—"} · Correct: <b>{q.options[q.answer]}</b></div>
            {q.explain && <div className="han mt-0.5 text-muted">{q.explain}</div>}
          </li>
        ))}
        {order.map(({ q, i }) => {
          const built = (answers.writing[i] ?? "").split(",").filter(Boolean).map((k) => q.pieces[+k]).join("");
          return built !== q.answer ? <li key={q.id} className="border-b border-line pb-3 last:border-0"><Badge>Writing</Badge> <span className="han">{built || "—"}</span><div className="han mt-0.5">Correct: <b>{q.answer}</b> <span className="text-muted">{q.en}</span></div></li> : null;
        })}
      </ul>
    </details>
  );
}
