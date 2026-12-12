# Scan a board: the reader

**Scan a board** (Play tab) reads a photo of a real board **on the phone**; nothing is uploaded. The reader is a small YOLOv5 object detector plus plain arithmetic.

## Where it comes from

- Model: `model.pt` from [nitzankoll/backGammon-analyzer](https://github.com/nitzankoll/backGammon-analyzer) (MIT, © 2025 nitzan koll), a YOLOv5 detector with four classes: `checker` (dark), `white_checker` (light), `half_board`, `bar`. His write-up: <https://medium.com/@nitzankolatacz/how-i-used-machine-learning-to-beat-my-friends-at-backgammon-fb541ec1c0e5>.
- We converted it to ONNX (`scripts/scan/export_onnx.py`, 27 MB, opset 12) so it runs in the browser with `onnxruntime-web` (WASM). It is fetched on first use and cached by the service worker; it is not precached.
- The step from detections to points follows his `backgammon.py` (left or right half by the bar, top or bottom by the half's middle, six points across each half). It lives in `src/scan/layout.ts` and is covered by tests. The review screen lets the player correct anything it gets wrong.

## What it expects

A photo from **straight above**, the whole board in frame, the two halves side by side (the common folding board). The author took all his training photos this way. Angled photos, boards seen end-on and boards with the halves stacked top and bottom are not handled.

## Licence notes

- The repository and the weights are MIT. The detector was trained with **YOLOv5, which is AGPL-3.0**; whether that reaches the weights is unsettled (Ultralytics says it does). The app only runs the ONNX file and contains no YOLOv5 code, but if that matters for how the app is distributed, retrain on a permissively licensed detector (e.g. an Apache-2.0 one) using the same dataset and classes.
- The training data is the author's own photos plus whatever Roboflow sets he used; not published with the repo.

## How good is it?

**Not good enough as shipped.** First benchmark (2026-12-12): the 5 labelled photos of [JvitorS23/backgammon-checker-detection-openCV](https://github.com/JvitorS23/backgammon-checker-detection-openCV) (`bgsamples/`, per-point counts in `bgsamples_truth.json`; the repo has no licence, so the photos are not copied here). Truth is counts per point, without colour or the bar, so only counts are compared.

| setting | boards exactly right | points right |
|---|---|---|
| model as shipped (confidence 0.6, his placement) | 0 of 5 | 47 of 72 (one photo: no board found) |
| confidence 0.25 to 0.4 | 0 of 5 | about 60% |
| placing by checker width instead of half-box proportions | 0 of 5 | about 48% |
| looser box merging (NMS 0.6 / 0.75) to keep stacks | 0 of 5 | worse (more duplicate boxes) |

What goes wrong: the detector finds roughly the right number of checkers (31 to 37 per photo against 30 in play, so a few false boxes) but **tall stacks are undercounted** (a stack of 5 read as 1 or 2) and the **half-board boxes do not line up with the points** on a board that looks unlike his (green felt, black frame, side trays), which shifts checkers one point over. Tuning thresholds and placement does not fix it; the model needs fine-tuning on boards like these. Five photos is a very small benchmark, so treat the numbers as a direction, not a score.

**Comparison with Claude Haiku 5.5 (medium effort), same 5 photos.** One subagent per photo was shown the image and asked for the two rows, colours and bar as JSON. Result: **5 of 5 boards exactly right, 120 of 120 points** (including a light and a dark checker on the bar, stacks of 5, and the photo with the halves stacked top and bottom, which the YOLO model could not find a board in). On that rotated photo Haiku read the position cell by cell as photographed; the benchmark's truth is in the board's own frame, and the two are the same position once rotated, so the app still needs the player to say which way the board faces (the corner chips). One run per photo, five photos, one board family per photo: a strong signal, not a guarantee. Latency and cost per scan through a real API call were not measured.

| reader | boards exactly right | points right |
|---|---|---|
| YOLO (Nitzan Koll), as shipped | 0 of 5 | about 50 to 60% |
| Claude Haiku 5.5, medium | 5 of 5 | 100% |

To measure your own photos: put photos and true positions in a folder and run `scripts/scan/eval.py` (see its header).

## Fine-tune it

Roboflow Universe needs a (free) login to download, so the exports are fetched by hand:

1. On each dataset page choose **Download Dataset**, format **YOLOv5 PyTorch**, and unzip it. Worth trying: [BgScan](https://universe.roboflow.com/bgscan/backgammon-board-scan) (classes leftbox, rightbox, player, opponent: the halves and the two colours), [ml-datasets](https://universe.roboflow.com/ml-datasets/backgammon-i5zzw) (bar, board, dark_p, light_p, dice), [boardgamedetection](https://universe.roboflow.com/boardgamedetection/backgammon-eofws). All list CC BY 4.0; check each page.
2. Write one small JSON per dataset saying what its classes become (0 dark checker, 1 light checker, 2 half board, 3 bar; `"split"` cuts a whole-board box at the bar), then merge:
   `python scripts/scan/prepare_dataset.py data/merged setA=mapA.json setB=mapB.json`.
   Check the printed box counts: colours must not be swapped between datasets.
3. In a YOLOv5 checkout, from the shipped weights: `python train.py --weights model.pt --data data/merged/data.yaml --imgsz 640 --epochs 100 --batch 8` (on an Apple-silicon Mac add `--device mps`).
4. `python scripts/scan/export_onnx.py runs/train/exp/weights/best.pt`, replace `public/models/board.onnx`, and score it with `scripts/scan/eval.py` against photos that were **not** in the training data (the 5 benchmark photos above are a fair hold-out).
5. To shrink the download, try an int8 quantised model or a smaller backbone and compare accuracy.
