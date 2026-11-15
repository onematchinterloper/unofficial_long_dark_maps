import { readFileSync, writeFileSync } from 'node:fs'
import { routeManifest } from './route-manifest.mjs'
import { escapeHtml } from './static-content.mjs'

// Generate public assets before Vite starts or builds. This script intentionally
// does not read dist, so it also works on a clean checkout with no previous build.
const baseUrl = (process.env.SITE_URL ?? 'https://onematchinterloper.github.io/unofficial_long_dark_maps').replace(/\/$/, '')
const maps = JSON.parse(readFileSync(new URL('../public/assets/js/maps.json', import.meta.url), 'utf8'))
const canonicalRoutes = routeManifest(maps).filter(route => route.path === route.canonicalPath)
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${canonicalRoutes.map(route => `  <url><loc>${escapeHtml(baseUrl + route.path)}</loc></url>`).join('\n')}
</urlset>
`

writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml)
console.log(`public/sitemap.xml: ${canonicalRoutes.length} canonical URLs`)
