import { locales } from '../src/localization.mjs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const maps = JSON.parse(readFileSync(new URL('../public/assets/js/maps.json', import.meta.url), 'utf8'))

async function selectLanguage(page: Page, id: string) {
  const language = locales.find(language => language.id === id)!
  await page.locator('.tldLanguageSwitch__trigger').click()
  await page.getByRole('menuitemradio', { name: language.label, exact: true }).click()
}


test('metadata matches available variants and follows client-side navigation', async ({ page, request }) => {
  const response = await request.get('/maps/region/mystery-lake/')
  expect(await response.text()).toContain('Pilgrim, Interloper, and topographic maps')
  await page.goto('/maps/region/mystery-lake/')
  await expect(page).toHaveTitle('Mystery Lake Map | The Long Dark')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Pilgrim, Interloper, and topographic maps/)
  await page.locator('.tldTopBar').getByRole('link', { name: 'Starting locations', exact: true }).click()
  await expect(page).toHaveTitle('Misery & Interloper Starting Locations | The Long Dark')
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Misery & Interloper Starting Locations | The Long Dark')
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', /\/starting-locations\/$/)
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /Identify your starting region/)
  const cave = await request.get('/maps/region/desolation-point/cave/')
  const caveHtml = await cave.text()
  expect(caveHtml).toContain('Pilgrim and Interloper maps')
  expect(caveHtml.match(/<meta name="description"[^>]+>/)?.[0]).not.toContain('topographic')
})

test('legacy redirects preserve query and fragment and agree with initial canonicals', async ({ page, request }) => {
  const cases = [
    ['/', '/maps/'],
    ['/region/ash-canyon/', '/maps/region/ash-canyon/'],
    ['/region/desolation-point/cave/', '/maps/region/desolation-point/cave/'],
    ['/starting-locations/region/ash-canyon/', '/starting-locations/interloper/ash-canyon/'],
    ['/starting-locations/region/pleasant-valley/', '/starting-locations/misery/pleasant-valley/'],
    ['/starting-locations/region/mystery-lake/', '/maps/region/mystery-lake/'],
  ]
  for (const [alias, preferred] of cases) {
    const response = await request.get(alias)
    expect(response.status()).toBe(200)
    expect(await response.text()).toContain(`<link rel="canonical" href="https://onematchinterloper.github.io/unofficial_long_dark_maps${preferred}"`)
    await page.goto(`${alias}?mode=interloper#map`)
    await expect(page).toHaveURL(new RegExp(`${preferred}\\?mode=interloper#map$`))
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${preferred}$`))
  }
})

test('pages have useful maps and starting directions without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.route(/images\.steamusercontent\.com|i\.imgur\.com|i\.redd\.it/, route => route.abort())
  await page.goto('http://127.0.0.1:4173/maps/')
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ash Canyon', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Ash Canyon', exact: true }).click()
  await expect(page).toHaveURL('http://127.0.0.1:4173/maps/region/ash-canyon/')
  await expect(page.getByRole('link').filter({ has: page.getByAltText('Ash Canyon: pilgrim map') })).toHaveAttribute('href', maps.regions['ash-canyon'].map.pilgrim)
  await page.goto('http://127.0.0.1:4173/starting-locations/interloper/ash-canyon/')
  await expect(page.getByText(/Guaranteed matches at Angler's Den await/)).toBeVisible()
  await expect(page.getByAltText('Ash Canyon interloper starting location 1: opening screenshot')).toHaveAttribute('src', /start-location-interloper-ash-canyon-screenshot-1.webp$/)
  await context.close()
})

const testImage = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="#ddd"/></svg>',
)

test.beforeEach(async ({ page }) => {
  await page.route(/images\.steamusercontent\.com|i\.imgur\.com|i\.redd\.it/, route =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: testImage }),
  )
})

test('every catalog route returns 200', async ({ request }) => {
  const paths = ['/', '/about/']
  for (const group of [maps.regions, maps.transitions]) {
    for (const [mapId, map] of Object.entries<any>(group)) {
      paths.push(`/region/${encodeURIComponent(mapId)}/`)
      for (const locationId of Object.keys(map.locations ?? {})) {
        paths.push(`/region/${encodeURIComponent(mapId)}/${encodeURIComponent(locationId)}/`)
      }
    }
  }
  expect(paths).toHaveLength(45)
  for (const path of paths) expect((await request.get(path)).status(), path).toBe(200)
})

test('about page presents credits and project information', async ({ page }) => {
  const response = await page.goto('about/')
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About & credits')
  await expect(page.getByRole('heading', { name: 'Credits and map sources' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Disclaimer' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Privacy' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Feedback and contributions' })).toBeVisible()
  await expect(page).toHaveTitle('About & Map Credits | Unofficial Long Dark Maps')
})

test('about page scrolls to all credits on mobile', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only behavior')
  await page.goto('about/')
  const about = page.locator('.aboutPage')
  await expect(about).toBeVisible()
  const dimensions = await about.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
  }))
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight)
  await about.evaluate((element) => element.scrollTo({ top: element.scrollHeight }))
  await expect(page.getByRole('heading', { name: 'Feedback and contributions' })).toBeInViewport()
})

test('direct region and transition routes load as real pages', async ({ page }) => {
  for (const path of ['region/forsaken-airfield/', 'region/cave-brm-twm/']) {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await expect(page.locator('.tldViewer img')).toBeVisible()
    await expect(page).toHaveTitle(/Map.*\| The Long Dark/)
  }
})

test('zoom controls and keyboard recovery work', async ({ page }) => {
  await page.goto('region/forsaken-airfield/')
  const zoom = page.getByLabel('Zoom level')
  await expect(zoom).toHaveText('100%')
  await page.getByLabel('Zoom in').click()
  await expect(zoom).toHaveText('125%')
  await page.locator('.tldViewer').focus()
  await page.keyboard.press('+')
  await expect(zoom).toHaveText('156%')
  for (let step = 0; step < 20; step += 1) await page.getByLabel('Zoom in').click()
  await expect(zoom).toHaveText('600%')
  await page.locator('.tldViewer').focus()
  await page.keyboard.press('0')
  await expect(zoom).toHaveText('100%')
})

test('desktop navigation panel can be resized and remembers its width', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop-only behavior')
  await page.goto('region/forsaken-airfield/')
  const panel = page.getByRole('complementary', { name: 'Navigation' })
  const handle = page.getByRole('separator', { name: 'Resize navigation panel' })
  await expect(panel).toHaveCSS('width', '320px')
  await handle.focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(panel).toHaveCSS('width', '360px')
  await page.reload()
  await expect(panel).toHaveCSS('width', '360px')
})

test('image failure offers retry and original source', async ({ page }) => {
  await page.unroute(/images\.steamusercontent\.com|i\.imgur\.com|i\.redd\.it/)
  await page.route(/images\.steamusercontent\.com|i\.imgur\.com|i\.redd\.it/, route => route.abort())
  await page.goto('region/forsaken-airfield/')
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open original' })).toBeVisible()
})

test('mobile drawer traps and restores focus', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only behavior')
  await page.goto('region/forsaken-airfield/')
  const open = page.getByRole('button', { name: 'Open navigation menu' })
  await open.focus()
  await open.click()
  const dialog = page.getByRole('dialog', { name: 'Navigation' })
  await expect(dialog).toBeVisible()
  await expect(page.locator('.tldMain')).toHaveAttribute('aria-hidden', 'true')
  const openDrawerA11y = await new AxeBuilder({ page }).analyze()
  expect(openDrawerA11y.violations.filter(violation => ['critical', 'serious'].includes(violation.impact ?? ''))).toEqual([])
  const focusable = dialog.locator('a[href], button:not([disabled])')
  await focusable.last().focus()
  await page.keyboard.press('Tab')
  await expect(focusable.first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeHidden()
  await expect(open).toBeFocused()
})

test('mobile pinch stays anchored and continues as one-finger pan', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only behavior')
  await page.goto('region/forsaken-airfield/')
  const viewer = page.locator('.tldViewer')
  const image = viewer.locator('img')
  await expect(image).toBeVisible()
  const box = await viewer.boundingBox()
  const before = await image.boundingBox()
  expect(box).not.toBeNull()
  expect(before).not.toBeNull()
  const midpoint = { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }
  const initialDistance = 80
  const pointer = (pointerId: number, clientX: number, clientY: number) => ({
    pointerId,
    pointerType: 'touch',
    clientX,
    clientY,
    buttons: 1,
    isPrimary: pointerId === 1,
  })

  await viewer.dispatchEvent('pointerdown', pointer(1, midpoint.x - initialDistance, midpoint.y))
  await viewer.dispatchEvent('pointerdown', pointer(2, midpoint.x + initialDistance, midpoint.y))
  await viewer.dispatchEvent('pointermove', pointer(1, midpoint.x - 130, midpoint.y))
  await viewer.dispatchEvent('pointermove', pointer(2, midpoint.x + 130, midpoint.y))
  await expect(page.getByLabel('Zoom level')).not.toHaveText('100%')

  const after = await image.boundingBox()
  const u = (midpoint.x - before!.x) / before!.width
  const v = (midpoint.y - before!.y) / before!.height
  expect(Math.abs(after!.x + u * after!.width - midpoint.x)).toBeLessThan(4)
  expect(Math.abs(after!.y + v * after!.height - midpoint.y)).toBeLessThan(4)

  await viewer.dispatchEvent('pointerup', { ...pointer(2, midpoint.x + 130, midpoint.y), buttons: 0 })
  const transformBeforePan = await image.evaluate(element => element.style.transform)
  await viewer.dispatchEvent('pointermove', pointer(1, midpoint.x - 100, midpoint.y + 30))
  await expect.poll(() => image.evaluate(element => element.style.transform)).not.toBe(transformBeforePan)
  await viewer.dispatchEvent('pointerup', { ...pointer(1, midpoint.x - 100, midpoint.y + 30), buttons: 0 })
})

test('mobile overworld zoom uses sharp layout sizing instead of transform scaling', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only behavior')
  await page.goto('/')
  const image = page.locator('#start-map-image')
  const transform = page.locator('.tldStartTransform')
  await expect(image).toBeVisible()
  const before = await image.boundingBox()
  expect(before).not.toBeNull()

  await page.getByLabel('Zoom in').click()
  const after = await image.boundingBox()
  expect(after).not.toBeNull()
  expect(after!.width).toBeGreaterThan(before!.width * 1.2)
  await expect(transform).not.toHaveCSS('transform', /matrix\([^)]*1\.25/)

  const imageBox = await image.boundingBox()
  const overlayBox = await page.locator('.tldAreaOverlay').boundingBox()
  expect(overlayBox).not.toBeNull()
  expect(Math.abs(overlayBox!.width - imageBox!.width)).toBeLessThan(1)
  expect(Math.abs(overlayBox!.height - imageBox!.height)).toBeLessThan(1)

  for (let step = 0; step < 2; step += 1) await page.getByLabel('Zoom in').click()
  for (let step = 0; step < 20; step += 1) await page.getByLabel('Zoom in').click()
  await expect(page.getByLabel('Zoom level')).toHaveText('1000%')
  await expect(page.locator('.tldAreaOverlay')).toHaveCSS('opacity', '1')
})

test('overworld region hints remain visible at deep zoom', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.tldAreaOverlay')).toBeVisible()
  for (let step = 0; step < 12; step += 1) await page.getByLabel('Zoom in').click()
  await expect(page.getByLabel('Zoom level')).toHaveText('1000%')
  await expect(page.locator('.tldAreaOverlay')).toBeVisible()
  await expect(page.locator('.tldAreaOverlay')).toHaveCSS('opacity', '1')
  const firstHint = page.locator('.tldAreaOverlay rect').first()
  await expect(firstHint).toHaveAttribute('stroke-width', '2')
  await expect(firstHint).toHaveAttribute('vector-effect', 'non-scaling-stroke')
})

test('mobile zoom controls stay anchored to the viewport', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only behavior')
  await page.goto('region/forsaken-airfield/')
  const controls = page.locator('.tldViewerControls')
  await expect(controls).toBeVisible()
  const before = await controls.boundingBox()
  expect(before).not.toBeNull()

  for (let step = 0; step < 7; step += 1) await page.getByLabel('Zoom in').click()
  const zoomedIn = await controls.boundingBox()
  expect(zoomedIn).not.toBeNull()
  expect(Math.abs(zoomedIn!.x - before!.x)).toBeLessThan(1)
  expect(Math.abs(zoomedIn!.y - before!.y)).toBeLessThan(1)

  for (let step = 0; step < 14; step += 1) await page.getByLabel('Zoom out').click()
  const zoomedOut = await controls.boundingBox()
  expect(zoomedOut).not.toBeNull()
  expect(Math.abs(zoomedOut!.x - before!.x)).toBeLessThan(1)
  expect(Math.abs(zoomedOut!.y - before!.y)).toBeLessThan(1)
})

test('has no serious automated accessibility violations', async ({ page }) => {
  await page.goto('region/forsaken-airfield/')
  await expect(page.locator('.tldViewer img')).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.filter(violation => ['critical', 'serious'].includes(violation.impact ?? ''))).toEqual([])
})

test('Chinese language switch preserves the page, query and fragment', async ({ page }) => {
  await page.goto('/maps/region/mystery-lake/?mode=interloper#map')
  await selectLanguage(page, 'zh-Hans')
  await expect(page).toHaveURL(/\/zh-hans\/maps\/region\/mystery-lake\/\?mode=interloper#map$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
  await expect(page).toHaveTitle(/神秘湖 \(Mystery Lake\)/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('神秘湖 (Mystery Lake) 地图')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/zh-hans\/maps\/region\/mystery-lake\/$/)
  await selectLanguage(page, 'en')
  await expect(page).toHaveURL(/\/maps\/region\/mystery-lake\/\?mode=interloper#map$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle('Mystery Lake Map | The Long Dark')
})

test('Chinese starting guides retain Chinese navigation and bilingual directions', async ({ page }) => {
  await page.goto('/zh-hans/starting-locations/')
  await page.getByRole('row').filter({ hasText: '灰烬峡谷 (Ash Canyon)' }).getByRole('link').click()
  await expect(page).toHaveURL(/\/zh-hans\/starting-locations\/interloper\/ash-canyon\/?$/)
  await expect(page.locator('.startingLocationPlaceholder__description').first()).toContainText("琵琶鱼巢穴 (Angler's Den)")
  await expect(page.locator('.startingLocationPlaceholder__description').first()).toContainText('东南')
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute('href', /\/starting-locations\/interloper\/ash-canyon\/$/)
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'zh_CN')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const accessibility = await new AxeBuilder({ page }).analyze()
  expect(accessibility.violations.filter(violation => ['serious', 'critical'].includes(violation.impact ?? ''))).toEqual([])
})

for (const language of [
  { id: 'ko', name: '신비로운 호수', matches: '성냥', languageLabel: '언어', about: '소개 및 출처' },
  { id: 'ja', name: '謎の湖', matches: 'マッチ', languageLabel: '言語', about: 'このサイトと出典' },
  { id: 'ru', name: 'Загадочное озеро', matches: 'спички', languageLabel: 'Язык', about: 'О сайте и авторах' },
  { id: 'hu', name: 'Rejtélyes-tó', matches: 'gyufát', languageLabel: 'Nyelv', about: 'Névjegy és készítők' },
  { id: 'cs', name: 'Tajemné jezero', matches: 'zápalky', languageLabel: 'Jazyk', about: 'O webu a autoři' },
  { id: 'tr', name: 'Gizemli Göl', matches: 'kibrit', languageLabel: 'Dil', about: 'Hakkında ve katkılar' },
  { id: 'es', name: 'Lago Misterioso', matches: 'cerillas', languageLabel: 'Idioma', about: 'Acerca de y créditos' },
  { id: 'it', name: 'Lago Misterioso', matches: 'fiammiferi', languageLabel: 'Lingua', about: 'Informazioni e crediti' },
  { id: 'uk', name: 'Загадкове озеро', matches: 'сірники', languageLabel: 'Мова', about: 'Про сайт та авторів' },
  { id: 'th', name: 'ทะเลสาบปริศนา', matches: 'ไม้ขีด', languageLabel: 'ภาษา', about: 'เกี่ยวกับและเครดิต' },
]) {
  test(`${language.id} localizes navigation, directions, metadata and About`, async ({ page }) => {
    await page.goto('/maps/region/mystery-lake/?mode=interloper#map')
    await selectLanguage(page, language.id)
    await expect(page).toHaveURL(new RegExp(`/${language.id}/maps/region/mystery-lake/\\?mode=interloper#map$`))
    await expect(page.locator('html')).toHaveAttribute('lang', language.id)
    await expect(page.locator('title')).toContainText(language.name)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`${language.name} (Mystery Lake)`)
    await expect(page.locator('.tldLanguageSwitch__trigger')).toHaveAttribute('aria-label', `${language.languageLabel}: ${locales.find(item => item.id === language.id)!.label}`)
    await page.goto(`/${language.id}/starting-locations/interloper/ash-canyon/`)
    await expect(page.locator('.startingLocationPlaceholder__description').first()).toContainText(language.matches)
    await expect(page.locator('.startingLocationPlaceholder__description').first()).toContainText("Angler's Den")
    await page.goto(`/${language.id}/about/`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(language.about)
    await expect(page.getByRole('link', { name: 'TLD Interactive Map', exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await selectLanguage(page, 'en')
    await expect(page).toHaveURL(/\/about\/$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page).toHaveTitle('About & Map Credits | Unofficial Long Dark Maps')
  })
}


test('language menu opens downward and stays in the viewport with the last language selected', async ({ page }) => {
  await page.goto('/th/maps/')
  const trigger = page.locator('.tldLanguageSwitch__trigger')
  await expect(trigger).toContainText('ไทย')
  await trigger.click()
  const menu = page.getByRole('menu', { name: 'ภาษา', exact: true })
  await expect(menu).toBeVisible()
  const bounds = await menu.boundingBox()
  const button = await trigger.boundingBox()
  const viewport = page.viewportSize()!
  expect(bounds!.y).toBeGreaterThanOrEqual(button!.y + button!.height)
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height)
  expect(await menu.evaluate(element => element.scrollHeight <= element.clientHeight)).toBe(true)
  const columns = await menu.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length)
  expect(columns).toBe(viewport.width >= 360 ? 2 : 1)
  await expect(page.getByRole('menuitemradio', { name: 'ไทย', exact: true })).toBeFocused()
  await page.keyboard.press('Home')
  await expect(page.getByRole('menuitemradio', { name: 'English', exact: true })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitemradio', { name: 'ไทย', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await selectLanguage(page, 'en')
  await expect(page).toHaveURL(/\/maps\/$/)
  await trigger.click()
  await page.getByRole('link', { name: 'Unofficial Long Dark Maps', exact: true }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
})
