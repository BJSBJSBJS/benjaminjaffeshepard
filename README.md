# Benjamin Jaffe Shepard

Static portfolio: Digital Paintings, Young Animals, BJS Imaginary Museum, DreamCity.

All 154 unique original JPEGs reside in `dist/paintings/`. Their date and original filename metadata is in `dist/paintings.json`. The galleries are separate HTML pages; the root opens Digital Paintings. Styles and the full-size image viewer are shared.

Deploy the main branch to Cloudflare Workers & Pages with Worker name `benjaminjaffeshepard`, root directory `/`, no build command, and deploy command `npx wrangler deploy`. The Wrangler config points to `dist/`. For a custom domain, use the deployed Worker's Domains section to add the domain from an active Cloudflare zone.
