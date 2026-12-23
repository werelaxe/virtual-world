"""Side by side sheets for the sculpt trial: photograph | render (and an optional half-and-half overlay).

  python -I scripts/sculpt/compare.py museum render.png out.png [--overlay] [--crop=x0,y0,x1,y1 in photo pixels]

The render must be the `museum` view of flora.mjs (same framing as the photograph, any size with the same aspect).
Reference photographs are only looked at; nothing is measured from them by program.
"""
import sys
from PIL import Image

REFS = {
    'museum': '/home/user/virtual-world/.shots/w3h-refs/summer-garden/ls57-flora/mainfoto_04.jpg',
}

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    opts = dict(a[2:].split('=') if '=' in a else (a[2:], True) for a in sys.argv[1:] if a.startswith('--'))
    ref, render, out = args
    photo = Image.open(REFS.get(ref, ref)).convert('RGB')
    img = Image.open(render).convert('RGB')
    if 'crop' in opts:
        x0, y0, x1, y1 = [float(v) for v in opts['crop'].split(',')]
        s = img.width / photo.width
        photo = photo.crop((int(x0), int(y0), int(x1), int(y1)))
        img = img.crop((int(x0 * s), int(y0 * s), int(x1 * s), int(y1 * s)))
    h = int(opts.get('height', img.height))
    photo = photo.resize((int(photo.width * h / photo.height), h), Image.LANCZOS)
    img = img.resize((int(img.width * h / img.height), h), Image.LANCZOS)
    tiles = [photo, img]
    if 'overlay' in opts:
        tiles.append(Image.blend(photo, img.resize(photo.size), 0.5))
    sheet = Image.new('RGB', (sum(t.width for t in tiles) + 6 * (len(tiles) - 1), h), (20, 20, 20))
    x = 0
    for t in tiles:
        sheet.paste(t, (x, 0))
        x += t.width + 6
    sheet.save(out)

main()
