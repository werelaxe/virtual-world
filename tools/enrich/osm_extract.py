"""Stage 1: read the OSM extract and write every building of the city bbox with its tags and footprint.

    .venv/bin/python -I tools/enrich/osm_extract.py cities/spb

Output: .cache/enrich/<city>/osm_buildings.json
    { "buildings": [ { "id": 123 (way id, or -relation id), "tags": {...}, "lat":, "lon":, "e":, "n": (centroid),
                       "area": m2, "rings": [[e0, n0, e1, n1, ...] outer, ...holes] (largest outer polygon first),
                       "outers": number of outer rings }, ... ] }
        .cache/enrich/<city>/osm_streets.json
    { "streets": [[e0, n0, ...], ...] ways that bound blocks, "landuse": [{ "k": "industrial", "ring": [...] }] }
A building is kept when its bounding box touches the city bbox (a superset of whatever the bake keeps).
The extract is untrusted input: this script only reads tags and coordinates from it.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import osmium  # noqa: E402

from vwe_common import City, log, ring_area_centroid, save_json  # noqa: E402


# Ways that bound a city block. Service roads and footpaths run inside blocks (courtyards) and are left out;
# railways, rivers and canals divide blocks as streets do.
BLOCK_HIGHWAYS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
                  'living_street', 'pedestrian', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link',
                  'tertiary_link'}


# Land use that tells an undated, untyped building apart: works and depots versus housing.
LANDUSE_KEPT = {'industrial', 'railway', 'garages', 'port', 'depot', 'military', 'construction', 'brownfield'}


def extract_streets(city: City):
    """Polylines [[e0, n0, e1, n1, ...], ...] of the ways that separate blocks, within the bbox plus 300 m."""
    min_lat, min_lon, max_lat, max_lon = city.bbox
    m = 0.004
    lines = []
    fp = (osmium.FileProcessor(city.pbf).with_locations()
          .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
          .with_filter(osmium.filter.KeyFilter('highway', 'railway', 'waterway')))
    for w in fp:
        t = w.tags
        hw = t.get('highway')
        ok = hw in BLOCK_HIGHWAYS or t.get('railway') == 'rail' or t.get('waterway') in ('river', 'canal')
        if not ok or t.get('area') == 'yes' or t.get('tunnel') in ('yes', 'building_passage'):
            continue
        pts = []
        inside = False
        try:
            for nd in w.nodes:
                lat, lon = nd.lat, nd.lon
                if min_lat - m <= lat <= max_lat + m and min_lon - 2 * m <= lon <= max_lon + 2 * m:
                    inside = True
                e, n = city.to_en(lat, lon)
                pts += [round(e, 1), round(n, 1)]
        except osmium.InvalidLocationError:
            continue
        if inside and len(pts) >= 4:
            lines.append(pts)
    return lines


def main(city_dir: str):
    city = City(city_dir)
    min_lat, min_lon, max_lat, max_lon = city.bbox
    out = []
    n_seen = 0
    fp = (osmium.FileProcessor(city.pbf)
          .with_locations()
          .with_areas()
          .with_filter(osmium.filter.KeyFilter('building', 'landuse')))
    landuse = []
    for o in fp:
        if not o.is_area():
            continue
        b = o.tags.get('building')
        if not b or b == 'no':
            lu = o.tags.get('landuse')
            if lu in LANDUSE_KEPT:
                try:
                    for outer in o.outer_rings():
                        lats = [nd.lat for nd in outer]
                        lons = [nd.lon for nd in outer]
                        if max(lats) < min_lat or min(lats) > max_lat or max(lons) < min_lon or min(lons) > max_lon:
                            continue
                        ring = [v for nd in outer for v in city.to_en(nd.lat, nd.lon)]
                        if len(ring) >= 8:
                            landuse.append({'k': lu, 'ring': [round(v, 1) for v in ring[:-2]]})
                except osmium.InvalidLocationError:
                    pass
            continue
        n_seen += 1
        polys = []   # [(area, outer, [holes])]
        lo_lat = lo_lon = 1e9
        hi_lat = hi_lon = -1e9
        try:
            for outer in o.outer_rings():
                ring = []
                for nd in outer:
                    lat, lon = nd.lat, nd.lon
                    lo_lat = min(lo_lat, lat)
                    hi_lat = max(hi_lat, lat)
                    lo_lon = min(lo_lon, lon)
                    hi_lon = max(hi_lon, lon)
                    ring.append(city.to_en(lat, lon))
                if len(ring) > 1 and ring[0] == ring[-1]:
                    ring.pop()
                if len(ring) < 3:
                    continue
                holes = []
                for inner in o.inner_rings(outer):
                    h = [city.to_en(nd.lat, nd.lon) for nd in inner]
                    if len(h) > 1 and h[0] == h[-1]:
                        h.pop()
                    if len(h) >= 3:
                        holes.append(h)
                a, _ = ring_area_centroid(ring)
                polys.append((abs(a), ring, holes))
        except osmium.InvalidLocationError:
            continue
        if not polys:
            continue
        if hi_lat < min_lat or lo_lat > max_lat or hi_lon < min_lon or lo_lon > max_lon:
            continue
        polys.sort(key=lambda p: -p[0])
        area = 0.0
        cx = cy = 0.0
        rings = []
        for a, ring, holes in polys:
            _, c = ring_area_centroid(ring)
            ha = sum(abs(ring_area_centroid(h)[0]) for h in holes)
            net = max(a - ha, 0.0)
            area += net
            cx += c[0] * a
            cy += c[1] * a
        tot = sum(p[0] for p in polys) or 1.0
        cx /= tot
        cy /= tot
        a0, ring0, holes0 = polys[0]
        rings.append([round(v, 2) for p in ring0 for v in p])
        for h in holes0:
            rings.append([round(v, 2) for p in h for v in p])
        extra = [[round(v, 2) for p in ring for v in p] for _, ring, _ in polys[1:]]
        lat, lon = city.to_ll(cx, cy)
        bid = o.orig_id() if o.from_way() else -o.orig_id()
        rec = {
            'id': bid,
            'tags': {t.k: t.v for t in o.tags},
            'lat': round(lat, 7), 'lon': round(lon, 7),
            'e': round(cx, 2), 'n': round(cy, 2),
            'area': round(area, 1),
            'rings': rings,
            'outers': len(polys),
        }
        if extra:
            rec['extra'] = extra
        out.append(rec)
    out.sort(key=lambda r: r['id'])
    save_json(city.path('osm_buildings.json'), {'bbox': city.bbox, 'buildings': out})
    save_json(city.path('osm_streets.json'), {'streets': extract_streets(city), 'landuse': landuse})
    n_rel = sum(1 for r in out if r['id'] < 0)
    log(f'osm: {n_seen} building areas in the extract, {len(out)} touch the bbox ({n_rel} multipolygons)'
        f' -> {city.path("osm_buildings.json")}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'cities/spb'))
