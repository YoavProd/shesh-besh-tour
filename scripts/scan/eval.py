"""
How well does the board reader do on real photos? Put photos in a folder with a truth file beside each:

  photos/game1.jpg
  photos/game1.json   {"top": [12 ints], "bottom": [12 ints], "bar": {"light": 0, "dark": 0}}

(top and bottom are the two rows left to right as photographed, light positive, dark negative, like BoardRead in src/scan/read.ts.)

  pip install onnxruntime opencv-python-headless numpy
  python scripts/scan/eval.py photos/ [conf]

Prints, per photo, which points differ, and overall: points right, boards exactly right, boards within one checker.
The placement here mirrors src/scan/layout.ts; if you change one, change the other.
"""
import json, pathlib, sys
import cv2, numpy as np, onnxruntime as ort

ROOT = pathlib.Path(__file__).resolve().parents[2]
sess = ort.InferenceSession(str(ROOT / 'public/models/board.onnx'), providers=['CPUExecutionProvider'])
DARK, LIGHT, HALF, BAR = 0, 1, 2, 3


def iou(a, b):
    w = min(a['x'] + a['w'] / 2, b['x'] + b['w'] / 2) - max(a['x'] - a['w'] / 2, b['x'] - b['w'] / 2)
    h = min(a['y'] + a['h'] / 2, b['y'] + b['h'] / 2) - max(a['y'] - a['h'] / 2, b['y'] - b['h'] / 2)
    return 0 if w <= 0 or h <= 0 else w * h / (a['w'] * a['h'] + b['w'] * b['h'] - w * h)


def detect(path, conf):
    im = cv2.imread(str(path))
    h, w = im.shape[:2]
    s = min(640 / h, 640 / w)
    nh, nw = round(h * s), round(w * s)
    lb = np.full((640, 640, 3), 114, np.uint8)
    top, left = (640 - nh) // 2, (640 - nw) // 2
    lb[top:top + nh, left:left + nw] = cv2.resize(im, (nw, nh))
    x = lb[:, :, ::-1].transpose(2, 0, 1)[None].astype(np.float32) / 255
    out = sess.run(None, {sess.get_inputs()[0].name: x})[0][0]
    dets = []
    for r in out:
        c = int(r[5:].argmax())
        sc = r[4] * r[5 + c]
        if r[4] >= conf and sc >= conf:
            dets.append(dict(cls=c, conf=sc, x=(r[0] - left) / s, y=(r[1] - top) / s, w=r[2] / s, h=r[3] / s))
    keep = []
    for d in sorted(dets, key=lambda d: -d['conf']):
        if not any(k['cls'] == d['cls'] and iou(k, d) > 0.45 for k in keep):
            keep.append(d)
    return keep


def place(dets):
    halves = sorted(sorted([d for d in dets if d['cls'] == HALF], key=lambda d: -d['conf'])[:2], key=lambda d: d['x'])
    if len(halves) < 2:
        return None
    L, R = halves
    bars = sorted([d for d in dets if d['cls'] == BAR], key=lambda d: -d['conf'])
    bar = bars[0] if bars else None
    lo, hi = sorted([L['x'] + L['w'] / 2, R['x'] - R['w'] / 2])
    mid = (L['x'] + R['x']) / 2
    top, bottom, onbar = [0] * 12, [0] * 12, {'light': 0, 'dark': 0}
    for d in dets:
        if d['cls'] not in (DARK, LIGHT):
            continue
        name = 'light' if d['cls'] == LIGHT else 'dark'
        in_box = bar and abs(d['x'] - bar['x']) <= bar['w'] / 2 and bar['y'] - bar['h'] / 2 <= d['y'] <= bar['y'] + bar['h'] / 2
        if lo < d['x'] < hi or in_box:
            onbar[name] += 1
            continue
        half = L if d['x'] < mid else R
        col = max(0, min(5, int(6 * (d['x'] - (half['x'] - half['w'] / 2)) / half['w']))) + (6 if half is R else 0)
        (top if d['y'] < half['y'] else bottom)[col] += 1 if d['cls'] == LIGHT else -1
    return dict(top=top, bottom=bottom, bar=onbar)


def main():
    folder = pathlib.Path(sys.argv[1])
    conf = float(sys.argv[2]) if len(sys.argv) > 2 else 0.6
    pts = ok_pts = boards = exact = near = 0
    for img in sorted(p for p in folder.iterdir() if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp', '.heic')):
        truth_file = img.with_suffix('.json')
        if not truth_file.exists():
            continue
        truth = json.loads(truth_file.read_text())
        got = place(detect(img, conf))
        boards += 1
        if got is None:
            print(f'{img.name}: no board found')
            continue
        diffs = [(row, i, truth[row][i], got[row][i]) for row in ('top', 'bottom') for i in range(12) if truth[row][i] != got[row][i]]
        bar_diff = {k: (truth['bar'][k], got['bar'][k]) for k in ('light', 'dark') if truth['bar'][k] != got['bar'][k]}
        pts += 24
        ok_pts += 24 - len(diffs)
        exact += not diffs and not bar_diff
        near += sum(abs(t - g) for _, _, t, g in diffs) + sum(abs(a - b) for a, b in bar_diff.values()) <= 1
        print(f'{img.name}: {len(diffs)} points wrong' + ''.join(f' [{r} {i}: truth {t}, read {g}]' for r, i, t, g in diffs) + (f' bar {bar_diff}' if bar_diff else ''))
    if boards:
        print(f'\n{boards} boards: {exact} exactly right, {near} within one checker; {ok_pts}/{pts} points right')


main()
