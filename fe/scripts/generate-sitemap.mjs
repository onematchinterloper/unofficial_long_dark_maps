import { readFileSync, writeFileSync } from 'node:fs'
import { routeManifest } from './route-manifest.mjs'
import { escapeHtml } from './static-content.mjs'
import { locales } from '../src/localization.mjs'
import { pageMetadata } from '../src/page-metadata.mjs'

// Generate public assets before Vite starts or builds. This script intentionally
// does not read dist, so it also works on a clean checkout with no previous build.
const baseUrl = (process.env.SITE_URL ?? 'https://onematchinterloper.github.io/unofficial_long_dark_maps').replace(/\/$/, '')
const maps = JSON.parse(readFileSync(new URL('../public/assets/js/maps.json', import.meta.url), 'utf8'))
const canonicalRoutes = routeManifest(maps).filter(route => route.path === route.canonicalPath)
const urls = canonicalRoutes.map(route => baseUrl + route.path)
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${escapeHtml(url)}</loc></url>`).join('\n')}
</urlset>
`

writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml)
writeFileSync(new URL('../public/sitemap.txt', import.meta.url), urls.join('\n') + '\n')
console.log(`public/sitemap.xml and public/sitemap.txt: ${urls.length} canonical URLs each`)

// A plain HTML directory for visitors and crawlers, with no JavaScript required.
const basePath = (process.env.SITE_BASE ?? (process.env.CI === 'true' ? '/unofficial_long_dark_maps/' : '/')).replace(/\/$/, '')
const sections = locales.map(language => {
  const links = canonicalRoutes.filter(route => (route.locale ?? 'en') === language.id)
    .map(route => `<li><a href="${escapeHtml(basePath + route.path)}" lang="${language.id}">${escapeHtml(pageMetadata(route).title.split(' | ')[0])}</a></li>`).join('\n')
  return `<section lang="${language.id}"><h2>${escapeHtml(language.label)}</h2><ul>${links}</ul></section>`
}).join('\n')
writeFileSync(new URL('../public/sitemap.html', import.meta.url), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sitemap | Unofficial Long Dark Maps</title>
<meta name="description" content="Browse all region maps, starting-location guides, and credits in every available language.">
<link rel="canonical" href="${escapeHtml(baseUrl)}/sitemap.html">
</head>
<body>
<main>
<h1>Unofficial Long Dark Maps: Sitemap</h1>
<p><a href="${escapeHtml(basePath)}/maps/">Maps</a> · <a href="${escapeHtml(basePath)}/sitemap.xml">XML sitemap</a></p>
${sections}
</main>
</body>
</html>
`)
console.log(`public/sitemap.html: ${urls.length} page links grouped by language`)
