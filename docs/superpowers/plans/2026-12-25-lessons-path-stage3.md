# Lessons path, stage 3: four new lessons — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill the four gaps in the path: `first-roll`, `shots`, `holding`, `pick-a-plan`, taking it from 16 to 20 lessons.

**Architecture:** Four content files in `src/lessons/content/`, slotted into `ARCS`. No UI change. The existing content tests (engine agreement, taught words, limits, no engine scores) cover each new lesson automatically.

**Tech Stack:** Preact + TypeScript, Vitest, GNU Backgammon nets in `src/engine/gnubg.ts`.

**Spec:** `docs/superpowers/specs/2026-12-19-lessons-path-design.md`, stage (c). Branch `claude/lessons-new`, on top of `claude/lessons-copy` (PR #75).

## Global Constraints

- Copy rules of the spec: only taught words, new words marked `_word_` where explained, no engine scores, "N games in 100" or "N of 36 rolls", concept ≤ 60 words, `why` ≤ 3 sentences, takeaway ≤ 15 words.
- Every quiz answer is GNU Backgammon's best play at 0- and 2-ply; every number in the copy comes from the 2-ply ranking.
- Existing lesson ids, positions and answers do not change. Saved progress is untouched.
- The puzzle pool is not rebuilt, so no day's puzzle changes.

## Decisions

| Lesson | Place | Teaches | Example | Quiz |
|---|---|---|---|---|
| `first-roll` Your first roll: making points | first in First moves | blot, make-point, back-checker (moved from `opening-replies`, now the second lesson) | opening 4-2: 8/4 6/4 | openings 6-1, 5-3, 6-5, 5-2 |
| `shots` Shots: how many rolls hit you | first in Counting | direct-shot, indirect-shot (new terms) | 5-4: 13/8 13/9, 2 shots against 12 | four plays where some blot must stay; best leaves it 8 steps away |
| `holding` Holding: wait on an anchor | after Priming | holding-game (new term) | 4-1: 24/20 6/5 makes the anchor | build while waiting (4-2, 5-4), leave with a double (3-3); one anchor only, no back games |
| `pick-a-plan` Picking your plan | last in Game plans | none | 5-5: ahead, run | attack, wall, hold, run |

A player who finished `opening-replies` before this ships will see `first-roll` recommended next; that is the path working as designed.

## Review Focus

1. A player with the old 16 lessons all done: the path recommends `first-roll`, and nothing they finished is lost.
2. `opening-replies` still reads well as the second lesson, for someone who opens it first.
3. Sensible plays that match the lesson's advice should not be marked wrong with an explanation that ignores them.
4. "Direct shot" must not match inside "indirect shot".
5. The arc cards still fit with 4 dots in Game plans and First moves at text size 136.

---

### Task 1: The path has 20 lessons

**Files:** Modify `src/lessons/index.ts`, `src/lessons/terms.ts`, `src/lessons/path.test.ts`, `src/lessons/terms.test.ts`, `src/lessons/content/openingReplies.ts`; create `content/firstRoll.ts`, `content/shots.ts`, `content/holding.ts`, `content/pickAPlan.ts`.

**Interfaces:** each file exports a `Lesson` (`firstRoll`, `shots`, `holding`, `pickAPlan`); `TERMS` gains `direct-shot`, `indirect-shot`, `holding-game`.

- [ ] **Step 1: Failing tests.** `path.test.ts`: arc membership equals the spec's table (20 ids in order); a profile with the old 16 done gets `nextLessonId` `first-roll`. `terms.test.ts`: `termsIn('an indirect shot')` is `['shot', 'indirect-shot']`.
- [ ] **Step 2: Run** `npx vitest run src/lessons` → FAIL on those tests.
- [ ] **Step 3: Write the four lessons**, move the three terms' marks out of `opening-replies`, register them in `ARCS`.
- [ ] **Step 4: Run** `npx vitest run src/lessons` → PASS.
- [ ] **Step 5:** Check every number in the new copy against the engine by script.
- [ ] **Step 6: Commit** "Lessons: four new lessons complete the path".

### Task 2: Ship

- [ ] Build and full test run.
- [ ] Browser pass over the four lessons and the arc cards at text size 136, portrait and landscape.
- [ ] Fresh review of the branch, one fix pass.
- [ ] Push `claude/lessons-new`, draft PR based on `claude/lessons-copy`.
