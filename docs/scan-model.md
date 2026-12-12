# Scan a board: how the photo is read

**Scan a board** (Play tab) sends a photo to the `scan-board` edge function, which asks **Claude Haiku 5.5** (medium effort, structured JSON output) where the checkers are. The player then checks and corrects the read on an editable board before playing on. Signed-in players only, 10 scans a week each (rolling 7 days); the photo is not stored.

## Why a vision model and not a detector

First benchmark (2026-12-12): the 5 labelled photos of [JvitorS23/backgammon-checker-detection-openCV](https://github.com/JvitorS23/backgammon-checker-detection-openCV) (`bgsamples/`, per-point counts in `bgsamples_truth.json`; the repo has no licence, so the photos are not copied here).

| reader | boards exactly right | points right |
|---|---|---|
| YOLOv5 detector from [nitzankoll/backGammon-analyzer](https://github.com/nitzankoll/backGammon-analyzer) (MIT), run in the browser | 0 of 5 | about 50 to 60% (one photo: no board found) |
| Claude Haiku 5.5, medium effort | **5 of 5** | **120 of 120** |

The detector finds roughly the right number of checkers but undercounts tall stacks and its half-board boxes don't line up with the points on boards unlike its training photos; tuning thresholds and placement didn't help. Haiku read bar checkers, 5-stacks and a board with the halves stacked top and bottom correctly. Five photos, one run each: a strong signal, not a guarantee. The on-device detector (ONNX export, geometry, eval and dataset-merge scripts, fine-tuning notes) is kept in git history at commit `47116d9` of branch `feat/scan-board` if offline reading is ever wanted.

## Cost

Haiku 5.5 is $0.10 per million input tokens and $0.50 per million output tokens (prompts up to 100K tokens). The app shrinks the photo to 1280 px on its long side (JPEG, quality 0.8; about 180 to 230 KB).

| part | tokens (estimate) | cost |
|---|---|---|
| photo (about width x height / 750) | about 1,000 | $0.00010 |
| prompt | about 350 | $0.00004 |
| answer, the JSON itself | about 130 | $0.00007 |
| model thinking at medium effort (not measured, assumed up to 2,000) | 0 to 2,000 | up to $0.00100 |

**About $0.0002 to $0.0012 per scan**, so 1,000 scans cost roughly 20 cents to 1.20 dollars, and the 10-a-week cap bounds one player at about 1.2 cents a week. These are estimates from the price list, not metered: the function logs `usage` (real token counts) and `ms` for every scan, so read the real figures off the function logs after the first scans.

## Time

**Not measured against the real API**: there was no API key in the build environment. What is known: a read is one request with one image and a short answer, so seconds, not tens of seconds, is the expectation; subagent runs reading the same photos took 18 to 47 s, but that includes starting an agent, a file-read round trip and about 85K tokens of agent overhead, so it overstates the real call. The function returns `ms` (model call only) and the app measures the whole wait including the upload; both should be checked once the function is deployed, and `SCAN_TIMEOUT_MS` (45 s) and the wording thresholds in `ScanBoard.tsx` adjusted to what is seen.

### What the player sees while waiting

The wait is treated as a screen, not a spinner:

- the photo stays on screen with a soft sweep moving down it, and an indeterminate bar (it doesn't pretend to know the progress);
- the status line changes with elapsed time: 0 to 2 s "Sending your photo…", to 6 s "Finding the checkers…", to 12 s "Counting each stack…", to 25 s "Still on it. Tall stacks take a little longer.", after that "Taking longer than usual…" with "You can wait, or cancel and try again.";
- **Cancel** is always there and really aborts the request; leaving the screen aborts it too;
- after 45 s the read gives up with "That took too long. Try again, or set the board up by hand.";
- the status line is a polite live region for screen readers; with reduced motion the sweep and bar stop moving.

For testing the screen without the server: in a dev build open `/?scan=demo&delay=8000` (any delay in ms).

## To deploy

```
supabase db push                                  # bg_scans table (weekly limit)
supabase secrets set ANTHROPIC_API_KEY=...
supabase functions deploy scan-board
```
