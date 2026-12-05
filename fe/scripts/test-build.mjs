import { locales, localePacks, directionPacks, localizedPath, unlocalizedPath, localeFromPath } from '../src/localization.mjs'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { routeManifest } from './route-manifest.mjs'
import { decodeDrawing, drawingFromSearch, encodeDrawing } from '../src/drawing-state.mjs'

const drawingFixture = {
  pins: [
    { id: 1, x: 0.1234, y: 0.5678, label: 'Camp' },
    { id: 2, x: 0.25, y: 0.5, label: '' },
    { id: 3, x: 0.75, y: 0.9, label: 'Exit' },
    { id: 4, x: 0.45, y: 0.3, label: 'Unconnected' },
  ],
  connections: [[1, 2], [2, 3]],
}
const encodedDrawing = encodeDrawing(drawingFixture)
const decodedDrawing = decodeDrawing(encodedDrawing)
assert.equal(decodedDrawing.error, null, 'valid drawings should decode')
assert.deepEqual(decodedDrawing.drawing, drawingFixture, 'drawings should round-trip pins and branching segments')
assert.equal(drawingFromSearch(`?dev=1&draw=${encodedDrawing}&mapType=interloper`).drawing.pins.length, 4,
  'drawing parsing should preserve drawing payloads alongside other query parameters')
assert.equal(decodeDrawing('not-base64!').error, 'invalid', 'malformed drawing data should be rejected safely')
assert.equal(decodeDrawing(encodeDrawing({ pins: [{ id: 1, x: 1.1, y: 0.5, label: '' }], connections: [] })).error, 'invalid',
  'invalid coordinates should be rejected')

const maps = JSON.parse(readFileSync(new URL('../public/assets/js/maps.json', import.meta.url), 'utf8'))
const routes = routeManifest(maps)
const sitemap = readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8')
assert.equal(readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8'), sitemap,
  'sitemap.xml must be generated in public and copied unchanged into dist')

const sitemapUrls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1])
const textSitemap = readFileSync(new URL('../dist/sitemap.txt', import.meta.url), 'utf8')
assert.equal(readFileSync(new URL('../public/sitemap.txt', import.meta.url), 'utf8'), textSitemap,
  'sitemap.txt must be copied unchanged into dist')
assert.deepEqual(textSitemap.trimEnd().split('\n'), sitemapUrls,
  'text and XML sitemaps must list the same canonical URLs in the same order')

assert.deepEqual(locales.map(language => language.id), ['en', 'zh-Hans', 'ko', 'ja', 'ru', 'hu', 'cs', 'tr', 'es', 'it', 'uk', 'th'])
const englishRoutes = routes.filter(route => (route.locale ?? 'en') === 'en')
const englishCanonicalRoutes = englishRoutes.filter(route => route.path === route.canonicalPath)
assert.equal(routes.length, englishRoutes.length + (locales.length - 1) * (englishCanonicalRoutes.length + 1), 'expected translated canonical routes and language roots')
assert.equal(new Set(routes.map(route => route.path)).size, routes.length, 'route paths must be unique')
for (const path of ['/maps/', '/maps/region/ash-canyon/', '/starting-locations/', '/starting-locations/misery/pleasant-valley/', '/starting-locations/interloper/ash-canyon/']) {
  assert.ok(routes.some(route => route.path === path), `route manifest is missing ${path}`)
}
const canonicalRoutes = routes.filter(route => route.path === route.canonicalPath)
assert.equal(sitemapUrls.length, locales.length * englishCanonicalRoutes.length, 'sitemap must contain only preferred pages, not aliases')
assert.equal(sitemapUrls.length, canonicalRoutes.length)
assert.equal(new Set(sitemapUrls).size, sitemapUrls.length, 'sitemap URLs must be unique')
const primaryPages = canonicalRoutes.map(route => readFileSync(new URL(`../dist${route.filePath}index.html`, import.meta.url), 'utf8'))
assert.equal(new Set(primaryPages.map(html => html.match(/<title>(.*?)<\/title>/)?.[1])).size, canonicalRoutes.length, 'preferred pages need distinct titles')
assert.equal(new Set(primaryPages.map(html => html.match(/<meta name="description" content="([^"]+)"/)?.[1])).size, canonicalRoutes.length, 'preferred pages need distinct descriptions')

for (const route of routes) {
  const preferredRoute = routes.find(candidate => candidate.path === route.canonicalPath)
  assert.ok(preferredRoute, `${route.path} needs an existing preferred page`)
  const documentUrl = route.path === '/'
    ? new URL('../dist/index.html', import.meta.url)
    : new URL(`../dist${route.filePath}index.html`, import.meta.url)
  assert.ok(existsSync(documentUrl), `missing generated document for ${route.path}`)
  const html = readFileSync(documentUrl, 'utf8')
  const title = html.match(/<title>(.*?)<\/title>/)?.[1]
  assert.ok(title && (title.includes('The Long Dark') || title.includes('Unofficial Long Dark Maps')), `${route.path} needs a descriptive game or site title`)
  const primaryUrl = new URL(`../dist${preferredRoute.filePath}index.html`, import.meta.url)
  const primary = readFileSync(primaryUrl, 'utf8')
  assert.equal(title, primary.match(/<title>(.*?)<\/title>/)?.[1], `${route.path} must use its preferred page title`)
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1]
  assert.ok(description && description.length > 40, `${route.path} needs a useful description`)
  assert.ok(html.includes(`<meta property="og:title" content="${title}"`))
  assert.ok(html.includes(`<meta property="og:description" content="${description}"`))
  if (!preferredRoute.pageType) {
    const [regionId, locationId] = preferredRoute.segments
    const region = maps.regions[regionId] ?? maps.transitions[regionId]
    const images = (locationId ? region.locations[locationId] : region).map
    for (const [id, label] of [['pilgrim', 'Pilgrim'], ['interloper', 'Interloper'], ['topographic', 'topographic']]) {
      assert.equal(description.includes(label), Boolean(images[id]?.trim()), `${route.path} must describe only available ${id} maps`)
    }
  }
  const expectedCanonical = `https://onematchinterloper.github.io/unofficial_long_dark_maps${route.canonicalPath}`
  assert.ok(html.includes(`<link rel="canonical" href="${expectedCanonical}"`), `${route.path} needs the preferred canonical URL`)
  assert.ok(html.includes(`<meta property="og:url" content="${expectedCanonical}"`), `${route.path} needs the preferred social URL`)
  assert.match(html, /<h1>/, `${route.path} needs crawlable route content`)
  assert.match(html, /<nav aria-label="Main navigation">/, `${route.path} needs navigation before JavaScript loads`)
  assert.ok(
    sitemapUrls.includes(expectedCanonical),
    `sitemap is missing preferred page for ${route.path}`,
  )
  if (route.path !== route.canonicalPath) assert.ok(!sitemapUrls.includes(`https://onematchinterloper.github.io/unofficial_long_dark_maps${route.path}`), `sitemap must not include alias ${route.path}`)
}

const startingPage = readFileSync(new URL('../dist/starting-locations/interloper/ash-canyon/index.html', import.meta.url), 'utf8')
assert.match(startingPage, /Angler's Den/, 'starting-location directions must be present without JavaScript')
assert.match(startingPage, /start-location-interloper-ash-canyon-screenshot-1.webp/)
assert.match(startingPage, /start-location-interloper-ash-canyon-map-1.webp/)
const mapPage = readFileSync(new URL('../dist/maps/region/ash-canyon/index.html', import.meta.url), 'utf8')
const portRemnantPage = readFileSync(new URL('../dist/maps/region/port-remnant/index.html', import.meta.url), 'utf8')
assert.ok(portRemnantPage.includes('src="https://images.steamusercontent.com/ugc/14216955206204295630/33EBD074037F3AC9FCA01CA2DB3C1DC532DB6F2F/"'), 'Port Remnant Pilgrim image must use its Steam-hosted source')
assert.ok(portRemnantPage.includes('src="https://images.steamusercontent.com/ugc/14808442892153759824/427D534021CF55E4F2FEB6061C568BA8E5ED42B4/"'), 'Port Remnant Interloper image must use its Steam-hosted source')
assert.match(mapPage, /<img[^>]+alt="Ash Canyon: pilgrim map"/)
assert.match(mapPage, /<img[^>]+alt="Ash Canyon: interloper map"/)

const notFound = readFileSync(new URL('../dist/404.html', import.meta.url), 'utf8')
assert.match(notFound, /<meta name="robots" content="noindex"/)
assert.match(notFound, /<title>Map Not Found \| Unofficial Long Dark Maps<\/title>/)
const robots = readFileSync(new URL('../dist/robots.txt', import.meta.url), 'utf8')
assert.match(robots, /Sitemap: https:\/\/onematchinterloper\.github\.io\/unofficial_long_dark_maps\/sitemap\.xml/)
assert.ok(robots.includes('Sitemap: https://onematchinterloper.github.io/unofficial_long_dark_maps/sitemap.txt'))

console.log(`build integrity: ${routes.length} documents, ${sitemapUrls.length} canonical URLs, static content, and 404 passed`)

// Every language must be independently indexable and have equivalent links
// to all other languages before JavaScript runs.
const origin = 'https://onematchinterloper.github.io/unofficial_long_dark_maps'
const sourceGroups = JSON.parse(readFileSync(new URL('../public/assets/js/starting-locations.json', import.meta.url), 'utf8'))
const scripts = { 'zh-Hans': /[\u4e00-\u9fff]/, ko: /[\uac00-\ud7af]/, ja: /[\u3040-\u30ff\u4e00-\u9fff]/, ru: /[\u0400-\u04ff]/, uk: /[\u0400-\u04ff]/, th: /[\u0e00-\u0e7f]/, hu: /[a-zA-ZÀ-ž]/, cs: /[a-zA-ZÀ-ž]/, tr: /[a-zA-ZÀ-ž]/, es: /[a-zA-ZÀ-ž]/, it: /[a-zA-ZÀ-ž]/ }
for (const language of locales) {
  const pages = canonicalRoutes.filter(route => (route.locale ?? 'en') === language.id)
  assert.equal(pages.length, englishCanonicalRoutes.length, `${language.id} needs all preferred pages`)
  for (const route of pages) {
    const html = readFileSync(new URL(`../dist${route.filePath}index.html`, import.meta.url), 'utf8')
    assert.ok(html.includes(`<html lang="${language.id}">`))
    assert.ok(html.includes(`property="og:locale" content="${language.ogLocale}"`))
    for (const alternate of [...locales, { id: 'x-default' }]) {
      const path = localizedPath(route.path, alternate.id === 'x-default' ? 'en' : alternate.id)
      assert.ok(html.includes(`<link rel="alternate" hreflang="${alternate.id}" href="${origin}${path}"`), `${route.path} is missing its ${alternate.id} alternate`)
      assert.equal(unlocalizedPath(path), unlocalizedPath(route.path))
    }
    for (const alternate of locales) assert.ok(html.includes(`<img class="tldLanguageFlag" src="/unofficial_long_dark_maps/assets/flags/${alternate.flag}.svg" alt="" aria-hidden="true" /> ${alternate.label}</a>`), `${route.path} needs a visible ${alternate.id} language link`)
    if (language.id === 'en') continue
    const script = scripts[language.id]
    assert.match(html.match(/<title>(.*?)<\/title>/)[1], script)
    assert.match(html.match(/<meta name="description" content="([^"]+)"/)[1], script)
    assert.equal(localeFromPath(route.path), language.id)
    if (route.pageType === 'starting-region') {
      const group = sourceGroups.find(group => group.mode === route.modeId && group.region === route.regionId)
      for (const location of group.starting_locations) {
        const translated = directionPacks[language.id][location.description]
        assert.notEqual(translated, location.description, `${route.path} must translate the original directions`)
        assert.match(translated ?? '', script, `missing ${language.id} directions for ${group.mode}/${group.region}/${location.id}`)
        const plain = translated.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1')
        assert.ok(html.includes(plain.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll('\n', '<br />')), `${route.path} needs translated directions without JavaScript`)
      }
    }
  }
  if (language.id !== 'en') {
    const pack = localePacks[language.id]
    for (const key of Object.keys(localePacks['zh-Hans'].strings)) {
      assert.ok(pack.strings[key], `${language.id} missing UI key ${key}`)
      const expectedTokens = [...localePacks['zh-Hans'].strings[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
      const actualTokens = [...pack.strings[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
      assert.deepEqual(actualTokens, expectedTokens, `${language.id} must preserve interpolation tokens in ${key}`)
    }
    for (const key of Object.keys(localePacks['zh-Hans'].names)) assert.ok(pack.names[key], `${language.id} missing map name ${key}`)
    for (const group of sourceGroups) for (const location of group.starting_locations) {
      assert.match(directionPacks[language.id][location.description] ?? '', scripts[language.id], `${language.id} missing translated directions`)
    }
  }
}
assert.equal(localeFromPath('/korea/maps/'), 'en', 'only exact locale path prefixes should change language')
assert.equal(localizedPath('/ko/maps/region/mystery-lake/', 'ru'), '/ru/maps/region/mystery-lake/')
console.log(`Localization: ${locales.length} complete language catalogs, reciprocal alternates, static directions, and translation coverage passed`)
