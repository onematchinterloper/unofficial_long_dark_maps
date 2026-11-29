# unofficial-long-dark-maps

Unofficial **The Long Dark** map viewer (Vite + React). App code lives in **`fe/`** so a backend (e.g. `be/`) can be added at the repo root later.

**Live site:** [Unofficial Long Dark Maps](https://onematchinterloper.github.io/unofficial_long_dark_maps/)

## Local (development)

```bash
cd fe
npm install
npm run dev
```

Open the URL Vite prints (e.g. `http://localhost:5173/`).

Run the production build and route, sitemap, and localization checks:

```bash
cd fe
npm test
```

To run these checks automatically before every push, enable the repository's
pre-push hook once after cloning:

```bash
git config core.hooksPath .githooks
```

The hook runs `npm test` from `fe/`. This project does not currently have a
separate lint script.

**Production build locally (same as GitHub Pages):**

```bash
cd fe
CI=true npm run build
npm run preview
```

Use `CI=true` so the Vite `base` matches GitHub Pages (`/unofficial_long_dark_maps/`).

## Production (GitHub Pages)

- Repository **Settings → Pages → Build and deployment: GitHub Actions**.
- Pushes to **`master`** run [`.github/workflows/deploy-github-pages.yml`](.github/workflows/deploy-github-pages.yml), validate all generated routes, then deploy `fe/dist`.
- The site URL is **https://onematchinterloper.github.io/unofficial_long_dark_maps/**.

`fe/vite.config.ts` sets `base` to `/unofficial_long_dark_maps/` when `CI=true`. If the repository name differs, change `base` to `/<repo-name>/`.

## Sitemap and Search Console

A plain HTML directory at `sitemap.html` lists all preferred pages grouped by
language. It is generated with the XML and text sitemaps and linked from the menu.
Submit `sitemap.xml` to Google Search Console; Google Analytics does not submit
pages for indexing.

Before both `npm run dev` and `npm run build`, the pipeline regenerates
`fe/public/sitemap.xml` and `fe/public/sitemap.txt` with the same preferred
canonical routes. XML contains only URL entries; plain text contains one URL
per line. Vite serves both files directly during development and copies them
unchanged into `fe/dist/` for production. Both generated files are ignored by Git.

Local sitemaps: `http://localhost:5173/sitemap.xml` and
`http://localhost:5173/sitemap.txt`.
To regenerate public assets manually, run `npm run generate:assets` from `fe/`.
Sitemap generation needs no previous build. After Vite builds, the separate
`generate-pages.mjs` script creates the crawlable route documents.

All 746 route documents are available, with 648 preferred URLs across twelve
languages listed in the sitemap. The homepage and legacy aliases point to the same
canonical URLs in generated HTML and React, and browser redirects preserve
query parameters and fragments. Generated pages include navigation, map images
and source links, or starting-location screenshots and directions before
JavaScript runs.

Page titles and descriptions come from `fe/src/page-metadata.mjs`, shared by
the static generator and React. Map descriptions list only variants present in
the catalog; sub-map titles include their parent region when needed. Starting
locations use distinct region and difficulty wording. Open Graph titles,
descriptions, and URLs update alongside the canonical URL during navigation.

For the Search Console property
`https://onematchinterloper.github.io/unofficial_long_dark_maps/`, enter
`sitemap.xml` or `sitemap.txt` without a leading slash. The deployed URLs are
`https://onematchinterloper.github.io/unofficial_long_dark_maps/sitemap.xml` and
`https://onematchinterloper.github.io/unofficial_long_dark_maps/sitemap.txt`.

Search engines read the domain-root `robots.txt`, maintained in the sibling
`onematchinterloper.github.io` repository. That file points to this project's
full sitemap; the root `sitemap.xml` also indexes it. Deploy this repository
before deploying root discovery changes that reference a new sitemap filename.

## Languages

The language selector keeps the current page, query string, and fragment.
English remains the default. Each translated version has 54 canonical pages:

| Language | Route prefix | Example |
| --- | --- | --- |
| English | none | `/maps/` |
| Simplified Chinese | `/zh-hans/` | `/zh-hans/maps/` |
| Korean | `/ko/` | `/ko/maps/` |
| Japanese | `/ja/` | `/ja/maps/` |
| Russian | `/ru/` | `/ru/maps/` |
| Hungarian | `/hu/` | `/hu/maps/` |
| Czech | `/cs/` | `/cs/maps/` |
| Turkish | `/tr/` | `/tr/maps/` |
| Spanish | `/es/` | `/es/maps/` |
| Italian | `/it/` | `/it/maps/` |
| Ukrainian | `/uk/` | `/uk/maps/` |
| Thai | `/th/` | `/th/maps/` |

`fe/src/localization.mjs` defines the locale registry and shared translation,
path, and metadata helpers. Translation dictionaries live in `fe/src/locales/`.
Starting directions live in `fe/src/starting-directions.<language>.json`, keyed
by the original English descriptions. Build checks flag missing translations
when the source directions, map names, or shared UI keys change.

Translated names appear alongside English names so players can match the
original map artwork. Labels within the map images remain unchanged. These are
project translations, not an extraction of official game localization files.
Community terminology was checked against these references where available:

- Chinese: https://steamcommunity.com/sharedfiles/filedetails/?id=2850179850
- Korean: https://namu.moe/w/더%20롱%20다크/지역
- Japanese: https://wikiwiki.jp/tld-jp/エリアガイド
- Russian: https://steamcommunity.com/sharedfiles/filedetails/?id=2181336413

Other names, UI copy, and directions are project translations and may need
native-speaker corrections. English landmark names remain in the directions.

The build generates 648 canonical pages plus the existing English aliases.
Every canonical page has a self-canonical URL and reciprocal `en`, `zh-Hans`,
`ko`, `ja`, `ru`, `hu`, `cs`, `tr`, `es`, `it`, `uk`, `th`, and `x-default` alternate links. Translated navigation and
starting directions are available in generated HTML before JavaScript runs.

The seven additional language packs (Hungarian, Czech, Turkish, Spanish,
Italian, Ukrainian, and Thai) are project translations, including place names.
They were not extracted from official game localization data. Every map name
keeps its English counterpart, and original landmark names remain in the guides.
