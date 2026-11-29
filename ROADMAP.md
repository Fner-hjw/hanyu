# Roadmap – goal: a complete Chinese learning platform

Goal: one place to learn and practise everything – vocabulary (HSK 1–9 + business), characters and
writing, pronunciation, listening, speaking, reading, grammar, dialogues, tests – with spaced repetition,
a guided path and progress tracking.

| Phase | Scope | Status |
|---|---|---|
| 0 | MVP: flashcards, 6 dialogues, 12 grammar points, reader, level test, optional Supabase sync | done |
| 1 | Foundation: design system + app shell; data pipeline (11k HSK words, 4,354 sentences with audio, characters) | done |
| 2 | Learn path (levels → units), vocabulary browser, flashcards v2 | done |
| 3 | Listening, speaking (speech recognition), pronunciation; toolkit and reading library | done |
| 4 | Handwriting trainer + radicals, 61 grammar points, 21 dialogues with role-play | done |
| 5 | Adaptive placement + generated mock exams, numbers & money trainer, progress & study plan | done |
| 6 | Mistakes notebook, personal word bank, games, installable app (PWA) | done |
| 7 (in progress) | Account rework + email/password/OAuth sign-in (done); offline mode (done); AI connection with your own key + conversation partner (/talk) + sentence composition (/compose) (done); more finance readings/dialogues + HSK 4–5 example sentences (done); HSKK speaking test (done); independent content audit (done); examples for every HSK 1–6 word (done) | done |
| 8 | Study effectiveness: one FSRS store for every module (typed cards, per-skill word memories, practice cards), daily session, leech help, look-alikes, corrections as cards, reader mining, text coverage, retention setting, reminders; legacy mistakes migrated to cards; FSRS parameter fitting; 27 contrast sets | done (look-alikes awaiting native-speaker review: docs/native-review-look-alikes.md) |
| 9 | CI (lint, typecheck, tests, build) and `npm test`; tone grading from pitch (Speak, Pronounce, practice cards); AI-written stories and listening passages at the learner's level; typing (input-method) practice; fixed 65 untranslated example sentences, 349 recorded examples added to HSK 7–9 words, AI examples on demand | done |
| 10 | Progress stored in IndexedDB (moved from localStorage, save-failure warning, cross-tab updates); work fields with 196 new words (IT, sales, supply chain, legal, office life) mixed into daily new words; first-run setup and a Path start level (also set from placement); WCAG 2.1 AA audit across all pages, no violations; local problem log and error page | done |
| 11 | Your own material (paste, PDF, Word, share target, bookmarklet) with sentence context on cards; voice mode in Talk; work writing tasks; review forecast and exam projection; grammar weak spots from tagged corrections, fed into the daily session; characters by components with sound families | done |
| 12 | Navigation grouped by goal (Compose folded into Writing); incremental chunked cloud sync; work phrases as review cards; then-vs-now on your documents and stories; shared decks and classes (Supabase tables + RLS, tested locally); traditional characters; full-length timed HSK exams; safer saving when the page closes | done |
| 13 | Beginner content: 18 dialogues and 11 readings for HSK 1–3 written within each level's vocabulary (checked automatically), 3 beginner Talk scenarios, exams use them; older content relabelled to the level its vocabulary actually fits | done (native-speaker review: docs/native-review-beginner.md) |

Each phase ends with a green build, lint, browser smoke test and a commit.

## Data sources (all open)
- HSK 3.1 syllabus word list – `hsk3.1-syllabus` (MIT)
- English meanings and dictionary – CC-CEDICT, CC BY-SA 4.0
- Graded sentences with audio – `no7z/hsk-sentences-audio`, CC BY-SA 4.0 (audio generated with CosyVoice2, Apache-2.0)
- Character decomposition – Wikimedia Commons CCD table via `chinese-characters-decomposition` (MIT)
- Stroke-order data – `hanzi-writer-data` (Arphic Public License), loaded at runtime
