"""Tile pictures side by side at one height, with captions (for the comparison sheets of the sculpt trial).

  python -I scripts/sculpt/hstack.py out.png --height=900 "label=path[@x0,y0,x1,y1]" ...

A crop is in pixels of that picture. Pictures are only resized and pasted; nothing is measured from them.
"""
import sys
from PIL import Image, ImageDraw

def main():
    out = sys.argv[1]
    opts = dict(a[2:].split('=', 1) for a in sys.argv[2:] if a.startswith('--'))
    h = int(opts.get('height', 900))
    cols = int(opts.get('cols', 0))
    tiles = []
    for a in sys.argv[2:]:
        if a.startswith('--'):
            continue
        label, _, rest = a.partition('=')
        path, _, crop = rest.partition('@')
        im = Image.open(path).convert('RGB')
        if crop:
            im = im.crop(tuple(int(float(v)) for v in crop.split(',')))
        im = im.resize((max(1, int(im.width * h / im.height)), h), Image.LANCZOS)
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, 8 + 7 * len(label), 18], fill=(0, 0, 0))
        d.text((4, 3), label, fill=(255, 255, 255))
        tiles.append(im)
    cols = cols or len(tiles)
    rows = [tiles[i:i + cols] for i in range(0, len(tiles), cols)]
    w = max(sum(t.width for t in r) + 6 * (len(r) - 1) for r in rows)
    sheet = Image.new('RGB', (w, len(rows) * h + 6 * (len(rows) - 1)), (20, 20, 20))
    y = 0
    for r in rows:
        x = 0
        for t in r:
            sheet.paste(t, (x, y))
            x += t.width + 6
        y += h + 6
    sheet.save(out)
    print('wrote', out, sheet.size)

main()
