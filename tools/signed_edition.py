"""Approved BJS publication edition: original filename + year and BJS.
Requires ImageMagick 7 with Helvetica or Arial (Helvetica default).
The white footer is appended outside the artwork, and sources are never overwritten.
"""
import hashlib
import subprocess
from pathlib import Path

EDITION = 'BJS-Helvetica-v2'

def title_for(record):
    return record.get('title') or f"{Path(record['original_filename']).stem} {record['date'][:4]}"

def signed_edition(source: Path, destination: Path, record: dict, font='Helvetica'):
    w, h = record.get('original_width', record['width']), record.get('original_height', record['height'])
    margin = max(28, round(w * .040))
    inset = max(8, round(w * .012))
    baseline = max(7, round(w * .0105))
    point = max(10, round(w * .014))
    cmd = [
        'magick', str(source), '-background', 'white', '-gravity', 'north',
        '-extent', f'{w}x{h+margin}', '-font', font, '-pointsize', str(point),
        '-fill', '#454545','-gravity','southwest','-annotate',f'+{inset}+{baseline}',title_for(record),
        '-gravity','southeast','-annotate',f'+{inset}+{baseline}','BJS',
        '-strip','-sampling-factor','4:4:4','-quality','94',str(destination),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)
    return dict(original_width=w, original_height=h, width=w, height=h+margin,
                edition=EDITION, edition_title=title_for(record), 
                edition_sha256=hashlib.sha256(destination.read_bytes()).hexdigest())
