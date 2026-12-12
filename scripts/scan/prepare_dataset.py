"""
Merge Roboflow exports (YOLOv5 PyTorch format) into one dataset with the reader's four classes:
0 checker (dark), 1 white_checker (light), 2 half_board, 3 bar.

  python scripts/scan/prepare_dataset.py out_dir  dsA=mapA.json  dsB=mapB.json ...

Each `dsX` is an unzipped export (it has data.yaml and train/ valid/ test/ folders) and each map says what its classes become,
by class name, e.g. for the BgScan set:   {"leftbox": 2, "rightbox": 2, "player": 1, "opponent": 0}
A class missing from the map is dropped (dice, hands). A class mapped to "split" is a whole-board box that is cut at the bar
into two half_board boxes: {"board": "split"} (needs a bar box in the same image; images without one are skipped).

Prints how many boxes of each class went in, so a wrong colour mapping is easy to spot. Hold-out: every 5th image goes to valid.
"""
import json, pathlib, shutil, sys
import yaml

NAMES = ['checker', 'white_checker', 'half_board', 'bar']


def read_boxes(label_file):
    boxes = []
    for line in label_file.read_text().splitlines():
        p = line.split()
        if len(p) >= 5:
            boxes.append((int(p[0]), *map(float, p[1:5])))
    return boxes


def convert(boxes, names, mapping):
    out, board, bar = [], None, None
    for cls, x, y, w, h in boxes:
        to = mapping.get(names[cls])
        if to == 'split':
            board = (x, y, w, h)
        elif to is not None:
            out.append((to, x, y, w, h))
            if to == 3:
                bar = (x, y, w, h)
    if board is not None:
        if bar is None:
            return None  # can't cut a board in two without a bar
        bx, by, bw, bh = board
        left_edge, right_edge = bx - bw / 2, bx + bw / 2
        bar_l, bar_r = bar[0] - bar[2] / 2, bar[0] + bar[2] / 2
        for a, b in ((left_edge, bar_l), (bar_r, right_edge)):
            if b > a:
                out.append((2, (a + b) / 2, by, b - a, bh))
    return out


def main():
    out = pathlib.Path(sys.argv[1])
    counts = [0] * 4
    n = 0
    for spec in sys.argv[2:]:
        folder, mapfile = spec.split('=')
        folder = pathlib.Path(folder)
        names = yaml.safe_load((folder / 'data.yaml').read_text())['names']
        names = list(names.values()) if isinstance(names, dict) else names
        mapping = json.loads(pathlib.Path(mapfile).read_text())
        for img in sorted(p for split in ('train', 'valid', 'test') for p in (folder / split / 'images').glob('*') if p.suffix.lower() in ('.jpg', '.jpeg', '.png')):
            lab = img.parent.parent / 'labels' / (img.stem + '.txt')
            if not lab.exists():
                continue
            boxes = convert(read_boxes(lab), names, mapping)
            if not boxes:
                continue
            split = 'valid' if n % 5 == 0 else 'train'
            n += 1
            (out / split / 'images').mkdir(parents=True, exist_ok=True)
            (out / split / 'labels').mkdir(parents=True, exist_ok=True)
            stem = f'{folder.name}_{img.stem}'
            shutil.copy(img, out / split / 'images' / (stem + img.suffix))
            (out / split / 'labels' / (stem + '.txt')).write_text(''.join(f'{c} {x:.6f} {y:.6f} {w:.6f} {h:.6f}\n' for c, x, y, w, h in boxes))
            for c, *_ in boxes:
                counts[c] += 1
    (out / 'data.yaml').write_text(yaml.safe_dump({'path': str(out.resolve()), 'train': 'train/images', 'val': 'valid/images', 'names': NAMES}))
    print(f'{n} images -> {out}')
    for name, c in zip(NAMES, counts):
        print(f'  {name}: {c} boxes')


if __name__ == '__main__':
    main()
