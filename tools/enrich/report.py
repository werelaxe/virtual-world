"""Stage 5: pictures and tables for docs/style/sources.md.

    .venv/bin/python -I tools/enrich/report.py cities/spb

Reads   .cache/enrich/<city>/{osm_buildings,osm_streets,decisions,build_stats,join_stats}.json
Writes  docs/style/enrich-<city>-provenance.png   where the style is sourced, estimated, or set by building type
        docs/style/enrich-<city>-styles.png       one small map per style class
        .cache/enrich/<city>/report_tables.md     the coverage tables in Markdown (paste into the report)

Colours: the first three slots of the default categorical palette (blue, orange, aqua), the only set that is
checked for every pair on maps, plus a neutral grey for "all other buildings". One meaning per colour in both
pictures. Text is always ink, never a series colour.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

from vwe_common import ROOT, STYLES, City, load_json, log  # noqa: E402

SURFACE = '#ffffff'
INK = '#191919'
INK_2 = '#666666'
STREET = '#ececec'
OTHER = '#d9d9d9'
FRAME = '#cfcfcf'
SOURCED = '#257de0'       # style from an OSM tag, a register, or a sourced year
NEIGHBOURS = '#f47230'    # estimated from dated neighbours
BY_TYPE = '#00b894'       # set by a rule on the building type (garage, shed, works building ...)
SS = 2                    # supersampling factor

CLASSES = (('sourced', SOURCED, 'Sourced: OSM tag, register style, or sourced year'),
           ('neighbours', NEIGHBOURS, 'Estimated from dated neighbours, storeys and type'),
           ('type', BY_TYPE, 'Set by a rule on the building type or land use'))

FONT_DIRS = ('/usr/share/fonts/truetype/dejavu', '/usr/share/fonts/dejavu', '/usr/share/fonts/TTF',
             '/Library/Fonts', 'C:/Windows/Fonts')


def font(size: int, bold: bool = False):
    for d in FONT_DIRS:
        for name in (('DejaVuSans-Bold.ttf', 'Arial Bold.ttf', 'arialbd.ttf') if bold
                     else ('DejaVuSans.ttf', 'Arial.ttf', 'arial.ttf')):
            p = os.path.join(d, name)
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def city_name(city) -> str:
    name = city.cfg.get('name', city.id)
    return name.get('en') or next(iter(name.values())) if isinstance(name, dict) else str(name)


def klass(dec) -> str:
    """Which of the three provenance classes a decision belongs to."""
    if dec['src'] != 'estimate':
        return 'sourced'
    how = dec['how']
    if 'neighbour' in how and 'no dated neighbour' not in how:
        return 'neighbours'
    if how.startswith('a register says'):
        return 'neighbours'
    return 'type'


class Frame:
    """Maps planar metres to pixels of one map rectangle."""

    def __init__(self, city, x0, y0, width):
        (e0, n0), (e1, n1) = city.to_en(city.bbox[0], city.bbox[1]), city.to_en(city.bbox[2], city.bbox[3])
        self.e0, self.n1 = e0, n1
        self.k = width / (e1 - e0)
        self.x0, self.y0 = x0, y0
        self.w, self.h = width, int(round((n1 - n0) * self.k))

    def pts(self, flat):
        k, x0, y0, e0, n1 = self.k, self.x0, self.y0, self.e0, self.n1
        return [(x0 + (flat[i] - e0) * k, y0 + (n1 - flat[i + 1]) * k) for i in range(0, len(flat) - 1, 2)]


def draw_map(img, frame, streets, buildings, colour_of, street_width=1):
    """Paints one map into `img` and clips it to the frame. colour_of(building) -> fill."""
    layer = Image.new('RGB', (frame.w, frame.h), SURFACE)
    d = ImageDraw.Draw(layer)
    local = Frame.__new__(Frame)
    local.__dict__.update(frame.__dict__)
    local.x0 = local.y0 = 0
    for s in streets:
        if len(s) >= 4:
            d.line(local.pts(s), fill=STREET, width=street_width)
    for b in buildings:                                   # big first, so courtyard buildings stay visible
        fill = colour_of(b)
        for r, ring in enumerate(b['rings']):
            if len(ring) >= 6:
                d.polygon(local.pts(ring), fill=fill if r < b['outers'] else SURFACE)
    img.paste(layer, (frame.x0, frame.y0))


def _rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def save_png(img, path):
    """Downsample the supersampled canvas and store it with a fixed palette.

    The picture has nine flat colours; the palette holds them and four blends of every pair (for the smoothed
    edges), so no colour drifts the way it does with an adaptive palette.
    """
    img = img.resize((img.width // SS, img.height // SS), Image.Resampling.LANCZOS)
    base = [_rgb(c) for c in (SURFACE, INK, INK_2, STREET, OTHER, FRAME, SOURCED, NEIGHBOURS, BY_TYPE)]
    cols = list(base)
    for a in range(len(base)):
        for b in range(a + 1, len(base)):
            for t in (0.2, 0.4, 0.6, 0.8):
                c = tuple(round(base[a][k] * (1 - t) + base[b][k] * t) for k in range(3))
                if c not in cols:
                    cols.append(c)
    pal = np.array(cols[:256], dtype=np.int32)
    px = np.asarray(img.convert('RGB'), dtype=np.int32)
    packed = (px[..., 0] << 16) | (px[..., 1] << 8) | px[..., 2]
    uniq, inverse = np.unique(packed, return_inverse=True)       # exact nearest colour, once per distinct colour
    u = np.stack([(uniq >> 16) & 255, (uniq >> 8) & 255, uniq & 255], axis=1)
    nearest = np.empty(len(u), dtype=np.uint8)
    for a in range(0, len(u), 4096):
        d = ((u[a:a + 4096, None, :] - pal[None, :, :]) ** 2).sum(axis=2)
        nearest[a:a + 4096] = d.argmin(axis=1)
    out = Image.fromarray(nearest[inverse].reshape(packed.shape), mode='P')
    out.putpalette([int(v) for c in pal for v in c])
    out.save(path, optimize=True)


def legend(d, x, y, items, size):
    """One row of swatch + label pairs. Returns the y below it."""
    f = font(size)
    sw = int(size * 0.95)
    for colour, text in items:
        d.rounded_rectangle([x, y + int(size * 0.18), x + sw, y + int(size * 0.18) + sw], radius=sw // 5, fill=colour)
        d.text((x + sw + size // 2, y), text, font=f, fill=INK)
        x += sw + size // 2 + int(d.textlength(text, font=f)) + int(size * 1.8)
    return y + int(size * 1.8)


def render_provenance(city, B, streets, dec, path, width=2200):
    m = 48 * SS
    title_f, sub_f = font(30 * SS, True), font(19 * SS)
    frame = Frame(city, m, 190 * SS, width * SS - 2 * m)
    img = Image.new('RGB', (width * SS, frame.y0 + frame.h + 70 * SS), SURFACE)
    d = ImageDraw.Draw(img)
    counts = {k: 0 for k, _, _ in CLASSES}
    for b in B:
        counts[klass(dec[str(b['id'])])] += 1
    d.text((m, 36 * SS), f'{city_name(city)}: where the building style comes from', font=title_f, fill=INK)
    d.text((m, 82 * SS), f'{len(B):,} building footprints inside the city rectangle. Streets, railways and waterways '
                         f'are drawn as thin grey lines.', font=sub_f, fill=INK_2)
    legend(d, m, 126 * SS, [(c, f'{text}  ({counts[k]:,})') for k, c, text in CLASSES], 19 * SS)
    colour = {k: c for k, c, _ in CLASSES}
    draw_map(img, frame, streets, B, lambda b: colour[klass(dec[str(b['id'])])], street_width=SS)
    d.text((m, frame.y0 + frame.h + 18 * SS),
           'Source: OpenStreetMap contributors (ODbL); heritage lists of ru.wikivoyage.org (CC BY-SA); Wikidata (CC0); '
           'GIS ZhKH via tochno.st (CC BY 4.0).', font=font(15 * SS), fill=INK_2)
    save_png(img, path)
    return counts


def render_styles(city, B, streets, dec, path, cols=5, panel=640):
    m, gap, head = 44 * SS, 26 * SS, 62 * SS
    pw = panel * SS
    probe = Frame(city, 0, 0, pw)
    rows = -(-len(STYLES) // cols)
    top = 176 * SS
    W = 2 * m + cols * pw + (cols - 1) * gap
    H = top + rows * (probe.h + head) + (rows - 1) * gap + 40 * SS
    img = Image.new('RGB', (W, H), SURFACE)
    d = ImageDraw.Draw(img)
    d.text((m, 34 * SS), f'{city_name(city)}: where each style class stands', font=font(30 * SS, True),
           fill=INK)
    d.text((m, 80 * SS), 'One map per style class. Coloured: buildings of the class, by the origin of the style. '
                         'Grey: all other buildings.', font=font(19 * SS), fill=INK_2)
    legend(d, m, 122 * SS, [(c, text) for _, c, text in CLASSES] + [(OTHER, 'Other buildings')], 19 * SS)
    colour = {k: c for k, c, _ in CLASSES}
    name_f, note_f = font(21 * SS, True), font(16 * SS)
    for idx, style in enumerate(STYLES):
        x = m + (idx % cols) * (pw + gap)
        y = top + (idx // cols) * (probe.h + head + gap)
        mine = [b for b in B if dec[str(b['id'])]['ar'] == style]
        n_src = sum(1 for b in mine if klass(dec[str(b['id'])]) == 'sourced')
        d.text((x, y), style, font=name_f, fill=INK)
        note = f'{len(mine):,} buildings, {n_src:,} sourced'
        d.text((x + pw - d.textlength(note, font=note_f), y + 5 * SS), note, font=note_f, fill=INK_2)
        frame = Frame(city, x, y + 34 * SS, pw)
        # other buildings first, the class on top (again big first inside each group)
        order = [b for b in B if dec[str(b['id'])]['ar'] != style] + mine
        draw_map(img, frame, [], order,
                 lambda b, s=style: colour[klass(dec[str(b['id'])])] if dec[str(b['id'])]['ar'] == s else OTHER)
        d.rectangle([frame.x0, frame.y0, frame.x0 + frame.w - 1, frame.y0 + frame.h - 1], outline=FRAME, width=SS)
    save_png(img, path)


def table(rows, header):
    out = ['| ' + ' | '.join(header) + ' |', '|' + '|'.join('---' if i == 0 else '---:' for i in range(len(header))) + '|']
    out += ['| ' + ' | '.join(str(c) for c in r) + ' |' for r in rows]
    return '\n'.join(out)


def tables(stats, join):
    n = stats['buildings']
    pct = lambda v: f'{100.0 * v / n:.1f} %'
    parts = []
    parts.append('### Origin of the style\n\n' + table(
        [(k, f'{v:,}', pct(v), f'{100 * stats["footprintShareBySrc"].get(k, 0):.1f} %')
         for k, v in sorted(stats['arSrc'].items(), key=lambda kv: -kv[1])],
        ('arSrc', 'buildings', 'share', 'share of footprint area')))
    parts.append('### Origin of the year\n\n' + table(
        [(k, f'{v:,}', pct(v)) for k, v in sorted(stats['yrSrc'].items(), key=lambda kv: -kv[1])]
        + [('**any**', f'{stats["withYear"]:,}', pct(stats['withYear']))], ('yrSrc', 'buildings', 'share')))
    order = ('tag', 'source', 'year', 'estimate')
    parts.append('### Styles\n\n' + table(
        [(s, f'{stats["styles"][s]:,}', pct(stats['styles'][s])) + tuple(f'{stats["stylesBySrc"][s].get(o, 0):,}' for o in order)
         for s in stats['styles']], ('ar', 'buildings', 'share') + order))
    parts.append('### Sourced years by decade\n\n' + table(
        [(f'{k}s', f'{v:,}') for k, v in stats['decades'].items()], ('decade', 'buildings')))
    parts.append('### How the estimates were made\n\n' + table(
        [(k or '(landmark table)', f'{v:,}') for k, v in sorted(stats['estimateHow'].items(), key=lambda kv: -kv[1])],
        ('rule', 'buildings')))
    for src in ('gisgkh', 'wikivoyage', 'wikidata'):
        if src in join:
            parts.append(f'### Join: {src}\n\n' + table([(k, f'{v:,}') for k, v in join[src].items()], ('outcome', 'count')))
    conf = stats['leaveOneOut']['confusion']
    names = [s for s in stats['styles'] if s in conf or any(s in g for g in conf.values())]
    parts.append('### Leave-one-out confusion (rows: known style, columns: estimate)\n\n' + table(
        [(t,) + tuple(conf.get(t, {}).get(g, 0) or '' for g in names) for t in names if t in conf],
        ('known \\ estimate',) + tuple(names)))
    return '\n\n'.join(parts) + '\n'


def main(city_dir: str):
    city = City(city_dir)
    osm = load_json(city.path('osm_buildings.json'))
    dec = load_json(city.path('decisions.json'))
    stats = load_json(city.path('build_stats.json'))
    if not osm or not dec or not stats:
        log('run osm_extract.py, join.py and build.py first')
        return 1
    streets = load_json(city.path('osm_streets.json'), {'streets': []})['streets']
    B = sorted(osm['buildings'], key=lambda b: -b['area'])
    out_dir = os.path.join(ROOT, 'docs', 'style')
    os.makedirs(out_dir, exist_ok=True)
    p1 = os.path.join(out_dir, f'enrich-{city.id}-provenance.png')
    counts = render_provenance(city, B, streets, dec, p1)
    log(f'report: {p1}  {counts}')
    p2 = os.path.join(out_dir, f'enrich-{city.id}-styles.png')
    render_styles(city, B, streets, dec, p2)
    log(f'report: {p2}')
    md = city.path('report_tables.md')
    with open(md, 'w', encoding='utf-8') as fh:
        fh.write(tables(stats, load_json(city.path('join_stats.json'), {})))
    log(f'report: {md}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'cities/spb'))
