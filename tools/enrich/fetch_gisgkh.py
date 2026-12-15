"""Download the GIS ZhKH apartment-building table (tochno.st, CC BY 4.0) once and keep the rows of this city.

    .venv/bin/python -I tools/enrich/fetch_gisgkh.py cities/spb

Output: .cache/enrich/<city>/gisgkh.json -- a list of records with the columns the join needs.
The national CSV (about 580 MB) is kept in .cache/enrich/tochno_gisgkh/ so a second city costs no download.
"""
import csv
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vwe_common import CACHE, City, Http, Refused, log, save_json  # noqa: E402

KEEP = ('full_address', 'postal_code', 'latitude', 'longitude', 'qc_geo', 'flats', 'fias_id', 'gisgkh_guid',
        'house_type', 'life_cycle_stage', 'comissioning_year', 'building_year', 'plan_series', 'total_area',
        'internal_walls_type', 'reconstruction_year', 'condition')


def main(city_dir: str):
    city = City(city_dir)
    cfg = city.local.get('gisgkh')
    if not cfg:
        log('no gisgkh section in', city.local_cfg_path)
        return 0
    dest = os.path.join(CACHE, 'tochno_gisgkh', os.path.basename(cfg['url']))
    http = Http()
    try:
        http.download(cfg['url'], dest)
    except Refused as e:
        log('gisgkh: refused:', e)
        return 2
    csv.field_size_limit(1 << 24)
    out = []
    n = 0
    margin = cfg.get('marginDeg', 0.01)
    with open(dest, encoding='utf-8', newline='') as f:
        rd = csv.DictReader(f, delimiter=';')
        for row in rd:
            n += 1
            if row['region_name'] != cfg['regionName']:
                continue
            rec = {k: row.get(k, '') for k in KEEP}
            try:
                lat = float(rec['latitude'])
                lon = float(rec['longitude'])
            except ValueError:
                lat = lon = None
            rec['latitude'] = lat
            rec['longitude'] = lon
            # Keep rows without usable coordinates too: the address join does not need them.
            if lat is not None and not city.in_bbox(lat, lon, margin):
                continue
            out.append(rec)
    save_json(city.path('gisgkh.json'), out)
    log(f'gisgkh: {n} rows read, {len(out)} kept for {city.id} -> {city.path("gisgkh.json")}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'cities/spb'))
