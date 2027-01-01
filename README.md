# Benjamin Jaffe Shepard

Static portfolio: Digital Drawings, Young Animals, BJS Imaginary Museum, NYE Visit to the Imaginary Museum, DreamCity.

## Drawing archive

The original 154 historical JPEGs remain in `dist/paintings/`. The January 1, 2027 batch adds 98 signed publication editions. Their unmarked source files remain private, outside `dist/`.

All three views share one catalogue, `dist/paintings.json`:

- **Selections of Past Drawings:** all works from the existing 2024–2026 exhibition are initially selected. Any other work can be selected by setting `selected: true` in the catalogue. The newest batch is shown only in Today's Drawings and the archive until a later batch arrives.
- **Today's Drawings:** the most recent catalogue date, prominently dated, even on days when no new drawings are added.
- **Drawing Archive:** all dates, grouped by year and month; each date opens its entire batch. Each work has a permanent archive ID and direct link.

The artwork title is the original filename stem followed by its year (e.g. `jan1w 2027`), with `BJS` aligned right. New JPEGs carry both in Helvetica Regular in an appended white margin, outside the drawing. Existing historical JPEGs display the equivalent HTML caption. Archive IDs never change. The batch date is an explicitly supplied date, not proof of each creation time.

## Add a day

From the repository root, install Pillow once (`python3 -m pip install Pillow`) and ImageMagick 7 with Helvetica or Arial, then:

```bash
python3 tools/import_drawings.py /path/to/2027-01-02.zip --date 2027-01-02
```

A directory of JPEGs also works. The importer skips macOS resource files, validates JPEGs, preserves original bytes in the ignored `private_originals/` directory, creates the publication editions, and assigns sequential stable IDs in source modification order (filename breaks ties). Reimporting an identical batch skips matching hashes. For a permanent private archive, pass `--originals-dir /path/to/private/archive`. Never commit the originals. If Helvetica is unavailable, supply `--font Arial`.

Set selection flags in the manifest, then run `python3 tools/import_drawings.py --refresh`. This regenerates `dist/drawings-data.js` from the canonical JSON so the archive works without a database or build system. Changing a signed title requires restamping that work from its original; refresh refuses mismatched titles.

Review the changes, then commit metadata and new signed JPEGs together.

## Review and deploy

For a standalone review of an update ZIP, open `dist/digital-paintings/index.html` in a browser. The new drawings are local; prior images use their existing public GitHub URLs in file-preview mode and require internet access. This fallback is never used on the live site.

To apply the update, overlay the ZIP's contents onto the existing repository (do not delete the original files in `dist/paintings/` or the museum assets). Preview with `python3 -m http.server 8000 --directory dist` and open http://localhost:8000/digital-paintings/.

Deploy the main branch to Cloudflare Workers & Pages with Worker name `benjaminjaffeshepard`, root directory `/`, no build command, and deploy command `npx wrangler deploy`. The Wrangler config points to `dist/`. For a custom domain, use the deployed Worker's Domains section to add the domain from an active Cloudflare zone.
