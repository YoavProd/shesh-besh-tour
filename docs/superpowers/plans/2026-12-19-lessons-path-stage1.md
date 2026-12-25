# Lessons path, stage 1: arcs and the arc-card Learn screen — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Basics/Advanced lesson lists with one ordered path of six arcs, shown as arc cards on the Learn tab, using the existing 16 lessons and their existing copy.

**Architecture:** `src/lessons/index.ts` gains an `ARCS` list that defines the path; `LESSONS` becomes its flattening. Pure path logic (recommended next lesson, arc progress, next lesson after a given one) lives in a new `src/lessons/path.ts` with unit tests. `src/ui/Lessons.tsx` is rewritten to render arc cards from that logic; the old `track` field and helpers are removed last.

**Tech Stack:** Preact + TypeScript, Vite, Vitest; CSS in `src/motion/learn.css`.

**Spec:** `docs/superpowers/specs/2026-12-19-lessons-path-design.md` (stage (a) only: copy rewrites, glossary, `teaches`/`takeaway`, the earlier-words note and the four new lessons are later stages).

## Global Constraints

- Lesson ids never change; `Profile.lessons` and `src/coach.ts` lesson links keep working untouched.
- No lesson is ever locked. Dimmed arcs stay tappable.
- Recommended next = first lesson in path order whose progress step is not `'done'`.
- One arc card open at a time; default is the arc holding the recommended next lesson.
- "Next lesson" after finishing follows the whole path, crossing arcs.
- Must work at the largest text size (textSize 136), portrait and landscape; keep the felt/gold tokens (`--gold`, `--gold-hi`, `--muted`, `--line`, `--success`), sizes scale with `calc(Npx * var(--fs, 1))` like the rest of `learn.css`.
- Existing lesson copy is untouched in this stage.

## Review Focus

1. Fresh profile with no lessons started → arc 1 open, `opening-replies` ringed with Start. (Task 1 test.)
2. A lesson mid-quiz is not done → it is the recommended one and its status still reads "Quiz: x of y answered". (Task 1 test.)
3. Every lesson done → no ring, no Start pill, every arc shows complete, no crash choosing the open arc. (Task 1 test.)
4. Finishing the last lesson of an arc → "Next lesson" points to the first lesson of the next arc; finishing the last lesson of the path → no "Next lesson". (Task 1 test.)
5. Largest text size in landscape → arc title and "x of y" wrap without overlapping, curve stays inside the card. (Task 2 manual check.)

---

### Task 1: The path: `ARCS` and path logic

**Files:**
- Modify: `src/lessons/index.ts`
- Create: `src/lessons/path.ts`
- Test: `src/lessons/path.test.ts`, `src/lessons/lessons.test.ts`

**Interfaces:**
- Produces (in `src/lessons/index.ts`):
  - `interface Arc { id: string; title: string; credit?: string; lessons: Lesson[] }`
  - `export const ARCS: Arc[]`
  - `export const LESSONS: Lesson[] = ARCS.flatMap((a) => a.lessons)`
  - `export const arcOf = (l: Lesson): Arc`
  - (`lessonsIn`, `trackOf` stay for now; removed in Task 3.)
- Produces (in `src/lessons/path.ts`):
  - `nextLessonId(profile: Profile): string | undefined`
  - `openArcId(profile: Profile): string` — arc of `nextLessonId`, or the last arc's id when all are done
  - `arcDone(arc: Arc, profile: Profile): number` — lessons in the arc whose step is `'done'`
  - `lessonAfter(id: string): Lesson | undefined` — next lesson in `LESSONS` order

- [ ] **Step 1: Write the failing tests**

In `lessons.test.ts`, replace the "ships the ten basic lessons…" test with:

```ts
it('orders the path in six arcs', () => {
  expect(ARCS.map((a) => [a.id, a.lessons.map((l) => l.id)])).toEqual([
    ['first-moves', ['opening-replies', 'opening-replies-2', 'safe-plays']],
    ['counting', ['race-pip-count']],
    ['game-plans', ['priming', 'blitz']],
    ['coming-home', ['adv-bear-in', 'bear-off-safe']],
    ['cube', ['cube-doubling', 'cube-take-point', 'cube-redouble']],
    ['pro', ['adv-connectivity', 'adv-non-commitment', 'adv-robustness', 'adv-return-shots', 'adv-timing']],
  ]);
  expect(LESSONS).toHaveLength(16);
});
```

New `path.test.ts`, with `const prof = (lessons: Profile['lessons']) => ({ lessons }) as Profile;` and `const done = { step: 'done', answers: {} } as const;`:

- `nextLessonId(prof({}))` → `'opening-replies'`; `openArcId(prof({}))` → `'first-moves'`.
- With `opening-replies`, `opening-replies-2`, `safe-plays` done and `race-pip-count` at `{ step: 'quiz', answers: { 0: 'right' } }` → `nextLessonId` is `'race-pip-count'`, `openArcId` is `'counting'`.
- All of `LESSONS` done → `nextLessonId` is `undefined`, `openArcId` is `'pro'`, and `ARCS.every((a) => arcDone(a, p) === a.lessons.length)`.
- `arcDone(ARCS[0], …)` with only `safe-plays` done → `1`.
- `lessonAfter('safe-plays')?.id` → `'race-pip-count'`; `lessonAfter('cube-redouble')?.id` → `'adv-connectivity'`; `lessonAfter('adv-timing')` → `undefined`.

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run src/lessons/path.test.ts src/lessons/lessons.test.ts`
Expected: FAIL (`ARCS` / `./path` not found).

- [ ] **Step 3: Implement `ARCS`, `arcOf` in `index.ts` and the four functions in `path.ts`**

Arc titles: `First moves`, `Counting`, `Game plans`, `Coming home`, `The cube`, `Thinking like a pro`. Arc 6's `credit` is the current Advanced intro sentence from `Lessons.tsx` (`INTRO.advanced`), moved here. Path functions use `progressOf` from `./progress`.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `npx vitest run src/lessons`
Expected: PASS (the old word/sentence limit tests still key on `track` and still pass).

- [ ] **Step 5: Commit**

```bash
git add src/lessons/index.ts src/lessons/path.ts src/lessons/path.test.ts src/lessons/lessons.test.ts
git commit -m "Lessons: one path of six arcs"
```

### Task 2: The arc-card Learn screen and path-wide "Next lesson"

**Files:**
- Modify: `src/ui/Lessons.tsx`, `src/ui/Lesson.tsx`, `src/motion/learn.css`, `src/motion/desktop.css`
- Create (if missing): `.claude/launch.json` (`npm run dev`, port 5173)

**Interfaces:**
- Consumes: `ARCS`, `LESSONS`, `nextLessonId`, `openArcId`, `arcDone`, `lessonAfter` from Task 1; existing `progressOf`, `score`, `status()` and `fraction()` stay as they are in `Lessons.tsx`.
- Produces: `LessonList({ profile, openLesson })` with the same props as today (App.tsx unchanged).

- [ ] **Step 1: Rewrite `LessonList` as arc cards**

Layout, top to bottom:
- Course line, kept from today: "**N of 16** lessons done" with the bar (`N` = done count across `LESSONS`).
- One intro line (`p.fine`): "Six arcs, from your first moves to thinking like a pro. Every lesson is open; the ringed one is next."
- One `section.ls-arc` per arc, classes `is-open` (the open one), `is-complete` (`arcDone === lessons.length`), `is-ahead` (arc index > index of the arc holding `nextLessonId`; dimmed, still clickable).
  - Header is a `button.ls-arc-head` with `aria-expanded`, showing "Arc n" (small, muted), the title, "x of y" (`--success` when complete), and an `ArcCurve`. Clicking it opens that arc.
  - Open body: one `button` row per lesson — a dot (`is-done` filled gold, `is-next` ringed in `--gold-hi`), the title, `status(l, profile)` under it, and a gold "Start" pill on the recommended lesson (other rows keep today's "Replay ›" / "Continue ›" / "Start ›" side text). Arc 6's `credit` shows as `p.fine` under its rows.
- Remember the open arc in a module variable `lastArc` (replaces `lastTrack`), falling back to `openArcId(profile)`.
- Remove the Basics/Advanced segmented control and `INTRO`.

`ArcCurve({ lessons, profile, next })`: an `aria-hidden` SVG, `viewBox="0 0 248 40"`, width 100%, path `M14 34 Q124 -6 234 34`. Lesson k of n sits at t = n === 1 ? 0.5 : k / (n − 1) on the quadratic: `x = (1−t)²·14 + 2(1−t)t·124 + t²·234`, `y = (1−t)²·34 + 2(1−t)t·(−6) + t²·34`. The path is drawn dashed in `--line-strong` with a solid `--gold` overlay from t=0 to the last done dot's t.

- [ ] **Step 2: Style it in `learn.css`**

Replace the `.ls-node` rules with `.ls-arc*` rules: card border `--line`, open card border `--gold`, `is-ahead` at opacity .6, radius `--radius-m`. Text sizes use `calc(… * var(--fs, 1))`. In `desktop.css`, swap the `.tile.ls-node` selector for `.ls-arc` so cards span the column as tiles do today.

- [ ] **Step 3: Path-wide "Next lesson" in `Lesson.tsx`**

Replace the `lessonsIn(trackOf(lesson))` lookup at the summary with `lessonAfter(id)`; drop those imports.

- [ ] **Step 4: Type-check and test**

Run: `npm run build && npx vitest run`
Expected: build succeeds, all tests PASS.

- [ ] **Step 5: Check it in the browser**

`preview_start` the dev server, open the Learn tab, and confirm with `read_page` and screenshots:
- Fresh profile: arc 1 open, `Replying to the opening` ringed with Start, other arcs dimmed below.
- Tapping arc 5 opens it and closes arc 1; tapping a lesson opens it; Back returns with arc 5 still open.
- Finish `safe-plays` (or seed progress via the console) → its summary's "Next lesson" opens `Racing and the pip count`.
- Settings text size at the largest (136), portrait 375×812 and landscape 812×375: nothing overlaps or clips (Review Focus 5).
- No console errors.

- [ ] **Step 6: Commit**

```bash
git add src/ui/Lessons.tsx src/ui/Lesson.tsx src/motion/learn.css src/motion/desktop.css
git commit -m "Learn tab: arc cards along one path"
```

### Task 3: Remove the Basics/Advanced track

**Files:**
- Modify: `src/lessons/types.ts`, `src/lessons/index.ts`, `src/lessons/lessons.test.ts`, the six `src/lessons/content/adv*.ts` files

**Interfaces:**
- Consumes: `arcOf` from Task 1.
- Produces: `Lesson` without `track`; no `LessonTrack`, `lessonsIn` or `trackOf` exports.

- [ ] **Step 1: Re-key the copy limits on arcs in `lessons.test.ts`**

Replace the `adv` set and `l.track === 'advanced'` checks: a lesson is "long-form" when `arcOf(l).id === 'pro' || l.id === 'adv-bear-in'` (today's copy for `adv-bear-in` is 87 words and 4-sentence explanations; stage (b) sets the final per-arc limits). Long-form: concept ≤ 90 words, `why` ≤ 4 sentences; otherwise 45 and 2, as today.

- [ ] **Step 2: Remove `track`**

Delete `track` and `LessonTrack` from `types.ts`, `trackOf`/`lessonsIn` from `index.ts`, and `track: 'advanced'` from the six content files.

- [ ] **Step 3: Type-check and test**

Run: `npm run build && npx vitest run`
Expected: build succeeds (no remaining references), all tests PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lessons
git commit -m "Lessons: drop the Basics/Advanced track"
```

### Task 4: Ship

- [ ] **Step 1:** Run the `feature-video-proof` skill for the new Learn tab (video goes to `docs/feature-videos/lessons-path/`, not committed).
- [ ] **Step 2:** Push `claude/lessons-path` and open a draft PR describing stage 1, linking the spec.
