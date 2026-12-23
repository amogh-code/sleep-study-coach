"""Pack a few real human doodles into the page.

Source: Google's Quick, Draw! dataset, released under CC BY 4.0. Fifty million
drawings made by people in a browser game, twenty seconds each. We take a
handful of the ones the game recognised, draw each onto a 40x40 grid, and
pack the grids one bit per cell so the whole set is a few kilobytes.

Usage: python3 build_doodles.py <folder of .ndjson> <out.json>
"""
import base64
import json
import sys

SIDE = 40
MARGIN = 3.5
THICK = 1.15

WANTED = ["fish", "star", "house", "sailboat", "key", "cup", "moon", "tree",
          "cat", "umbrella", "bird", "flower", "apple", "butterfly", "snail",
          "mushroom", "duck", "cactus", "candle", "whale"]
PER_CATEGORY = 5


def raster(strokes):
    """Draw one Quick, Draw! sketch onto the grid, centred and scaled."""
    cells = bytearray(SIDE * SIDE)
    mx = max((max(xs) for xs, _ in strokes), default=1)
    my = max((max(ys) for _, ys in strokes), default=1)
    k = (SIDE - 2 * MARGIN) / max(mx, my, 1)
    ox = (SIDE - k * mx) / 2
    oy = (SIDE - k * my) / 2
    for xs, ys in strokes:
        for i in range(len(xs) - 1):
            x0, y0 = xs[i] * k + ox, ys[i] * k + oy
            x1, y1 = xs[i + 1] * k + ox, ys[i + 1] * k + oy
            steps = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
            for s in range(steps + 1):
                px = x0 + (x1 - x0) * s / steps
                py = y0 + (y1 - y0) * s / steps
                for a in range(int(px - THICK), int(px + THICK) + 1):
                    for b in range(int(py - THICK), int(py + THICK) + 1):
                        if 0 <= a < SIDE and 0 <= b < SIDE:
                            if (a + 0.5 - px) ** 2 + (b + 0.5 - py) ** 2 <= THICK * THICK:
                                cells[b * SIDE + a] = 1
    return cells


def pack(cells):
    """One bit per cell, base64 so it travels as text."""
    out = bytearray((len(cells) + 7) // 8)
    for i, v in enumerate(cells):
        if v:
            out[i >> 3] |= 1 << (i & 7)
    return base64.b64encode(bytes(out)).decode()


def ink(cells):
    return sum(cells) / len(cells)


def main(folder, out_path):
    doodles = []
    for word in WANTED:
        taken = 0
        with open(f"{folder}/{word}.nd", encoding="utf8") as fh:
            for line in fh:
                if taken >= PER_CATEGORY:
                    break
                try:
                    row = json.loads(line)
                except json.JSONDecodeError:
                    continue  # the file is cut mid-line at the download limit
                if not row.get("recognized"):
                    continue
                cells = raster(row["drawing"])
                # Skip anything too faint or too solid to be a fair test.
                if not 0.08 < ink(cells) < 0.3:
                    continue
                doodles.append({"word": word, "bits": pack(cells)})
                taken += 1
        if taken < PER_CATEGORY:
            print(f"only {taken} usable for {word}", file=sys.stderr)
    json.dump(
        {
            "side": SIDE,
            "source": "Quick, Draw! by Google, CC BY 4.0",
            "url": "https://github.com/googlecreativelab/quickdraw-dataset",
            "doodles": doodles,
        },
        open(out_path, "w"),
        separators=(",", ":"),
    )
    print(f"{len(doodles)} doodles -> {out_path}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
