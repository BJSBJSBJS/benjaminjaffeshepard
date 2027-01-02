#!/usr/bin/env python3
"""Add a dated ZIP or directory of JPEGs to the BJS archive.
Requires Python 3, Pillow, ImageMagick 7 and Helvetica (or Arial).
Originals stay outside dist; only signed editions are public.
"""
import argparse, hashlib, io, json, os, re, tempfile, zipfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from pathlib import Path
from PIL import Image
from signed_edition import signed_edition, title_for

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
CATALOGUE = DIST / "paintings.json"

def load_catalogue():
    rows = json.loads(CATALOGUE.read_text())
    used = defaultdict(int)
    for row in rows:
        day = row['date']
        used[day] += 1
        row.setdefault('archive_id', f"BJS-{day.replace('-', '')}-{used[day]:03d}")
        row.setdefault('selected', True)
    return rows

def write_catalogue(rows):
    serialized = json.dumps(rows, ensure_ascii=False, indent=2) + '\n'
    CATALOGUE.write_text(serialized)
    (DIST / 'drawings-data.js').write_text('window.DRAWINGS_CATALOGUE = ' + serialized.rstrip() + ';\n')


# Match display order: a–z, aa–zz, aaa–zzz and numbered rounds (a4, b4).
DATE_SUFFIX = re.compile(
    r'(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?'
    r'|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
    r'[ ._-]*[0-9]{1,2}[ ._-]*([a-z]+)([0-9]*)$'
)

def natural_parts(name):
    return tuple((0, int(part)) if part.isdigit() else (1, part)
                 for part in re.split(r'([0-9]+)', name.lower()))

def filename_order(name):
    match = DATE_SUFFIX.search(Path(name).stem.lower())
    if match:
        letters, number = match.groups()
        return (0, int(number) if number else len(letters), letters, natural_parts(name), name)
    return (1, 0, '', natural_parts(name), name)

def files(source):
    if source.is_dir():
        for p in source.iterdir():
            if p.is_file() and p.suffix.lower() in ('.jpg', '.jpeg') and not p.name.startswith('.'):
                yield p.name, datetime.fromtimestamp(p.stat().st_mtime).isoformat(timespec='seconds'), p.read_bytes()
    else:
        with zipfile.ZipFile(source) as z:
            for info in z.infolist():
                p = Path(info.filename)
                if info.is_dir() or '__MACOSX' in p.parts or p.name.startswith('.') or p.suffix.lower() not in ('.jpg', '.jpeg'):
                    continue
                yield p.name, datetime(*info.date_time).isoformat(timespec='seconds'), z.read(info)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', nargs='?', type=Path)
    parser.add_argument('--date', help='Exhibition / drawing batch date, YYYY-MM-DD')
    parser.add_argument('--selected', action='store_true', help='Also add the batch to the curated past selection')
    parser.add_argument('--refresh', action='store_true', help='Regenerate website data after manually editing titles or selection flags')
    parser.add_argument('--font', default='Helvetica', help='ImageMagick font name; default Helvetica, Arial may be used.')
    parser.add_argument('--originals-dir', type=Path, default=ROOT/'private_originals', help='Private, non-published source repository (outside dist)')
    args = parser.parse_args()
    rows = load_catalogue()
    originals_dir = args.originals_dir.resolve()
    if originals_dir == DIST.resolve() or DIST.resolve() in originals_dir.parents:
        parser.error('Originals directory must be outside dist')
    if args.refresh:
        if args.source or args.date: parser.error('--refresh is used on its own')
        for r in rows:
            if r.get('edition') and r.get('edition_title') != title_for(r):
                raise ValueError(f"{r['archive_id']} title differs from its printed edition. Restamp from the original before updating the catalogue.")
        write_catalogue(rows)
        print(f'Refreshed {len(rows)} catalogue records')
        return
    if not args.source or not args.date: parser.error('source and --date are required unless --refresh is used')
    day = date.fromisoformat(args.date).isoformat()
    dest = DIST / 'paintings'
    dest.mkdir(exist_ok=True)
    originals_dir.mkdir(parents=True,exist_ok=True)
    byname = {r['file']: r for r in rows}
    byhash = {r['sha256'] for r in rows if r.get('sha256')}
    day_ids = [int(r['archive_id'].rsplit('-', 1)[1]) for r in rows if r['date'] == day]
    n = max(day_ids, default=0)
    added = []
    skipped = 0
    data = sorted(files(args.source), key=lambda x: filename_order(x[0]))
    for original, modified, raw in data:
        sha = hashlib.sha256(raw).hexdigest()
        if sha in byhash:
            skipped += 1
            continue
        slug = re.sub(r'[^a-z0-9._-]+', '-', Path(original.lower()).stem).strip('-')
        filename = f'{day}-{slug}-signed.jpg'
        source_name = f'{day}-{slug}.jpg'
        private_collision = (originals_dir / source_name).exists() and (originals_dir / source_name).read_bytes() != raw
        if filename in byname or (dest / filename).exists() or private_collision:
            filename = f'{day}-{slug}-{sha[:8]}-signed.jpg'
            source_name = f'{day}-{slug}-{sha[:8]}.jpg'
        if filename in byname or (dest / filename).exists():
            raise ValueError(f'Filename collision: {filename}')
        with Image.open(io.BytesIO(raw)) as im:
            if im.format != 'JPEG': raise ValueError(f'Not a JPEG: {original}')
            if im.getexif().get(274,1) != 1: raise ValueError(f'Normalize EXIF orientation before importing: {original}')
            im.verify()
        with Image.open(io.BytesIO(raw)) as im:
            width, height = im.size
        n += 1
        record = dict(file=filename, original_filename=original, date=day, modified=modified,
                      date_basis='explicit drawing batch date; source modification time retained',
                      width=width, height=height, archive_id=f"BJS-{day.replace('-', '')}-{n:03d}",
                      selected=args.selected, sha256=sha, source_file=source_name)
        added.append((record, raw))
        byname[filename] = record
        byhash.add(sha)
    # Prepare the entire batch before making any catalogue or public-directory changes.
    with tempfile.TemporaryDirectory(dir=ROOT) as td:
        tmp = Path(td)
        def prepare(item):
            record, raw = item
            source = tmp / record['source_file']
            source.write_bytes(raw)
            record.update(signed_edition(source,tmp/record['file'],record,args.font))
            prior = originals_dir / record['source_file']
            if prior.exists() and prior.read_bytes() != raw:
                raise ValueError(f'Private source filename collision: {prior.name}')
        with ThreadPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as workers:
            list(workers.map(prepare, added))
        for record, raw in added:
            source = originals_dir / record['source_file']
            if not source.exists(): source.write_bytes(raw)
            os.replace(tmp/record['file'],dest/record['file'])
    rows.extend(r for r, raw in added)
    rows.sort(key=lambda r:r['date'], reverse=True)
    write_catalogue(rows)
    print(f'Added {len(added)} signed drawings; skipped {skipped} duplicates; {len(rows)} catalogue records.')

if __name__ == '__main__':
    main()
