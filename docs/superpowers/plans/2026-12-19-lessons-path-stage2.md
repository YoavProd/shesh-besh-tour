# Lessons path, stage 2: plain words — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the 16 existing lessons in plain, tutoring language, with a glossary that guarantees each lesson only uses words taught before it, no engine scores, a takeaway per lesson, and a note when a lesson uses words from lessons you haven't done.

**Architecture:** A glossary module (`src/lessons/terms.ts`) defines each term's forms and plain explanation, and a scanner that finds terms in a string. Lessons gain `teaches` and `takeaway`. Content tests enforce gating, no-jargon and per-arc limits, switched on arc by arc through a `REWRITTEN` set as each arc's copy is rewritten. Positions and authored best answers do not change; only words do.

**Tech Stack:** Preact + TypeScript, Vitest, GNU Backgammon nets in `src/engine/gnubg.ts`; `npx vite-node scripts/xg.ts rank "XGID=…"` prints win and gammon chances per play for authoring.

**Spec:** `docs/superpowers/specs/2026-12-19-lessons-path-design.md` (stage (b)). Builds on branch `claude/lessons-path` (stage 1, PR #73); this branch is `claude/lessons-copy`.

## Global Constraints

- Positions (`xgid`), worked-example moves and quiz `best` answers are unchanged; the engine-agreement tests stay green throughout.
- Terms assumed known, never gated: point and its number, checker, the bar, hit, home board, bearing off, doubles (the dice), pips as steps, gammon.
- No equity numbers (`/[+−-]\d\.\d{2,}/`), no "ply", no "equity" in lesson copy. `%` only in the cube arc. Compare plays as "about N games in M", "N of 36 rolls", or gammon chances in the same words.
- Every `why` still contains a number.
- Limits once rewritten: concept ≤ 60 words (90 in arc `pro`); `why` ≤ 3 sentences (4 in arcs `coming-home` and `pro`).
- Voice: "you", short sentences, one idea per step; a term is explained in plain words the first time its lesson uses it, e.g. "an *anchor*: two of your checkers together in their home board, where they can't be hit." Use `*term*` (italic) for the first use; `**bold**` stays for key phrases as today.
- Lesson ids unchanged.

## Term ownership

Each term is taught by exactly one lesson. Starting assignment (an implementer may add a term to the lesson that first needs it, and must record that in the ledger):

| Lesson | Teaches |
|---|---|
| opening-replies | blot, make-point, loose-hit, bar-point, golden-point |
| opening-replies-2 | anchor, split, builder, midpoint |
| safe-plays | shot, cover |
| race-pip-count | pip-count, race, contact |
| priming | prime |
| blitz | blitz, closed-board |
| adv-bear-in | bear-in, gap, stack |
| bear-off-safe | clear-point |
| cube-doubling | cube, double, take, pass, market |
| cube-take-point | take-point |
| cube-redouble | redouble, own-cube |
| adv-connectivity | connectivity |
| adv-non-commitment | flexibility |
| adv-robustness | robustness |
| adv-return-shots | return-shot |
| adv-timing | timing, crunch |

## Review Focus

1. A term inside move notation or a number word ("6-1", "the 5 point") must not count as a glossary term use — only words do. (Task 1 scanner test.)
2. "doubles" (the dice) must not match the cube term `double`; "Doubles are the best opening replies" in arc 1 must pass gating. (Task 1 scanner test.)
3. A player who already finished every earlier lesson never sees the earlier-words note; a player opening lesson 1 never sees it. (Task 2 test.)
4. A wrong answer on the puzzle of the day shows no equity number either (same component). (Task 2 browser check.)
5. At text size 136 the takeaway line and the earlier-words note wrap cleanly in portrait and landscape. (Task 2 browser check.)

---

### Task 1: Glossary, scanner, lesson fields and the copy checks

**Files:**
- Create: `src/lessons/terms.ts`, `src/lessons/terms.test.ts`
- Modify: `src/lessons/types.ts`, `src/lessons/lessons.test.ts`

**Interfaces:**
- Produces:
  - `interface Term { key: string; forms: string[]; plain: string }` — `forms` are exact words or phrases, matched case-insensitively on word boundaries; `plain` is the one-line explanation.
  - `export const TERMS: Term[]` (all keys in the table above)
  - `export function termsIn(text: string): string[]` — keys whose forms appear in `text`, ignoring text inside move notation tokens (`/\d+\/\d+/`-style moves, dice like `6-1`).
  - `Lesson.teaches?: string[]`, `Lesson.takeaway?: string` (optional until Task 8).
  - In `lessons.test.ts`: `const REWRITTEN = new Set<string>([])` of arc ids; `copyOf(l: Lesson): string[]` returning title, concept text, example captions, quiz `why`s (and `takeaway`).

- [ ] **Step 1: Write the failing tests**

`terms.test.ts`:
- `termsIn('You hit their blot and make your 5 point')` → contains `'blot'`, not `'golden-point'` (only the form "golden point" / "5 point" when listed counts — decide forms so that "5 point" is NOT a form; "golden point" is).
- `termsIn('Doubles are the best opening replies')` → not contains `'double'`.
- `termsIn('13/7* 8/7 with 6-1')` → `[]`.
- `termsIn('Two anchors hold')` → contains `'anchor'` (plural form listed).
- Every `TERMS` key is unique and every term has ≥1 form and a non-empty `plain`.

`lessons.test.ts`, new `describe('plain words')` over lessons whose `arcOf(l).id` is in `REWRITTEN`:
- has `takeaway` (≤ 15 words) and `teaches` with keys that exist in `TERMS`.
- gating: for each lesson in path order, `termsIn(copyOf(l).join(' '))` ⊆ union of `teaches` of this and earlier lessons.
- no jargon: copy has no match for `/[+−-]\d\.\d{2,}/`, `/\bply\b/i`, `/\bequity\b/i`; no `%` unless arc is `cube`.
- limits per Global Constraints.
- Existing limit test (`longForm`) applies only to lessons NOT in `REWRITTEN`.

- [ ] **Step 2: Run to see them fail** — `npx vitest run src/lessons` → FAIL (`./terms` missing).
- [ ] **Step 3: Implement `terms.ts` and the type fields.**
- [ ] **Step 4: Run** — `npx vitest run src/lessons` → PASS (REWRITTEN empty, so the plain-words block checks nothing yet).
- [ ] **Step 5: Commit** — "Lessons: glossary and plain-words checks".

### Task 2: Takeaway, earlier-words note, no equity on wrong answers

**Files:**
- Modify: `src/lessons/path.ts`, `src/lessons/path.test.ts`, `src/ui/Lesson.tsx`, `src/motion/learn.css`

**Interfaces:**
- Consumes: `TERMS`, `termsIn`, `Lesson.teaches`, `Lesson.takeaway` (Task 1); `LESSONS`, `lessonById`.
- Produces: `earlierWords(lesson: Lesson, profile: Pick<Profile, 'lessons'>): { terms: string[]; first?: Lesson }` — terms the lesson's copy uses that are taught by EARLIER lessons the player hasn't finished, in path order, and the earliest such lesson.

- [ ] **Step 1: Failing tests in `path.test.ts`** (use a fake lesson list is not possible; use real lessons and give two test lessons `teaches` via the real content once Task 3+ land — so here test with real `LESSONS[0]`):
  - `earlierWords(LESSONS[0], prof({})).terms` → `[]`.
  - for any lesson L, with every lesson before L done → `terms` is `[]`.
  - for `race-pip-count` with nothing done → `first?.id` is the earliest lesson owning a term `race-pip-count` uses, or `undefined` if it uses none (assert consistency: `terms.length === 0` iff `first === undefined`).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `earlierWords`, then in `Lesson.tsx`:
  - Concept card: when `terms.length`, one line above the text: "This uses *a* and *b* from earlier lessons." (with "and N more" past two, using each term's first form), and a text button "Start with {first.title}" calling `onOpen(first.id)`. Never blocks.
  - Summary: show `lesson.takeaway` as a quoted line under the score when present (class `ls-takeaway`).
  - Delete the `ls-loss` "gives up … in equity" span (affects puzzle too).
- [ ] **Step 4: Run** `npm run build && npx vitest run` → PASS.
- [ ] **Step 5: Browser check** (preview `sbt-lessons`): wrong answer in a lesson and in the puzzle of the day shows no equity; Review Focus 5 at text size 136 portrait and landscape.
- [ ] **Step 6: Commit** — "Lesson: takeaway, earlier-words note, no equity numbers".

### Tasks 3–7: Rewrite one arc each

One task per arc, same shape. Task 3 `first-moves` (3 lessons), Task 4 `counting` + `game-plans` (3 lessons), Task 5 `coming-home` (2), Task 6 `cube` (3), Task 7 `pro` (5).

**Files:** the arc's `src/lessons/content/*.ts`; `src/lessons/lessons.test.ts` (add the arc id(s) to `REWRITTEN`); `src/lessons/terms.ts` only if a term is added (ledger it).

- [ ] **Step 1: Add the arc id(s) to `REWRITTEN`.**
- [ ] **Step 2: Run** `npx vitest run src/lessons/lessons.test.ts` → FAIL (missing takeaway/teaches, jargon, gating).
- [ ] **Step 3: Rewrite each lesson's title, concept text, captions, `why`s; add `teaches` (per Term ownership) and `takeaway`.** For every engine comparison, run `npx vite-node scripts/xg.ts rank "<xgid with dice>"` (checker) or read `cubeDecision` probs (cube) and restate as win/gammon chances or rolls out of 36. Keep every fact true to the engine. Move `race-pip-count`'s doubling rule of thumb (double at ~8% lead, take up to ~12%) into `cube-doubling`.
- [ ] **Step 4: Run** `npx vitest run src/lessons` → PASS (including engine-agreement tests, unchanged).
- [ ] **Step 5: Commit** — "Lessons: plain words for <arc title>".

### Task 8: Lock it in

**Files:** `src/lessons/types.ts`, `src/lessons/lessons.test.ts`, `src/lessons/terms.test.ts`

- [ ] **Step 1: Tests:** every `TERMS` key is taught by exactly one lesson among the 16, except keys reserved for stage 3 (`direct-shot`, `indirect-shot`, `holding-game` if added) listed in `const LATER = [...]`; remove `longForm` and the old limit test.
- [ ] **Step 2:** Make `teaches` and `takeaway` required; `REWRITTEN` becomes all arc ids (or the plain-words block drops the filter).
- [ ] **Step 3: Run** `npm run build && npx vitest run` → PASS.
- [ ] **Step 4: Commit** — "Lessons: every lesson in plain words".

### Task 9: Ship

- [ ] Browser pass over one lesson per arc at text size 136 (portrait + landscape), reading the copy as a casual player.
- [ ] Run `feature-video-proof` (if Playwright is available; otherwise say so).
- [ ] Push `claude/lessons-copy`, open a draft PR based on `claude/lessons-path`.
