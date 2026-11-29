# 汉语 Hanyu Easy – Chinese for life & work

A complete, free Chinese learning platform (Next.js 16 · TypeScript · Tailwind v4 · FSRS spaced repetition).
Works offline-first in the browser; optional Supabase sync across devices; installable on your phone.

## What's inside
| Area | Features |
|---|---|
| **Today** | First-run setup (level, work fields, pace); daily goal ring, streak, due cards, level progress, shortcuts to mistakes and the path; optional daily reminder and due-count app badge |
| **Daily session** | One guided ~15–20 min flow: due reviews (every skill), new words from the next Path unit, due practice cards, and a skills block weighted toward your weakest skill (and exam sections when an exam is close) |
| **Path** | HSK 1–9 split into 20-word units: words, real sentences in context (recorded audio), quick quiz, unit flashcards |
| **Review** | FSRS flashcards over any deck (HSK levels, units, business topics, all due, mistakes, my words); separate memory per skill (recognise, produce, listen); production cards unlock once recognition is stable; leech help (components, look-alikes, more examples, memory hook) for cards forgotten 4+ times; adjustable desired retention; scheduler parameters can be fitted to your own review history (Progress) |
| **Practice review** | Everything missed in Listen, Speak, Write, Grammar, Read, Dialogues, Games, Tests, plus Talk/Compose corrections and studied grammar patterns, scheduled with FSRS and reviewed in place |
| **Look-alikes** | Contrast sets for look-alike characters and near-synonyms with drills; word pairs you mix up in quizzes and games are collected and drilled |
| **Your material** | Paste text or open a PDF, Word or HTML file from work: see what you know, pick the new words (your fields first) and study them with the sentence you met them in; share text from your phone (installed app) or a desktop bookmarklet |
| **Characters** | Characters learned through their parts (好 after 女 and 子), ordered by usefulness, with sound families (青 → 请清情晴), stroke order, words and memory hooks; characters and components become review cards |
| **Vocabulary** | 10,958 HSK 3.1 words + 559 hand-written work words in six fields (Office essentials for everyone; Finance, IT & software, Sales & marketing, Supply chain & manufacturing, Legal & compliance); tone-insensitive search; word sheet with examples, characters, CC-CEDICT senses, notes |
| **Talk** | AI role-play (16 scenarios incl. work calls) in text or voice mode: replies read aloud, your spoken answers sent and tone-checked |
| **Listen** | 4,354 graded sentences with real recordings (normal/slow); meaning quiz; dictation in 汉字 or pinyin with per-character feedback |
| **Speak** | Speech-recognition scoring (homophone-tolerant) plus an on-device tone check from your pitch (contour per syllable vs the expected tone), read-aloud, shadowing, English→Chinese; record & compare your voice |
| **Pronounce** | Tone contours, hear-the-tones trainer, say-the-tones trainer with pitch feedback (single & pairs), pinyin explorer, minimal pairs (zh/z, sh/s, n/l, an/ang…) |
| **Write** | Stroke order animation, tracing and writing from memory on a 米字格; 100 radicals |
| **Read** | Graded texts with comprehension and a “you know N%” coverage badge (filter for the 90–98% sweet spot); paste-any-text reader with tap-a-word glosses; saved words keep the sentence they came from |
| **Stories** | Texts and listening passages written by your connected AI from words you know plus a few from your next Path unit, with “you know N%”, tap-a-word help, read-aloud and comprehension questions |
| **Typing** | Input-method practice: type toneless pinyin, pick the right characters among homophones; misses scheduled, mix-ups saved to Look-alikes |
| **Writing** | Two modes: 15 workplace writing tasks (reply to emails, chase payments, meeting summaries, WeChat messages) with AI feedback on grammar, tone and formality, a model answer, and corrections saved as cards |
| **Dialogues** | 21 dialogues (daily life + work) with play-all, role-play where you speak your lines, quiz |
| **Grammar** | 61 patterns HSK 1–6 with pitfalls, examples and drills |
| **Games** | Match pairs, sentence builder, 60-second speed round |
| **Tests** | Adaptive placement, generated mock exams, and full-length timed HSK 1–6 practice exams (listening, reading, writing; scored out of 100 per section like the real test) |
| **Work toolkit** | 12 email templates, 127 phrases in 10 situations (learnable as review cards; 2 new a day in the daily session), numbers & money trainer (万/亿), 40 measure words, etiquette |
| **Classes & shared decks** | Share a word list by link; teachers create classes, assign decks and Path units and see each member's summary (streak, weekly activity, words known, assignment progress) |
| **Display** | Simplified or traditional characters (Taiwan / Hong Kong forms, via OpenCC) |
| **Account** | Sync, backup, storage use, and a local Problems log with a copy-ready report |
| **Mistakes / Progress** | Everything you got wrong in one place; heatmap, retention, skills, study plan for an exam date |

## Run
```bash
npm install
npm run dev     # http://localhost:3000
npm run build
npm test        # all unit tests and content checks (CI runs lint, typecheck, tests, build)
```

## Deploy (free)
Push to GitHub → import the repo on vercel.com → Deploy. For cross-device sync follow the steps on the app's **/account** page (Supabase, free tier), and run `supabase/schema.sql` in the Supabase SQL editor. Newer blocks in that file (incremental sync, classes and shared decks) are safe to run again on an existing project; until they are run, sync falls back to the original whole-row table and Classes shows setup instructions. `supabase/tests/` checks the schema and its row-level security against a local PostgreSQL.

## Data & licences
| Data | Source | Licence |
|---|---|---|
| HSK word list (revised syllabus, Nov 2025: cumulative 300 / 500 / 1,000 / 2,000 / 3,600 / 5,400 / 11,000 words) | `hsk3.1-syllabus` | MIT |
| Meanings, dictionary | CC-CEDICT (MDBG) | CC BY-SA 4.0 |
| Graded sentences & audio | no7z/hsk-sentences-audio | CC BY-SA 4.0 |
| Character decomposition | Wikimedia Commons CCD | — |
| Stroke data (runtime) | hanzi-writer-data | Arphic PL |

Derived files in `public/data` and `public/dict` are shared under CC BY-SA 4.0. Regenerate with `scripts/build-data.mjs` / `scripts/build-dict.mjs`.

## Content & quality checks
```bash
npx tsx scripts/check-content.mts <ccd.json>   # structure, punctuation, pinyin vs CC-CEDICT, radicals
npx tsx scripts/check-vocab.mts                 # business-pack pinyin
npx tsx scripts/check-levels.mts                      # beginner content stays within its HSK level
npx tsx scripts/check-confusables.mts                 # look-alikes: readings vs CC-CEDICT, one answer per drill
npx tsx scripts/review-sheet.mts                      # regenerate docs/native-review-look-alikes.md
for t in study optimize pinyin merge compare syllables shuffle numbers exam; do npx tsx scripts/test-$t.mts; done
```
Hand-written content (grammar, dialogues, readings, toolkit, business words) was drafted with AI assistance and reviewed; a native-speaker pass is still recommended.
