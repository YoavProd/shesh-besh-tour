# Lessons as a path: six arcs, plain words

## Why

The Learn tab today is two flat lists (Basics, Advanced) in an order that doesn't teach: Basics opens with the cube's take point and market losers, the hardest idea in the game, and the three cube lessons are split across the list. The copy assumes a player who already knows the vocabulary (take point, market loser, anchor, builder, spare, slot, midpoint) and quotes engine scores on nearly every step ("+0.66", "at 2-ply"), which mean nothing to most players.

The goal is one path a player can follow from the first lesson to strong play, where every lesson only uses words and ideas taught before it, written like a patient tutor, not an engine report.

## Who it's for

Players who already know the rules and have played (Shesh Besh at home, casual online), and play by feel. No rules lesson. The path starts at early checker play.

## Goals

- One ordered path of six arcs, from first moves to advanced checker play.
- Copy a casual player understands: every term explained the first time it appears, no engine scores, one idea per step.
- A Learn screen that feels like a trail: you see all six arcs, what's done, and where you go next.
- Fill the obvious gaps in the path with four new lessons.

## Non-goals

- Teaching the rules of backgammon.
- Match play, Crawford, gammon-value tables, back games.
- Spaced review of old lessons (a natural follow-up, not this project).
- Changing how a single lesson runs (concept card → worked example → quiz) or how answers are graded.

## Anti-goals

- Locking lessons. Every lesson stays open; experienced players can jump anywhere. (The current "nothing locked" promise holds.)
- Losing anyone's saved progress. Lesson ids never change.
- Dumbing down: the answers are still GNU Backgammon's best plays; only the explanation changes.

## The path

✚ = new lesson. Existing lessons keep their ids.

| Arc | Title | Lessons, in order |
|---|---|---|
| 1 | First moves | ✚ `first-roll` Your first roll: making points · `opening-replies` Replying to the opening · `opening-replies-2` Replying with doubles · `safe-plays` Blots and safe plays |
| 2 | Counting | ✚ `shots` Shots: how many rolls hit you · `race-pip-count` The pip count: who's ahead |
| 3 | Game plans | `priming` Priming: build a wall · ✚ `holding` Holding: anchors in their home board · `blitz` The blitz · ✚ `pick-a-plan` Picking your plan |
| 4 | Coming home | `adv-bear-in` Bearing in without leaving shots · `bear-off-safe` Bearing off against an anchor |
| 5 | The cube | `cube-doubling` When to double · `cube-take-point` Take or pass · `cube-redouble` Owning the cube |
| 6 | Thinking like a pro | `adv-connectivity` · `adv-non-commitment` · `adv-robustness` · `adv-return-shots` · `adv-timing` |

20 lessons. Rationale for the order (from Magriel's *Backgammon*, Simborg's syllabus on bkgm.com and Paul Money's GammonLife lessons, which agree): opening play → counting (shots, then race) → game plans → bearing in and off → the cube → advanced principles. Shots come before game plans because every plan trades risk; the race comes before "picking your plan" because the race decides the plan; the cube comes after the game plans because doubling judgement rests on knowing who's winning and why.

Moves within the path:
- `cube-take-point` moves from first in Basics to the middle of the cube arc.
- `adv-bear-in` moves from Advanced to Arc 4.
- `race-pip-count` loses its doubling rule of thumb (8% lead / take until 12%); that idea moves into `cube-doubling`, since the cube hasn't been taught yet in Arc 2.
- The Robertie/Clay credit moves from the Advanced intro to Arc 6's card.

## Copy rules

1. **One new word at a time.** Each lesson declares the terms it teaches. A term is explained in plain words the first time it appears, in that lesson: "an *anchor*: two of your checkers together in their home board, where they can't be hit." After that, any lesson may use it.
2. **Only taught words.** A lesson may use a term only if it or an earlier lesson in the path teaches it. A unit test enforces this against a glossary (below).
3. **No engine scores.** No equity numbers (+0.66), no "ply", no "equity". Compare plays in win chances a person can picture: "this wins about 2 games in 3; the next best about 1 in 2", or "26 of 36 rolls miss you." Counts out of 36 are encouraged; they're the game's own language. Cube lessons may use percentages ("you need to win about 1 game in 4 to take").
4. **A tutor's voice.** "You", short sentences, one idea per step. Limits loosen slightly to make room for inline explanations: concept cards 60 words (90 in Arc 6); quiz `why` 3 sentences (4 in Arcs 4 and 6).
5. **A takeaway.** Each lesson ends with one line to remember, shown on the finish screen: "Make points, don't just move checkers."

Terms assumed known (they're part of the rules): point and its number, checker, the bar, hit, home board, bearing off, doubles, pips as "steps a die moves", gammon (winning double because they haven't borne off any checkers).

When the best play wins about as often as the next best but wins more gammons (common in blitz and priming), say so in the same terms: "both win about 2 games in 3, but this one wins a gammon about 1 game in 4, the other 1 in 8." The builder will want a small script that pulls win and gammon chances for the two plays from the engine.

### Glossary

A new `src/lessons/terms.ts`: each term has a key, the words that count as using it (e.g. `anchor`, `anchors`), and its plain explanation. Starting list (the builder adds any others the rewrite uses): blot, make a point, builder, slot, split, spare, midpoint, bar point, golden point (5 point), shot / direct shot / indirect shot, pip count, race, prime, anchor, blitz, closed board, holding game, bear in, gap, stack, cube, double, take, pass, take point, market loser, redouble, cube ownership, connectivity, flexibility, non-commitment, robustness, return shot, timing, crunch.

A term is taught by the first lesson in the path that uses it. So Arc 1 teaches *anchor*, *shot*, *builder* and *golden point* (its existing lessons already need them); the later `shots` lesson teaches *direct shot*, *indirect shot* and counting out of 36, and `holding` teaches *holding game*, building on *anchor*. The "taught exactly once" and gating tests run from stage (b) on the rewritten arcs; new lessons in stage (c) slot in without moving terms.

Each `Lesson` gains:
- `teaches: string[]`: term keys introduced here.
- `takeaway: string`: the one-line lesson to remember.

## The Learn screen (arc cards)

Replaces the Basics/Advanced switch and list.

- Header: "Learn" and "N of 20 done".
- Six cards stacked, one per arc: arc number and title, "x of y" (green when the arc is complete), and a curved line with one dot per lesson: filled gold when done, outlined when not, the recommended next lesson ringed.
- One card is open at a time: by default the arc holding the recommended next lesson. An open card lists its lessons (dot, title, status line as today: "4 questions · about 5 min", "Quiz: 2 of 4 answered", "Done · 3 of 4 right"), with a gold "Start" pill on the recommended one. Tapping another card opens it; tapping a lesson opens it.
- Recommended next = the first lesson in path order not done. When all are done, no ring, and every arc shows complete.
- Arcs ahead of the recommended one are dimmed, never locked.
- The screen remembers which card was open while the app is open (as `lastTrack` does today).
- Opening a lesson that uses terms taught by earlier lessons you haven't finished shows one line at the top of the concept card, naming at most two terms: "This uses *pip count*, *anchor* and 3 more words from earlier lessons." with a link to the earliest such lesson. It never blocks, and doesn't show once every earlier lesson is done.
- After a lesson, "Next lesson" follows the whole path, crossing into the next arc.
- The quiz feedback line after a wrong answer drops its equity number ("gives up 0.12 in equity", `Lesson.tsx`); it names the best play and shows the `why`. This applies to the puzzle of the day too, since it shares the component.
- Must work at the largest text size (textSize 136), portrait and landscape, and keep the current felt/gold look.

## Data model

- `src/lessons/index.ts` exports `ARCS: { id, title, credit?, lessons: Lesson[] }[]`; `LESSONS = ARCS.flatMap(a => a.lessons)`; `arcOf(lesson)`.
- `track`, `LessonTrack`, `lessonsIn`, `trackOf` go away; `Lesson.tsx`'s "Next lesson" uses `LESSONS` order.
- Progress (`Profile.lessons`, keyed by id) is unchanged. Coach links (`src/coach.ts`) keep working because ids don't change.

## Tests

- Path order and arc membership match the table above.
- Every lesson has `takeaway`; every `teaches` key exists in the glossary; every glossary term is taught exactly once.
- Term gating: scanning concept text, example captions, quiz `why` and title, any glossary word used before the lesson that teaches it fails.
- No engine jargon in copy: fails on equity-looking numbers (`[+−-]\d\.\d{2,}`), "ply", "equity".
- Existing checks stay: legal worked examples, graded quiz answers match GNU Backgammon, 3–5 quiz items.
- Word and sentence limits key on arc, as in copy rule 4.

## Approaches

1. **In three stages (chosen).** (a) The path: arcs, new order, arc-card Learn screen, path-wide "Next lesson", with existing copy. (b) Rewrite copy arc by arc, adding `teaches`/`takeaway`, the glossary and the gating test; turn the gating and no-jargon tests on per arc as each is rewritten. The "uses earlier terms" note ships with (b). (c) The four new lessons. Each stage ships on its own; the order is fixed in the first.
2. One release with everything: one reveal, but a long wait and old jargon stays live until the end.
3. Copy first, screen last: clearer words sooner, but the jumbled order stays visible longer.

Chosen because the jumbled order is the most visible problem and stage (a) fixes it fastest.

## Decided with the user

- Learners know the rules; start at early checker play.
- Six arcs in the order above; Basics/Advanced become one path, Arc 6 is where advanced starts.
- Clear, tutoring language; terms explained on first use; no engine scores.
- Lessons stay open; the recommended next lesson is marked; jumping ahead shows a note, never a lock.
- Arc-card trail UI (option B from the mockups).
- Staged delivery, path and screen first.

## Calls made by Claude (open to change)

- Existing ids kept, so `opening-replies` and `opening-replies-2` stay two lessons rather than merging.
- `adv-bear-in` moves to Arc 4; `race-pip-count`'s doubling rule moves to `cube-doubling`.
- Win chances phrased as "about N games in M" or "N of 36 rolls"; percentages only in cube lessons.
- A `takeaway` line per lesson, shown on the finish screen.
- *Gammon* counts as a known rules word; plays that win by gammons are explained in gammon chances.
- Terms are taught where first used, so Arc 1 teaches *anchor*, *shot*, *builder*, *golden point*.
- The earlier-words note names at most two terms and links to the earliest unfinished lesson.
- Copy limits loosen a little (60-word concept cards, 3-sentence explanations).
- The "gives up 0.12 in equity" quiz line loses its number, in lessons and the puzzle of the day.

## Left to the builder

- Exact wording of every lesson (within the rules above), and the glossary's explanations.
- Positions for the four new lessons: 3–5 quiz items each, authored as XGIDs and checked by GNU Backgammon like the others.
- Animation and exact layout of the arc cards, within the existing design tokens.
- How the term scan tokenises text (word boundaries, plurals via the glossary's word list).
