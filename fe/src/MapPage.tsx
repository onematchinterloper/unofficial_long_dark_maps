import LanguageMenu from './LanguageMenu'
import { useLocale } from './useLocale'
import { locales, localeInfo, localizedNameValue, localizedPath, unlocalizedPath } from './localization.mjs'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react'
import type { MapsData } from './mapsTypes'
import { getRegionNode, MAP_TYPE_OPTIONS, pickValidMapType, resolveMapAssetUrl, resolveMapUrl } from './mapsTypes'
import {
  readMapTypeFromCookie,
  readMenuCollapsedFromCookie,
  readMenuWidthFromCookie,
  readOpenMenuGroupsFromCookie,
  writeMapTypeToCookie,
  writeMenuCollapsedToCookie,
  writeMenuWidthToCookie,
  writeOpenMenuGroupsToCookie,
} from './cookies'
import { NavLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import AboutPage from './AboutPage'
import StartingLocationsPage from './StartingLocationsPage'
import StartingLocationPlaceholderPage from './StartingLocationPlaceholderPage'
import { canonicalPath } from './canonical-path.mjs'
import { pageMetadata } from './page-metadata.mjs'
import {
  MAX_DRAWING_PINS,
  MAX_PIN_LABEL_LENGTH,
  drawingFromSearch,
  drawingViewFromSearch,
  drawingUrlFits,
  encodeDrawing,
  encodeDrawingView,
} from './drawing-state.mjs'
import type { DecodedDrawingView, DrawingView } from './drawing-state.mjs'

type DrawingPin = { id: number; x: number; y: number; label: string }
type MapDrawing = { pins: DrawingPin[]; connections: [number, number][] }
type DrawingTool = 'pan' | 'pin'
type DrawingPositions = {
  pins: Map<number, { x: number; y: number }>
  preview: { x: number; y: number } | null
}

const NARROW_LAYOUT_MQ = '(max-width: 1023px)'
const MIN_MENU_WIDTH = 240
const REGION_PLACE_NAMES: Record<string, { group: 'key' | 'landmark' | 'generic'; english: string }[]> = {
  'mystery-lake': [
    { group: 'key', english: 'Camp Office' }, { group: 'key', english: 'Carter Hydro Dam' }, { group: 'key', english: "Trapper's Cabin" },
    { group: 'landmark', english: "Alan's Cave" }, { group: 'landmark', english: "Dave's Quiet Clearing" }, { group: 'landmark', english: "Max's Last Stand" }, { group: 'landmark', english: 'Forestry Lookout' }, { group: 'landmark', english: 'Destroyed Lookout' }, { group: 'landmark', english: 'Logging Camp' }, { group: 'landmark', english: 'Train Loading Area' }, { group: 'landmark', english: 'Derailment' }, { group: 'landmark', english: 'Frozen Creek' }, { group: 'landmark', english: 'Deadfall Area' }, { group: 'landmark', english: 'Lake Overlook' }, { group: 'landmark', english: 'Lake Trail' }, { group: 'landmark', english: 'Lake Cabins' }, { group: 'landmark', english: 'Unnamed Pond' },
    { group: 'generic', english: 'Cave' }, { group: 'generic', english: 'Cabin' }, { group: 'generic', english: "Hunter's blind" }, { group: 'generic', english: 'Trailers' },
  ],
  'coastal-highway': [
    { group: 'key', english: 'Quonset Garage' }, { group: 'key', english: 'Coastal Townsite' }, { group: 'landmark', english: 'Jackrabbit Island' }, { group: 'landmark', english: "Misanthrope's Homestead" }, { group: 'key', english: 'Fishing Camp' }, { group: 'landmark', english: 'Log Sort' }, { group: 'landmark', english: 'Abandoned Lookout' }, { group: 'landmark', english: 'Rockfall' },
    { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Fishing Hut' }, { group: 'generic', english: 'Trailers' },
  ],
  'pleasant-valley': [
    { group: 'key', english: 'Pleasant Valley Farmstead' }, { group: 'key', english: "Thomson's Crossing" }, { group: 'landmark', english: 'Community Hall' }, { group: 'landmark', english: 'Rural Store' }, { group: 'key', english: 'Signal Hill' }, { group: 'landmark', english: "Draft Dodger's Cabin" }, { group: 'landmark', english: 'Lonely Homestead' }, { group: 'landmark', english: "Skeeter's Ridge" }, { group: 'landmark', english: 'Three Strikes Farmstead' }, { group: 'key', english: 'Barn' }, { group: 'landmark', english: 'Plane Crash' },
    { group: 'generic', english: 'Cave' }, { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Farmhouse' }, { group: 'generic', english: 'Trailers' }, { group: 'generic', english: "Hunter's Blind" },
  ],
  'desolation-point': [
    { group: 'key', english: 'Hibernia Processing' }, { group: 'key', english: 'Riken' }, { group: 'landmark', english: 'Stone Church' }, { group: 'landmark', english: 'Lighthouse' }, { group: 'landmark', english: "Katie's Secluded Corner" }, { group: 'landmark', english: "Matt's Truck" },
    { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Fishing Hut' },
  ],
  'timberwolf-mountain': [
    { group: 'key', english: "Mountaineer's Hut" }, { group: 'key', english: 'Summit' }, { group: 'landmark', english: "Andre's Peak" }, { group: 'landmark', english: 'Wing' }, { group: 'landmark', english: 'Deer Clearing' }, { group: 'landmark', english: 'Echo Ravine' }, { group: 'landmark', english: 'Crystal Lake' },
    { group: 'generic', english: 'Cave' }, { group: 'generic', english: 'Cabin' },
  ],
  'forlorn-muskeg': [
    { group: 'key', english: 'Old Spence Family Homestead' }, { group: 'landmark', english: "Poacher's Camp" }, { group: 'landmark', english: 'Marsh Ridge' }, { group: 'landmark', english: 'Shortwave Tower' }, { group: 'landmark', english: 'Forlorn Muskeg Train Loading Area' },
    { group: 'generic', english: 'Cave' }, { group: 'generic', english: 'Fishing Hut' }, { group: 'generic', english: 'High Blind' }, { group: 'generic', english: 'Low Blind' },
  ],
  'broken-railroad': [
    { group: 'key', english: 'Maintenance Yard' }, { group: 'key', english: 'Hunting Lodge' }, { group: 'landmark', english: 'Broken Bridge' }, { group: 'landmark', english: 'Derailment' }, { group: 'landmark', english: 'Railyard' },
    { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Trailer' }, { group: 'generic', english: "Hunter's Blind" },
  ],
  'mountain-town': [
    { group: 'key', english: "Grey Mother's House" }, { group: 'key', english: 'Paradise Meadows Farm' }, { group: 'landmark', english: 'Milton' }, { group: 'landmark', english: 'Milton Credit Union' }, { group: 'landmark', english: 'Orca Gas Station' }, { group: 'landmark', english: 'Milton Park' }, { group: 'landmark', english: 'Spruce Falls Bridge' }, { group: 'landmark', english: 'Picnic Area' },
    { group: 'generic', english: 'Cave' }, { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Trailers' },
  ],
  'hushed-river-valley': [
    { group: 'landmark', english: 'Monolith Lake' }, { group: 'landmark', english: 'Stairsteps Lake' }, { group: 'landmark', english: 'Hushed River' }, { group: 'landmark', english: 'Many Falls Vista' }, { group: 'landmark', english: 'Mysterious Signal Fire' }, { group: 'landmark', english: 'Valley Cave' },
    { group: 'generic', english: 'Cave' },
  ],
  'bleak-inlet': [
    { group: 'key', english: 'Cannery' }, { group: 'key', english: 'Cannery Worker Residences' }, { group: 'key', english: 'Echo One Radio Tower' }, { group: 'landmark', english: 'Sawmill' }, { group: 'landmark', english: 'Broken Lighthouse' }, { group: 'landmark', english: 'Pensive Lookout' }, { group: 'landmark', english: 'Frozen Delta' }, { group: 'landmark', english: 'Last Resort Cannery' },
    { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Fishing Hut' }, { group: 'generic', english: 'Trailers' }, { group: 'generic', english: "Hunter's Blind" },
  ],
  'ash-canyon': [
    { group: 'key', english: "Angler's Den" }, { group: 'key', english: "Foreman's Retreat" }, { group: 'landmark', english: "Miner's Folly" }, { group: 'key', english: "Homesteader's Respite" }, { group: 'landmark', english: 'Bitter Marsh' }, { group: 'landmark', english: 'Deer Clearing' }, { group: 'landmark', english: 'Stone Shelf' },
    { group: 'generic', english: 'Cave' }, { group: 'generic', english: 'Cabin' },
  ],
  'blackrock': [
    { group: 'key', english: 'Blackrock Prison' }, { group: 'key', english: "Cook's Farm" }, { group: 'key', english: "Bricklayer's Retreat" }, { group: 'landmark', english: 'Last Prospect' }, { group: 'landmark', english: 'Old Substation' }, { group: 'landmark', english: 'Stone Arch' }, { group: 'landmark', english: 'Power Plant' },
    { group: 'generic', english: 'Cave' }, { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Trailer' },
  ],
  'transfer-pass': [
    { group: 'key', english: 'Last Stop' }, { group: 'landmark', english: 'Train Loading Area' }, { group: 'landmark', english: 'Transfer Pass Lookout' }, { group: 'landmark', english: 'Derailment' },
    { group: 'generic', english: 'Cave' }, { group: 'generic', english: 'Cabin' },
  ],
  'forsaken-airfield': [
    { group: 'key', english: 'Forsaken Airfield' }, { group: 'key', english: 'Hangar' }, { group: 'landmark', english: 'Mindful Cabin' }, { group: 'landmark', english: 'Island Cottage' }, { group: 'landmark', english: "Junker's Paddock" }, { group: 'landmark', english: 'Drift Island' }, { group: 'landmark', english: 'Airfield Control Tower' }, { group: 'landmark', english: 'Runway' },
    { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Trailers' }, { group: 'generic', english: "Hunter's Blind" },
  ],
  'zone-of-contamination': [
    { group: 'landmark', english: "Justy's Hovel" }, { group: 'key', english: 'Idle Camp' }, { group: 'key', english: 'Concentrator' }, { group: 'key', english: 'Langston Mine' }, { group: 'landmark', english: 'Old Settlement' }, { group: 'landmark', english: 'Final Approach' }, { group: 'landmark', english: 'Poisoned River' }, { group: 'landmark', english: 'Airfield' },
    { group: 'generic', english: 'Cabin' }, { group: 'generic', english: 'Trailers' },
  ],
  'sundered-pass': [
    { group: 'key', english: 'Weather Station' }, { group: 'landmark', english: 'Final Refuge' }, { group: 'landmark', english: 'Placid Notch' }, { group: 'landmark', english: "Ambler's Lake" }, { group: 'landmark', english: "Giant's Thumbprint" }, { group: 'landmark', english: 'Seedling Spring' }, { group: 'landmark', english: 'Old Settlement' }, { group: 'key', english: 'Last Lonely House' }, { group: 'landmark', english: "Lotte's Rest" }, { group: 'landmark', english: 'Second Pillar' }, { group: 'landmark', english: 'High Peak Plateau' },
    { group: 'key', english: 'Cabin' }, { group: 'generic', english: 'Fishing Hut' }, { group: 'generic', english: 'Refuge Cabin' },
  ],
  'port-remnant': [
    { group: 'key', english: 'Port Remnant Lighthouse' }, { group: 'key', english: 'Desecrated Church' }, { group: 'landmark', english: 'Whale Bone Shrine' }, { group: 'landmark', english: 'Wrecked Boat' }, { group: 'generic', english: 'Stone Cabin' }, { group: 'generic', english: 'Pier Cabins' },
  ],
}

function sortedRegionPlaceNames(region: string, group: 'key' | 'landmark' | 'generic', direction: 'en-local' | 'local-en', locale: string) {
  const collator = new Intl.Collator(direction === 'en-local' ? 'en' : locale === 'zh-Hans' ? 'zh-Hans-u-co-pinyin' : locale, { sensitivity: 'base' })
  return (REGION_PLACE_NAMES[region] ?? [])
    .map((entry) => ({ ...entry, local: locale === 'en' ? entry.english : localizedNameValue(entry.english, locale) }))
    .filter((entry) => entry.group === group && entry.local)
    .sort((a, b) => collator.compare(direction === 'en-local' ? a.english : a.local!, direction === 'en-local' ? b.english : b.local!))
}

function desktopMenuMaxWidth() {
  return typeof window === 'undefined' ? 520 : Math.max(320, Math.round(window.innerWidth * 0.3))
}

function useNarrowLayout() {
  const [narrow, setNarrow] = useState(
    () => (typeof window !== 'undefined' ? window.matchMedia(NARROW_LAYOUT_MQ).matches : false),
  )
  useEffect(() => {
    const mq = window.matchMedia(NARROW_LAYOUT_MQ)
    const onChange = () => setNarrow(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return narrow
}

type AreaDef = {
  id: string
  title: string
  /** Natural pixels on the start island image (same file as `startMapSrc`). */
  coords: [number, number, number, number]
  /**
   * Route: one segment = region/transition, two = sub-location in `maps.json` `locations`.
   */
  path: [string] | [string, string]
}

const AREAS: AreaDef[] = [
  { id: 'forlorn-muskeg', title: 'Forlorn Muskeg', coords: [1747, 1332, 2046, 1394], path: ['forlorn-muskeg'] },
  { id: 'broken-railroad', title: 'Broken Railroad', coords: [1312, 1266, 1628, 1329], path: ['broken-railroad'] },
  { id: 'mountain-town', title: 'Mountain Town', coords: [1587, 795, 1876, 855], path: ['mountain-town'] },
  { id: 'hushed-river-valley', title: 'Hushed River Valley', coords: [1405, 366, 1769, 429], path: ['hushed-river-valley'] },
  { id: 'keepers-pass', title: "Keeper's Pass", coords: [2222, 567, 2485, 643], path: ['keepers-pass'] },
  { id: 'bleak-inlet', title: 'Bleak Inlet', coords: [2358, 1570, 2585, 1629], path: ['bleak-inlet'] },
  { id: 'the-ravine', title: 'The Ravine', coords: [2459, 1212, 2662, 1294], path: ['ravine'] },
  { id: 'winding-river', title: 'Winding River', coords: [2459, 1132, 2715, 1192], path: ['winding-river-&-carter-hydro-dam'] },
  { id: 'pleasant-valley', title: 'Pleasant Valley', coords: [2735, 735, 3035, 798], path: ['pleasant-valley'] },
  { id: 'timberwolf-mountain', title: 'Timberwolf Mountain', coords: [2938, 434, 3313, 493], path: ['timberwolf-mountain'] },
  { id: 'ash-canyon', title: 'Ash Canyon', coords: [3425, 300, 3650, 360], path: ['ash-canyon'] },
  { id: 'coastal-highway', title: 'Coastal Highway', coords: [2897, 1352, 3206, 1413], path: ['coastal-highway'] },
  { id: 'crumbling-highway', title: 'Crumbling Highway', coords: [3039, 1805, 3375, 1882], path: ['crumbling-highway'] },
  { id: 'desolation-point', title: 'Desolation Point', coords: [3225, 1548, 3540, 1611], path: ['desolation-point'] },
  { id: 'mystery-lake', title: 'Mystery Lake', coords: [2022, 1005, 2276, 1068], path: ['mystery-lake'] },
  { id: 'blackrock', title: 'Blackrock', coords: [2617, 205, 2828, 265], path: ['blackrock'] },
  { id: 'far-range-branch-line', title: 'Far Range Branch Line', coords: [741, 1591, 1127, 1667], path: ['far-range-branch-line'] },
  { id: 'transfer-pass', title: 'Transfer Pass', coords: [655, 1294, 924, 1356], path: ['transfer-pass'] },
  { id: 'forsaken-airfield', title: 'Forsaken Airfield', coords: [193, 1379, 524, 1440], path: ['forsaken-airfield'] },
  { id: 'sundered-pass', title: 'Sundered Pass', coords: [589, 945, 860, 1008], path: ['sundered-pass'] },
  { id: 'zone-of-contamination', title: 'Zone of Contamination', coords: [814, 1176, 1093, 1269], path: ['zone-of-contamination'] },
  { id: 'tftft-transitional-cave', title: 'TFTFT Transitional Cave', coords: [610, 1060, 780, 1140], path: ['transition-cave'] },
  { id: 'tftft-langston-mine', title: 'Langston Mine', coords: [910, 1035, 1025, 1100], path: ['zone-of-contamination', 'langston-mine'] },
]

const STARTING_LOCATION_GROUPS = [
  { title: 'Misery', modeId: 'misery', regions: ['pleasant-valley'] },
  {
    title: 'Interloper',
    modeId: 'interloper',
    regions: [
      'ash-canyon',
      'blackrock',
      'desolation-point',
      'forlorn-muskeg',
      'hushed-river-valley',
      'pleasant-valley',
      'timberwolf-mountain',
    ],
  },
] as const

function areaAtNaturalPoint(
  x: number,
  y: number,
): (typeof AREAS)[number] | null {
  for (let i = AREAS.length - 1; i >= 0; i--) {
    const a = AREAS[i]!
    const [x1, y1, x2, y2] = a.coords
    if (x >= x1 && x <= x2 && y >= y1 && y <= y2) return a
  }
  return null
}

function pathsEqual(a: string[], b: string[]) {
  return a.length === b.length && a.every((s, i) => s === b[i])
}

function sortedLocationKeys(maps: MapsData, regionId: string): string[] {
  const locs = getRegionNode(maps, regionId)?.locations
  if (!locs) return []
  return Object.keys(locs).sort((a, b) => a.localeCompare(b))
}

function sortedShortcutKeys(maps: MapsData, regionId: string): string[] {
  return [...(getRegionNode(maps, regionId)?.shortcuts ?? [])].sort((a, b) =>
    titleForMapPath(maps, [a]).localeCompare(titleForMapPath(maps, [b])),
  )
}

function titleForMapPath(maps: MapsData | null, path: string[]): string {
  if (path.length === 0) {
    return maps?.overworld?.title ?? 'Great Bear'
  }
  if (maps) {
    if (path.length === 1) {
      const id = path[0]
      if (id) {
        const t = getRegionNode(maps, id)?.title
        if (t) return t
      }
    } else if (path.length === 2) {
      const r = path[0]
      const loc = path[1]
      if (r && loc) {
        const t = getRegionNode(maps, r)?.locations?.[loc]?.title
        if (t) return t
      }
    }
  }
  const area = AREAS.find((a) => pathsEqual(a.path, path))
  if (area) return area.title
  if (path.length === 1) return path[0] ?? 'Map'
  return path[1] ?? path[0] ?? 'Map'
}

/** Unclamped client position → natural image pixels (same convention as `AreaDef.coords` / `maps.json` rects). */
function clientToNatural(clientX: number, clientY: number, img: HTMLImageElement) {
  const r = img.getBoundingClientRect()
  if (r.width < 1 || r.height < 1 || !img.naturalWidth || !img.naturalHeight) {
    return { x: 0, y: 0 }
  }
  const u = (clientX - r.left) / r.width
  const v = (clientY - r.top) / r.height
  return {
    x: u * img.naturalWidth,
    y: v * img.naturalHeight,
  }
}

function naturalRectFromTwoClientPoints(
  aX: number,
  aY: number,
  bX: number,
  bY: number,
  img: HTMLImageElement,
): [number, number, number, number] {
  const p1 = clientToNatural(aX, aY, img)
  const p2 = clientToNatural(bX, bY, img)
  const w = img.naturalWidth
  const h = img.naturalHeight
  const x1 = Math.max(0, Math.min(w, Math.round(Math.min(p1.x, p2.x))))
  const y1 = Math.max(0, Math.min(h, Math.round(Math.min(p1.y, p2.y))))
  const x2 = Math.max(0, Math.min(w, Math.round(Math.max(p1.x, p2.x))))
  const y2 = Math.max(0, Math.min(h, Math.round(Math.max(p1.y, p2.y))))
  return [x1, y1, x2, y2] as [number, number, number, number]
}

function logLinkToolOutput(opts: {
  mapPath: string[]
  mapTitle: string
  mapType: string
  coords: [number, number, number, number]
}) {
  const { mapPath, mapTitle, mapType, coords } = opts
  const [x1, y1, x2, y2] = coords
  const pathJson = JSON.stringify(mapPath)
  const route =
    mapPath.length === 0
      ? '/'
      : mapPath.length === 1
        ? `/region/${encodeURIComponent(mapPath[0])}`
        : `/region/${encodeURIComponent(mapPath[0])}/${encodeURIComponent(mapPath[1] ?? '')}`
  const block = `
--- TLD dev (copy/paste) ---
map:       ${mapTitle}   (${pathJson} · ${mapType})
route:     ${route}
natural:   [${x1}, ${y1}, ${x2}, ${y2}]

// AreaDef in MapPage (AREAS)
coords:    [${x1}, ${y1}, ${x2}, ${y2}]
---`
  // eslint-disable-next-line no-console
  console.log(block)
  const oneline = JSON.stringify({ mapPath, mapTitle, mapType, coords: [x1, y1, x2, y2] })
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    void navigator.clipboard
      .writeText(oneline)
      .then(() => {
        // eslint-disable-next-line no-console
        console.log('(also copied one-line JSON to clipboard)')
      })
      .catch(() => {
        // ignore
      })
  }
}

type LinkRectToolProps = {
  imageRef: RefObject<HTMLImageElement | null>
  mapPath: string[]
  mapTitle: string
  mapType: string
}

function LinkRectTool({ imageRef, mapPath, mapTitle, mapType }: LinkRectToolProps) {
  const [rect, setRect] = useState<null | { x: number; y: number; w: number; h: number }>(null)
  const dragRef = useRef<null | { start: { x: number; y: number } }>(null)

  const localFromEvent = (e: PointerEvent<HTMLDivElement>) => {
    const t = e.currentTarget
    const b = t.getBoundingClientRect()
    return { x: e.clientX - b.left, y: e.clientY - b.top }
  }

  return (
    <div
      className="tldDev"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        const p = localFromEvent(e)
        dragRef.current = { start: p }
        setRect({ x: p.x, y: p.y, w: 0, h: 0 })
      }}
      onPointerMove={(e) => {
        const d = dragRef.current
        if (!d) return
        e.preventDefault()
        e.stopPropagation()
        const p = localFromEvent(e)
        const x1 = Math.min(d.start.x, p.x)
        const y1 = Math.min(d.start.y, p.y)
        const w = Math.abs(p.x - d.start.x)
        const h = Math.abs(p.y - d.start.y)
        setRect({ x: x1, y: y1, w, h })
      }}
      onPointerUp={(e) => {
        const d = dragRef.current
        dragRef.current = null
        e.preventDefault()
        e.stopPropagation()
        if (d) {
          try {
            e.currentTarget.releasePointerCapture(e.pointerId)
          } catch {
            // ignore
          }
        }
        if (!d) {
          setRect(null)
          return
        }
        const p = localFromEvent(e)
        setRect(null)
        const el = e.currentTarget
        const b = el.getBoundingClientRect()
        const aX = b.left + d.start.x
        const aY = b.top + d.start.y
        const bX = b.left + p.x
        const bY = b.top + p.y
        const img = imageRef.current
        if (!img?.naturalWidth) return
        if (Math.abs(bX - aX) < 3 && Math.abs(bY - aY) < 3) return
        const coords = naturalRectFromTwoClientPoints(aX, aY, bX, bY, img)
        if (coords[0] === coords[2] || coords[1] === coords[3]) return
        logLinkToolOutput({ mapPath, mapTitle, mapType, coords })
      }}
      onPointerCancel={(e) => {
        dragRef.current = null
        setRect(null)
        try {
          e.currentTarget.releasePointerCapture(e.pointerId)
        } catch {
          // ignore
        }
      }}
    >
      {rect && rect.w + rect.h > 0 && (
        <div
          className="tldDev__box"
          style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
        />
      )}
    </div>
  )
}

export default function MapPage() {
  const location = useLocation()
  const { locale, t, href } = useLocale()
  const narrow = useNarrowLayout()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [mapType, setMapType] = useState(() => pickValidMapType(new URLSearchParams(window.location.search).get('mapType') ?? readMapTypeFromCookie()))
  const [drawing, setDrawing] = useState<MapDrawing>(() => drawingFromSearch(window.location.search).drawing)
  const [drawingError, setDrawingError] = useState<string | null>(() => drawingFromSearch(window.location.search).error)
  const [cameraToRestore, setCameraToRestore] = useState<DecodedDrawingView | null>(() => drawingViewFromSearch(window.location.search))
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('pan')
  const [pinsPanelOpen, setPinsPanelOpen] = useState(true)
  const [pinDragPreview, setPinDragPreview] = useState<{ id: number; x: number; y: number } | null>(null)
  const [placementPreview, setPlacementPreview] = useState<{ x: number; y: number } | null>(null)
  const pinDragRef = useRef<{ id: number; pointerId: number; startX: number; startY: number; moved: boolean } | null>(null)
  const pinDragPositionRef = useRef<{ x: number; y: number } | null>(null)
  const suppressPinClickRef = useRef(false)
  const lastWrittenSearchRef = useRef<string | null>(null)
  const [maps, setMaps] = useState<MapsData | null>(null)
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [imageStatus, setImageStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [imageRetry, setImageRetry] = useState(0)
  const [placeNameOrder, setPlaceNameOrder] = useState<'en-local' | 'local-en'>('en-local')
  const [placeGuideOpen, setPlaceGuideOpen] = useState(() => !narrow)
  const [menuCollapsed, setMenuCollapsed] = useState(() => readMenuCollapsedFromCookie())
  const [menuWidth, setMenuWidth] = useState(() =>
    Math.min(desktopMenuMaxWidth(), Math.max(MIN_MENU_WIDTH, readMenuWidthFromCookie())),
  )
  const [menuMaxWidth, setMenuMaxWidth] = useState(desktopMenuMaxWidth)
  const menuResizeRef = useRef<{ startX: number; startWidth: number } | null>(null)
  const menuRef = useRef<HTMLElement | null>(null)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const drawerWasOpenRef = useRef(false)
  const startImgRef = useRef<HTMLImageElement | null>(null)
  const startViewerRef = useRef<HTMLDivElement | null>(null)
  const viewerRef = useRef<HTMLDivElement | null>(null)
  const viewerImgRef = useRef<HTMLImageElement | null>(null)
  const [viewerViewportSize, setViewerViewportSize] = useState({ width: 0, height: 0 })
  const [viewerImageSize, setViewerImageSize] = useState({ width: 0, height: 0 })
  const zoomFocusRef = useRef<null | { u: number; v: number; clientX: number; clientY: number }>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const mapChangeCameraRef = useRef<DrawingView | null>(null)
  const [showViewerHint, setShowViewerHint] = useState(true)
  /** Natural pixel size of bundled homemap.webp (needed for SVG region overlay aligned with clicks). */
  const [startMapNaturalSize, setStartMapNaturalSize] = useState<{ w: number; h: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { modeId, regionId, locationId } = useParams()
  const isDev = searchParams.get('dev') === '1' || searchParams.get('dev') === 'true'
  const routePath = unlocalizedPath(location.pathname).replace(/\/$/, '') || '/'
  const isAbout = routePath === '/about'
  const isStartingSection = routePath === '/starting-locations' || routePath.startsWith('/starting-locations/')
  const isStartingLocations = routePath === '/starting-locations'
  /** Empty = start map. [region] = level 2. [region, sub] = level 3. */
  const mapPath = useMemo(() => {
    if (!regionId) return []
    if (!locationId) return [regionId]
    return [regionId, locationId]
  }, [regionId, locationId])

  useEffect(() => {
    if (lastWrittenSearchRef.current === location.search) {
      lastWrittenSearchRef.current = null
      return
    }
    const parsed = drawingFromSearch(location.search)
    setDrawing(parsed.drawing)
    setDrawingError(parsed.error)
    const sharedView = drawingViewFromSearch(location.search)
    setCameraToRestore(sharedView)
    if (!sharedView) {
      setZoom(1)
      setPan({ x: 0, y: 0 })
    }
    setDrawingTool('pan')
    setMapType(pickValidMapType(new URLSearchParams(location.search).get('mapType') ?? readMapTypeFromCookie()))
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!searchParams.has('mapType')) writeMapTypeToCookie(mapType)
  }, [mapType, searchParams])

  useEffect(() => {
    if (drawingTool !== 'pin') return
    const cancelInteraction = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setDrawingTool('pan')
      setPlacementPreview(null)
    }
    window.addEventListener('keydown', cancelInteraction)
    return () => window.removeEventListener('keydown', cancelInteraction)
  }, [drawingTool])

  const replaceSearchParams = (params: URLSearchParams) => {
    const query = params.toString()
    const search = query ? `?${query}` : ''
    if (search === location.search) return
    lastWrittenSearchRef.current = search
    navigate(`${location.pathname}${search}${location.hash}`, { replace: true })
  }

  const readCurrentMapView = (): DrawingView | null => {
    const viewerRect = activeViewerRef.current?.getBoundingClientRect()
    const imageRect = activeImageRef.current?.getBoundingClientRect()
    if (!viewerRect || !imageRect || viewerRect.width < 1 || viewerRect.height < 1 || imageRect.width < 1 || imageRect.height < 1) return null
    return {
      version: 2,
      visibleWidth: viewerRect.width / imageRect.width,
      centerX: (viewerRect.left + viewerRect.width / 2 - imageRect.left) / imageRect.width,
      centerY: (viewerRect.top + viewerRect.height / 2 - imageRect.top) / imageRect.height,
    }
  }

  const commitDrawing = (next: MapDrawing, nextMapType = mapType) => {
    const params = new URLSearchParams(location.search)
    params.set('draw', encodeDrawing(next))
    params.set('mapType', nextMapType)
    const view = readCurrentMapView()
    const encodedView = view && encodeDrawingView(view)
    if (encodedView) params.set('drawView', encodedView)
    if (!drawingUrlFits(`${location.pathname}`, params)) {
      setDrawingError('too-long')
      return false
    }
    setDrawing(next)
    setDrawingError(null)
    replaceSearchParams(params)
    return true
  }

  const changeMapType = (nextMapType: string) => {
    mapChangeCameraRef.current = readCurrentMapView()
    if (searchParams.has('draw')) {
      if (!commitDrawing(drawing, pickValidMapType(nextMapType))) return
    } else if (searchParams.has('mapType')) {
      const params = new URLSearchParams(location.search)
      params.set('mapType', pickValidMapType(nextMapType))
      replaceSearchParams(params)
    }
    setMapType(pickValidMapType(nextMapType))
  }

  const addDrawingPin = (clientX: number, clientY: number) => {
    const image = activeImageRef.current
    if (!image || !image.naturalWidth || drawing.pins.length >= MAX_DRAWING_PINS) {
      setDrawingError(drawing.pins.length >= MAX_DRAWING_PINS ? 'pin-limit' : null)
      return
    }
    const rect = image.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return
    const pin: DrawingPin = {
      id: Math.max(0, ...drawing.pins.map(item => item.id)) + 1,
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
      label: '',
    }
    if (commitDrawing({ ...drawing, pins: [...drawing.pins, pin] })) {
      setDrawingTool('pan')
      setPlacementPreview(null)
    }
  }

  const handlePinClick = (pin: DrawingPin, event: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressPinClickRef.current) {
      suppressPinClickRef.current = false
      return
    }
    if (drawingTool === 'pin') {
      if (event.detail === 0) {
        const image = activeImageRef.current
        const rect = image?.getBoundingClientRect()
        if (rect) addDrawingPin(rect.left + pin.x * rect.width, rect.top + pin.y * rect.height)
      } else addDrawingPin(event.clientX, event.clientY)
      return
    }
  }

  const reorderDrawingPins = (fromId: number, toId: number) => {
    if (fromId === toId) return
    const fromIndex = drawing.pins.findIndex(pin => pin.id === fromId)
    const toIndex = drawing.pins.findIndex(pin => pin.id === toId)
    if (fromIndex < 0 || toIndex < 0) return
    const reordered = [...drawing.pins]
    const [moved] = reordered.splice(fromIndex, 1)
    if (!moved) return
    reordered.splice(toIndex, 0, moved)
    const idMap = new Map(reordered.map((pin, index) => [pin.id, index + 1]))
    const pins = reordered.map((pin, index) => ({ ...pin, id: index + 1 }))
    const connections = drawing.connections.map(([a, b]) => [idMap.get(a)!, idMap.get(b)!] as [number, number])
    commitDrawing({ pins, connections })
  }

  const onPinPointerDown = (event: React.PointerEvent<HTMLButtonElement>, pin: DrawingPin) => {
    event.stopPropagation()
    if (drawingTool === 'pin') return
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Synthetic events may not support capture. */ }
    pinDragRef.current = { id: pin.id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false }
    pinDragPositionRef.current = { x: pin.x, y: pin.y }
  }

  const onPinPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    const drag = pinDragRef.current
    const image = activeImageRef.current
    if (!drag || drag.pointerId !== event.pointerId) {
      if (drawingTool === 'pin') updatePlacementPreview(event.clientX, event.clientY)
      return
    }
    if (!image) return
    const rect = image.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4) drag.moved = true
    const position = {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    }
    pinDragPositionRef.current = position
    setPinDragPreview({ id: drag.id, ...position })
  }

  const onPinPointerUp = (event: React.PointerEvent<HTMLButtonElement>, cancelled = false) => {
    event.stopPropagation()
    const drag = pinDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    pinDragRef.current = null
    const position = pinDragPositionRef.current
    pinDragPositionRef.current = null
    setPinDragPreview(null)
    if (!cancelled && drag.moved && position) {
      suppressPinClickRef.current = true
      const pins = drawing.pins.map(pin => pin.id === drag.id ? { ...pin, ...position } : pin)
      commitDrawing({ ...drawing, pins })
      window.setTimeout(() => { suppressPinClickRef.current = false }, 0)
    }
  }

  const updatePinLabel = (pinId: number, label: string) => {
    const pins = drawing.pins.map(pin => pin.id === pinId ? { ...pin, label: label.slice(0, MAX_PIN_LABEL_LENGTH) } : pin)
    commitDrawing({ ...drawing, pins })
  }

  const updatePlacementPreview = (clientX: number, clientY: number) => {
    const rect = activeImageRef.current?.getBoundingClientRect()
    if (!rect || rect.width < 1 || rect.height < 1 || clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      setPlacementPreview(null)
      return
    }
    setPlacementPreview({ x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height })
  }

  const removeDrawingPin = (pinId: number) => {
    const remaining = drawing.pins.filter(pin => pin.id !== pinId)
    const idMap = new Map(remaining.map((pin, index) => [pin.id, index + 1]))
    const pins = remaining.map((pin, index) => ({ ...pin, id: index + 1 }))
    const connections = drawing.connections
      .filter(([a, b]) => a !== pinId && b !== pinId)
      .map(([a, b]) => [idMap.get(a)!, idMap.get(b)!] as [number, number])
    commitDrawing({ pins, connections })
  }

  const clearDrawing = () => {
    const params = new URLSearchParams(location.search)
    params.delete('draw')
    params.delete('drawView')
    params.delete('mapType')
    replaceSearchParams(params)
    setDrawing({ pins: [], connections: [] })
    setDrawingError(null)
    setDrawingTool('pan')
    setPlacementPreview(null)
  }
  const regionPlaceNames = mapPath[0] ? REGION_PLACE_NAMES[mapPath[0]] ?? [] : []
  const showPlaceGuide = mapPath.length === 1 && (locale === 'en'
    ? regionPlaceNames.length > 0
    : regionPlaceNames.some((entry) => localizedNameValue(entry.english, locale)))

  const sectionRoot = href(isStartingSection ? '/starting-locations' : '/maps')
  const startingModeForRegion = (id: string, modeOverride?: string) =>
    modeOverride ?? (id === 'pleasant-valley' ? 'misery' : 'interloper')
  const toRegion = (id: string, modeOverride?: string) =>
    isStartingSection
      ? `${sectionRoot}/${startingModeForRegion(id, modeOverride)}/${encodeURIComponent(id)}`
      : `${sectionRoot}/region/${encodeURIComponent(id)}`
  const toLocation = (rid: string, lid: string) =>
    isStartingSection
      ? `${sectionRoot}/${startingModeForRegion(rid, modeId)}/${encodeURIComponent(rid)}/${encodeURIComponent(lid)}`
      : `${sectionRoot}/region/${encodeURIComponent(rid)}/${encodeURIComponent(lid)}`

  const inViewer = mapPath.length > 0
  const activeViewerRef = inViewer ? viewerRef : startViewerRef
  const activeImageRef = inViewer ? viewerImgRef : startImgRef
  const maxZoom = 15

  const base = import.meta.env.BASE_URL
  const startMapSrc = `${base}assets/img/homemap.webp`

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`${base}assets/js/maps.json`)
        if (!res.ok) throw new Error(`maps.json HTTP ${res.status}`)
        const json = (await res.json()) as MapsData
        if (!cancelled) {
          setMaps(json)
          setCatalogStatus('ready')
        }
      } catch (e) {
        console.error(e)
        if (!cancelled) {
          setMaps(null)
          setCatalogStatus('error')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [base])

  const selectedMapUrl = useMemo(() => {
    if (!maps) return null
    const url = resolveMapUrl(maps, mapPath, mapType)
    return url ? resolveMapAssetUrl(url, base) : null
  }, [maps, mapPath, mapType, base])

  useLayoutEffect(() => {
    if (isAbout) return
    const viewer = inViewer ? viewerRef.current : startViewerRef.current
    if (!viewer) return
    const updateSize = () => {
      const rect = viewer.getBoundingClientRect()
      setViewerViewportSize({ width: rect.width, height: rect.height })
    }
    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(viewer)
    return () => observer.disconnect()
  }, [inViewer, isAbout, selectedMapUrl])

  const mobileViewerImageWidth = useMemo(() => {
    if (!narrow || !viewerImageSize.width || !viewerImageSize.height) return null
    if (!viewerViewportSize.width || !viewerViewportSize.height) return null
    const fitWidth = Math.min(
      viewerImageSize.width,
      viewerViewportSize.width,
      viewerViewportSize.height * (viewerImageSize.width / viewerImageSize.height),
    )
    return fitWidth * zoom
  }, [narrow, viewerImageSize, viewerViewportSize, zoom])

  const mobileStartMapWidth = useMemo(() => {
    if (!narrow || !startMapNaturalSize) return null
    if (!viewerViewportSize.width || !viewerViewportSize.height) return null
    const fitWidth = Math.min(
      startMapNaturalSize.w,
      viewerViewportSize.width,
      viewerViewportSize.height * (startMapNaturalSize.w / startMapNaturalSize.h),
    )
    return fitWidth * zoom
  }, [narrow, startMapNaturalSize, viewerViewportSize, zoom])

  useLayoutEffect(() => {
    if (!cameraToRestore || isAbout || isStartingLocations || (isStartingSection && inViewer)) return
    if (!viewerViewportSize.width || !viewerViewportSize.height) return
    const viewer = activeViewerRef.current
    const image = activeImageRef.current
    if (!viewer || !image?.naturalWidth) return
    const viewerRect = viewer.getBoundingClientRect()
    const imageRect = image.getBoundingClientRect()
    if (viewerRect.width < 1 || viewerRect.height < 1 || imageRect.width < 1 || imageRect.height < 1) return
    const fitImageWidth = imageRect.width / zoom
    const requestedZoom = viewerRect.width / (cameraToRestore.visibleWidth * fitImageWidth)
    const targetZoom = Math.max(0.5, Math.min(maxZoom, requestedZoom))
    if (Math.abs(zoom - targetZoom) > 0.0005) {
      setZoom(targetZoom)
      return
    }
    const centerX = viewerRect.left + viewerRect.width / 2
    const centerY = viewerRect.top + viewerRect.height / 2
    const errorX = centerX - (imageRect.left + cameraToRestore.centerX * imageRect.width)
    const errorY = centerY - (imageRect.top + cameraToRestore.centerY * imageRect.height)
    setPan(current => ({ x: current.x + errorX, y: current.y + errorY }))
    setCameraToRestore(null)
  }, [cameraToRestore, inViewer, isAbout, isStartingLocations, isStartingSection, selectedMapUrl, startMapNaturalSize, viewerImageSize, viewerViewportSize, zoom])

  // Reset pan/zoom when switching maps or map type.
  useEffect(() => {
    zoomFocusRef.current = null
    // On initial load, selectedMapUrl becomes available after the map catalog
    // loads. Keep the camera from the URL so this loading transition cannot
    // overwrite the view that the restore layout effect just applied.
    if (!cameraToRestore) {
      setZoom(1)
      setPan({ x: 0, y: 0 })
    }
    setDragging(false)
    setViewerImageSize({ width: 0, height: 0 })
    setImageStatus(selectedMapUrl ? 'loading' : 'ready')
    setImageRetry(0)
    if (mapChangeCameraRef.current) {
      setCameraToRestore(mapChangeCameraRef.current)
      mapChangeCameraRef.current = null
    }
  }, [selectedMapUrl])

  const fitMap = () => {
    setShowViewerHint(false)
    zoomFocusRef.current = null
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  const zoomFromViewerCenter = (factor: number) => {
    setShowViewerHint(false)
    const viewer = inViewer ? viewerRef.current : startViewerRef.current
    const img = inViewer ? viewerImgRef.current : startImgRef.current
    if (!viewer || !img) return
    const viewerRect = viewer.getBoundingClientRect()
    const imageRect = img.getBoundingClientRect()
    if (imageRect.width < 1 || imageRect.height < 1) return
    const clientX = viewerRect.left + viewerRect.width / 2
    const clientY = viewerRect.top + viewerRect.height / 2
    const next = Math.min(maxZoom, Math.max(0.5, zoom * factor))
    if (Math.abs(next - zoom) < 1e-5) return
    zoomFocusRef.current = {
      u: (clientX - imageRect.left) / imageRect.width,
      v: (clientY - imageRect.top) / imageRect.height,
      clientX,
      clientY,
    }
    setZoom(next)
  }

  const onViewerKeyDown = (event: React.KeyboardEvent) => {
    if (event.target === event.currentTarget && drawingTool === 'pin' && (event.key === 'Enter' || event.key === ' ')) {
      const viewer = activeViewerRef.current
      if (viewer) addDrawingPin(viewer.getBoundingClientRect().left + viewer.clientWidth / 2, viewer.getBoundingClientRect().top + viewer.clientHeight / 2)
      event.preventDefault()
      return
    }
    const panStep = event.shiftKey ? 120 : 48
    if (event.key === '+' || event.key === '=') zoomFromViewerCenter(1.25)
    else if (event.key === '-' || event.key === '_') zoomFromViewerCenter(0.8)
    else if (event.key === '0' || event.key === 'Home') fitMap()
    else if (event.key === 'ArrowLeft') setPan((current) => ({ ...current, x: current.x + panStep }))
    else if (event.key === 'ArrowRight') setPan((current) => ({ ...current, x: current.x - panStep }))
    else if (event.key === 'ArrowUp') setPan((current) => ({ ...current, y: current.y + panStep }))
    else if (event.key === 'ArrowDown') setPan((current) => ({ ...current, y: current.y - panStep }))
    else return
    setShowViewerHint(false)
    event.preventDefault()
  }

  /** Keep the image point under the mouse or pinch midpoint fixed while its rendered size changes. */
  useLayoutEffect(() => {
    const pending = zoomFocusRef.current
    if (!pending) return
    zoomFocusRef.current = null
    const img = inViewer ? viewerImgRef.current : startImgRef.current
    if (!img) return
    const r1 = img.getBoundingClientRect()
    if (r1.width < 1 || r1.height < 1) return
    const { u, v, clientX, clientY } = pending
    const errX = clientX - (r1.left + u * r1.width)
    const errY = clientY - (r1.top + v * r1.height)
    setPan((p) => ({ x: p.x + errX, y: p.y + errY }))
  }, [zoom, inViewer])

  const applyWheelZoomToCursor = (e: WheelEvent) => {
    setShowViewerHint(false)
    const img = (e.currentTarget as HTMLElement | null)?.querySelector('img') as HTMLImageElement | null
    if (!img) return
    const r0 = img.getBoundingClientRect()
    if (r0.width < 1 || r0.height < 1) return

    const u = Math.min(1, Math.max(0, (e.clientX - r0.left) / r0.width))
    const v = Math.min(1, Math.max(0, (e.clientY - r0.top) / r0.height))

    const z0 = zoom
    let dy = e.deltaY
    if (e.deltaMode === 1) dy *= 16
    if (e.deltaMode === 2) dy *= 800
    // Exponential step: many small trackpad events accumulate smoothly; large mouse steps still feel continuous.
    const z1 = Math.min(maxZoom, Math.max(0.5, z0 * Math.exp(-dy * 0.0011)))
    if (Math.abs(z1 - z0) < 1e-5) return

    zoomFocusRef.current = { u, v, clientX: e.clientX, clientY: e.clientY }
    setZoom(z1)
  }

  const applyWheelZoomRef = useRef(applyWheelZoomToCursor)
  applyWheelZoomRef.current = applyWheelZoomToCursor

  // React’s onWheel is passive, so preventDefault() fails and the browser logs errors. Real listener
  // (non-passive) is required to take over scrolling for zoom.
  useEffect(() => {
    const el = inViewer ? viewerRef.current : startViewerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      applyWheelZoomRef.current(e)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel)
    }
  }, [inViewer, selectedMapUrl, mapPath])

  useEffect(() => {
    const paramsAtRender = new URLSearchParams(location.search)
    const drawingIsShareable = drawing.pins.length > 0 || drawingTool === 'pin' || paramsAtRender.has('draw')
    if (!drawingIsShareable || cameraToRestore || isAbout || isStartingLocations || (isStartingSection && inViewer)) return
    const timer = window.setTimeout(() => {
      const view = readCurrentMapView()
      const encodedView = view && encodeDrawingView(view)
      if (!encodedView) return
      const params = new URLSearchParams(location.search)
      if (params.get('drawView') === encodedView) return
      params.set('drawView', encodedView)
      if (!drawingUrlFits(location.pathname, params)) {
        setDrawingError('too-long')
        return
      }
      replaceSearchParams(params)
    }, 180)
    return () => window.clearTimeout(timer)
  }, [cameraToRestore, drawing.pins.length, drawingTool, inViewer, isAbout, isStartingLocations, isStartingSection, location.hash, location.pathname, location.search, pan, startMapNaturalSize, viewerImageSize, viewerViewportSize, zoom])

  // Pointer-based drag/pinch.
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchRef = useRef<{
    dist: number
    zoom: number
    u: number
    v: number
  } | null>(null)
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const hadTwoPointGestureRef = useRef(false)

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    setShowViewerHint(false)
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      // Synthetic assistive/test events may not have an active native pointer to capture.
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointersRef.current.size === 1) {
      dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
      setDragging(drawingTool === 'pan')
    } else if (pointersRef.current.size === 2) {
      hadTwoPointGestureRef.current = true
      const pts = Array.from(pointersRef.current.values())
      const dx = pts[0].x - pts[1].x
      const dy = pts[0].y - pts[1].y
      const midpointX = (pts[0].x + pts[1].x) / 2
      const midpointY = (pts[0].y + pts[1].y) / 2
      const img = inViewer ? viewerImgRef.current : startImgRef.current
      const rect = img?.getBoundingClientRect()
      pinchRef.current = {
        dist: Math.hypot(dx, dy),
        zoom,
        u: rect && rect.width >= 1 ? (midpointX - rect.left) / rect.width : 0.5,
        v: rect && rect.height >= 1 ? (midpointY - rect.top) / rect.height : 0.5,
      }
      dragStartRef.current = null
      setDragging(false)
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) {
      if (drawingTool === 'pin') updatePlacementPreview(e.clientX, e.clientY)
      return
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointersRef.current.size === 1) {
      if (drawingTool !== 'pan') return
      const start = dragStartRef.current
      if (!start) return
      const dx = e.clientX - start.x
      const dy = e.clientY - start.y
      setPan({ x: start.panX + dx, y: start.panY + dy })
      return
    }

    if (pointersRef.current.size === 2) {
      const pinch = pinchRef.current
      if (!pinch) return
      const pts = Array.from(pointersRef.current.values())
      const dx = pts[0].x - pts[1].x
      const dy = pts[0].y - pts[1].y
      const dist = Math.hypot(dx, dy)
      const ratio = dist / pinch.dist
      const next = Math.min(Math.max(pinch.zoom * ratio, 0.5), maxZoom)
      if (Math.abs(next - zoom) < 1e-5) return

      const midpointX = (pts[0].x + pts[1].x) / 2
      const midpointY = (pts[0].y + pts[1].y) / 2
      zoomFocusRef.current = {
        u: pinch.u,
        v: pinch.v,
        clientX: midpointX,
        clientY: midpointY,
      }
      setZoom(next)
    }
  }

  const onPointerUpOrCancel = (e: React.PointerEvent, cancelled = false) => {
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size < 2) {
      pinchRef.current = null
      const remaining = Array.from(pointersRef.current.values())[0]
      if (remaining) {
        dragStartRef.current = {
          x: remaining.x,
          y: remaining.y,
          panX: pan.x,
          panY: pan.y,
        }
        setDragging(true)
      }
    }
    if (pointersRef.current.size === 0) {
      if (!cancelled && drawingTool === 'pin' && dragStartRef.current && !hadTwoPointGestureRef.current) {
        const d = dragStartRef.current
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) addDrawingPin(e.clientX, e.clientY)
      }
      if (
        drawingTool === 'pan' &&
        !isDev &&
        !inViewer &&
        dragStartRef.current &&
        !hadTwoPointGestureRef.current
      ) {
        const d = dragStartRef.current
        const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y)
        if (dist < 10) {
          const img = startImgRef.current
          if (img?.naturalWidth) {
            const p = clientToNatural(e.clientX, e.clientY, img)
            const hit = areaAtNaturalPoint(p.x, p.y)
            if (hit) {
              const pth = hit.path
              if (pth.length === 1) {
                navigate(toRegion(pth[0]!))
              } else {
                navigate(toLocation(pth[0]!, pth[1]!))
              }
            }
          }
        }
      }
      hadTwoPointGestureRef.current = false
      dragStartRef.current = null
      setDragging(false)
    }
  }

  const viewerTitle = useMemo(() => titleForMapPath(maps, mapPath), [maps, mapPath])
  const drawingPositions = useMemo<DrawingPositions>(() => {
    const displayPins = drawing.pins.map(pin => pinDragPreview?.id === pin.id ? { ...pin, ...pinDragPreview } : pin)
    return {
      pins: new Map(displayPins.map(pin => [pin.id, { x: pin.x, y: pin.y }])),
      preview: placementPreview,
    }
  }, [drawing, pinDragPreview, placementPreview])

  const menuRegionTitle = isAbout
    ? 'About & credits'
      : isStartingLocations
        ? 'Starting locations'
      : inViewer
        ? viewerTitle
        : 'Maps'

  useEffect(() => {
    // Keep the useful generated metadata until the catalog has loaded.
    if (inViewer && !maps) return
    const region = maps && mapPath[0] ? getRegionNode(maps, mapPath[0]) : undefined
    const node = mapPath[1] ? region?.locations?.[mapPath[1]] : region
    const { title, description } = pageMetadata({
      pageType: isAbout ? 'about' : isStartingLocations ? 'starting-locations'
        : isStartingSection && inViewer ? 'starting-region' : inViewer ? 'map' : 'home',
      title: viewerTitle,
      parentTitle: mapPath[1] ? region?.title : undefined,
      modeId,
      images: node?.map,
      locale,
    })
    const url = `${window.location.origin}${base.replace(/\/$/, '')}${localizedPath(canonicalPath(routePath), locale)}`
    document.title = title
    document.documentElement.lang = locale
    const origin = `${window.location.origin}${base.replace(/\/$/, '')}`
    for (const { id: language, prefix } of [...locales, { id: 'x-default', prefix: '' }]) {
      let alternate = document.querySelector<HTMLLinkElement>(`link[hreflang="${language}"]`)
      if (!alternate) {
        alternate = document.createElement('link')
        alternate.rel = 'alternate'
        alternate.hreflang = language
        document.head.append(alternate)
      }
      alternate.href = `${origin}${prefix}${canonicalPath(routePath)}`
    }
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.append(canonical)
    }
    canonical.href = url
    for (const [attribute, key, content] of [
      ['name', 'description', description],
      ['property', 'og:title', title],
      ['property', 'og:description', description],
      ['property', 'og:url', url],
      ['property', 'og:locale', localeInfo(locale).ogLocale],
    ]) {
      let meta = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
      if (!meta) {
        meta = document.createElement('meta')
        meta.setAttribute(attribute, key)
        document.head.append(meta)
      }
      meta.content = content
    }
  }, [locale, base, inViewer, isAbout, isStartingLocations, isStartingSection, maps, mapPath, modeId, routePath, viewerTitle])

  const mapControls = (
    <div className="tldViewerControls" aria-label={t("Map zoom controls")}>
      <button type="button" onClick={() => zoomFromViewerCenter(0.8)} aria-label={t("Zoom out")}>
        −
      </button>
      <output aria-live="polite" aria-label={t("Zoom level")}>{Math.round(zoom * 100)}%</output>
      <button type="button" onClick={() => zoomFromViewerCenter(1.25)} aria-label={t("Zoom in")}>
        +
      </button>
      <button type="button" onClick={fitMap}>{t("Fit")}</button>
    </div>
  )

  const pinsPanelContents = (
    <>
      <div className="tldPinsPanel__heading">
        <strong>{t('Pins')}</strong>
        <button type="button" title={t('Close pins')} aria-label={t('Close pins')} onClick={() => setPinsPanelOpen(false)}>×</button>
      </div>
      {drawingError && <p className="tldPinsPanel__status" role="status">{t(drawingError === 'too-long' ? 'Drawing link is too long' : drawingError === 'pin-limit' ? 'Pin limit reached' : 'Drawing link could not be read')}</p>}
      {drawing.pins.length === 0 ? <p className="tldPinsPanel__empty">{t('No pins yet')}</p> : (
      <ol className="tldPinsPanel__list">
        {drawing.pins.map((pin, index) => {
          const nextPin = drawing.pins[index + 1]
          const fromLabel = `${index + 1}${pin.label.trim() ? ` (${pin.label.trim()})` : ''}`
          const toLabel = `${index + 2}${nextPin?.label.trim() ? ` (${nextPin.label.trim()})` : ''}`
          const connected = Boolean(nextPin && drawing.connections.some(([a, b]) => (a === pin.id && b === nextPin.id) || (a === nextPin.id && b === pin.id)))
          const tooltip = nextPin
            ? connected
              ? t('Disconnect pin {from} from {to}', { from: fromLabel, to: toLabel })
              : t('Connect pin {from} to {to}', { from: fromLabel, to: toLabel })
            : t('No next pin')
          return (
          <li key={pin.id}>
            <span className="tldPinsPanel__number">{index + 1}.</span>
            <input
              className="tldPinsPanel__label"
              type="text"
              value={pin.label}
              maxLength={MAX_PIN_LABEL_LENGTH}
              placeholder={t('Pin label')}
              aria-label={t('Pin {number}: {label}', { number: String(index + 1), label: pin.label || t('Unlabeled') })}
              onChange={event => updatePinLabel(pin.id, event.target.value)}
            />
            <button type="button" className="tldPinsPanel__iconButton" title={t('Move pin up')} aria-label={t('Move pin up')} disabled={index === 0} onClick={() => reorderDrawingPins(pin.id, drawing.pins[index - 1]!.id)}>↑</button>
            <button type="button" className="tldPinsPanel__iconButton" title={t('Move pin down')} aria-label={t('Move pin down')} disabled={index === drawing.pins.length - 1} onClick={() => reorderDrawingPins(pin.id, drawing.pins[index + 1]!.id)}>↓</button>
            <button type="button" className="tldPinsPanel__iconButton tldPinsPanel__connect" title={tooltip} aria-label={tooltip} aria-pressed={connected} disabled={!nextPin} onClick={() => {
              const nextPin = drawing.pins[index + 1]
              if (!nextPin) return
              const exists = drawing.connections.some(([a, b]) => (a === pin.id && b === nextPin.id) || (a === nextPin.id && b === pin.id))
              const connections = exists
                ? drawing.connections.filter(([a, b]) => !((a === pin.id && b === nextPin.id) || (a === nextPin.id && b === pin.id)))
                : [...drawing.connections, [pin.id, nextPin.id] as [number, number]]
              commitDrawing({ ...drawing, connections })
            }}>{connected ? '✓' : '↔'}</button>
            <button type="button" className="tldPinsPanel__remove" title={t('Remove pin')} aria-label={t('Remove pin')} onClick={() => removeDrawingPin(pin.id)}>×</button>
          </li>
          )
        })}
      </ol>
      )}
      <div className="tldDrawingToolbar" role="group" aria-label={t('Drawing tools')}>
        <button
          type="button"
          className="tldPinsPanel__add"
          title={t(drawingTool === 'pin' ? 'Click map to place pin' : 'Add pin')}
          aria-pressed={drawingTool === 'pin'}
          onClick={() => {
            const nextTool = drawingTool === 'pin' ? 'pan' : 'pin'
            setDrawingTool(nextTool)
            const image = activeImageRef.current
            const rect = image?.getBoundingClientRect()
            setPlacementPreview(nextTool === 'pin' && rect && rect.width > 0 && rect.height > 0 ? { x: 0.5, y: 0.5 } : null)
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-7.1 7-13a7 7 0 1 0-14 0c0 5.9 7 13 7 13Z" /><circle cx="12" cy="9" r="2.3" /><path d="M12 15v5m-2.5-2.5h5" /></svg>
          <span>{t('Add pin')}</span>
        </button>
        {drawing.pins.length > 0 && <button type="button" className="tldPinsPanel__clear" title={t('Clear drawing')} onClick={clearDrawing}>{t('Clear drawing')}</button>}
      </div>
    </>
  )

  const regions = useMemo(() => {
    if (!maps) return []
    return Object.keys(maps.regions).sort((a, b) => a.localeCompare(b))
  }, [maps])

  const transitions = useMemo(() => {
    if (!maps) return []
    return Object.keys(maps.transitions).sort((a, b) => a.localeCompare(b))
  }, [maps])

  /** Which region/transition groups are expanded in the sidebar (sub-maps visible). Default: collapsed. */
  const [openMenuGroups, setOpenMenuGroups] = useState<Set<string>>(() => readOpenMenuGroupsFromCookie())

  useEffect(() => {
    writeMenuCollapsedToCookie(menuCollapsed)
  }, [menuCollapsed])

  useEffect(() => {
    writeMenuWidthToCookie(menuWidth)
  }, [menuWidth])

  useEffect(() => {
    const updateMenuLimit = () => {
      const maximum = desktopMenuMaxWidth()
      setMenuMaxWidth(maximum)
      setMenuWidth((width) => Math.min(maximum, Math.max(MIN_MENU_WIDTH, width)))
    }
    window.addEventListener('resize', updateMenuLimit)
    updateMenuLimit()
    return () => window.removeEventListener('resize', updateMenuLimit)
  }, [])

  const effectiveMenuCollapsed = !narrow && menuCollapsed

  useEffect(() => {
    if (!narrow) setDrawerOpen(false)
  }, [narrow])

  useEffect(() => {
    if (narrow) setDrawerOpen(false)
  }, [location.pathname, narrow])

  useEffect(() => {
    if (!narrow || !drawerOpen) {
      if (drawerWasOpenRef.current) menuButtonRef.current?.focus()
      drawerWasOpenRef.current = false
      return
    }
    drawerWasOpenRef.current = true
    const drawer = menuRef.current
    if (!drawer) return
    const focusableSelector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const getFocusable = () => Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector))
    getFocusable()[0]?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setDrawerOpen(false)
        return
      }
      const focusable = getFocusable()
      if (event.key !== 'Tab' || focusable.length === 0) return
      const first = focusable[0]!
      const last = focusable[focusable.length - 1]!
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [narrow, drawerOpen])

  useEffect(() => {
    writeOpenMenuGroupsToCookie(openMenuGroups)
  }, [openMenuGroups])

  // When viewing /region/:id or a sub-map URL, open the parent row if it has sub-maps.
  useEffect(() => {
    if (!maps || !mapPath[0]) return
    if (mapPath.length !== 1 && mapPath.length !== 2) return
    if (sortedLocationKeys(maps, mapPath[0]).length + sortedShortcutKeys(maps, mapPath[0]).length === 0) return
    setOpenMenuGroups((prev) => {
      // Keep only the current route's parent group expanded across navigation.
      const next = new Set<string>()
      if (prev.has(mapPath[0]!) && prev.size === 1) return prev
      next.add(mapPath[0]!)
      return next
    })
  }, [maps, mapPath])

  useEffect(() => {
    if (!maps || !mapPath[0] || (narrow && !drawerOpen)) return
    const frame = window.requestAnimationFrame(() => {
      const activeItem = menuRef.current?.querySelector<HTMLElement>('.tldMenu__item.active')
      activeItem?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [maps, mapPath, narrow, drawerOpen, openMenuGroups])

  const toggleMenuGroup = (id: string) => {
    setOpenMenuGroups((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const regionIdsWithSubmaps = useMemo(() => {
    if (!maps) return [] as string[]
    return regions.filter((r) => sortedLocationKeys(maps, r).length + sortedShortcutKeys(maps, r).length > 0)
  }, [maps, regions])

  const transitionIdsWithSubmaps = useMemo(() => {
    if (!maps) return [] as string[]
    return transitions.filter((t) => sortedLocationKeys(maps, t).length + sortedShortcutKeys(maps, t).length > 0)
  }, [maps, transitions])

  const allRegionSubmapsOpen = useMemo(
    () => regionIdsWithSubmaps.length > 0 && regionIdsWithSubmaps.every((r) => openMenuGroups.has(r)),
    [regionIdsWithSubmaps, openMenuGroups],
  )

  const allTransitionSubmapsOpen = useMemo(
    () => transitionIdsWithSubmaps.length > 0 && transitionIdsWithSubmaps.every((t) => openMenuGroups.has(t)),
    [transitionIdsWithSubmaps, openMenuGroups],
  )

  const toggleAllRegionSubmaps = () => {
    if (!maps) return
    setOpenMenuGroups((prev) => {
      const next = new Set(prev)
      if (regionIdsWithSubmaps.length === 0) return prev
      const all = regionIdsWithSubmaps.every((r) => next.has(r))
      for (const r of regionIdsWithSubmaps) {
        if (all) next.delete(r)
        else next.add(r)
      }
      return next
    })
  }

  const toggleAllTransitionSubmaps = () => {
    if (!maps) return
    setOpenMenuGroups((prev) => {
      const next = new Set(prev)
      if (transitionIdsWithSubmaps.length === 0) return prev
      const all = transitionIdsWithSubmaps.every((t) => next.has(t))
      for (const t of transitionIdsWithSubmaps) {
        if (all) next.delete(t)
        else next.add(t)
      }
      return next
    })
  }

  const renderMapNavGroup = (id: string) => {
    if (!maps) return null
    const locIds = sortedLocationKeys(maps, id)
    const shortcutIds = sortedShortcutKeys(maps, id)
    const title = titleForMapPath(maps, [id])
    const isCurrentMap = mapPath[0] === id
    const isCurrentRegion = mapPath.length === 1 && isCurrentMap
    if (locIds.length + shortcutIds.length === 0) {
      return (
        <NavLink
          key={id}
          className={({ isActive }) => (isActive ? 'tldMenu__item active' : 'tldMenu__item')}
          to={toRegion(id)}
        >
          {t(title)}
        </NavLink>
      )
    }
    const expanded = openMenuGroups.has(id)
    const isActiveBranch = mapPath[0] === id && mapPath.length === 2
    const isActiveMapGroup = isCurrentRegion || isActiveBranch
    return (
      <div key={id} className="tldMenu__group">
        <div className={`tldMenu__groupHeader${isActiveMapGroup ? ' tldMenu__groupHeader--branch-active' : ''}`}>
          <NavLink
            className={({ isActive }) =>
              [
                'tldMenu__item',
                'tldMenu__item--grow',
                isActive || isCurrentRegion || isActiveBranch ? 'active' : '',
                isActiveBranch ? 'tldMenu__item--branch' : '',
              ]
                .filter(Boolean)
                .join(' ')
            }
            to={toRegion(id)}
            end
          >
            {t(title)}
          </NavLink>
          <button
            type="button"
            className="tldMenu__chevron"
            onClick={() => toggleMenuGroup(id)}
            aria-expanded={expanded}
            title={t(expanded ? 'Hide sub-maps' : 'Show sub-maps')}
          >
            {expanded ? '▼' : '▶'}
          </button>
        </div>
        {expanded && (
          <div className="tldMenu__sub" role="group" aria-label={`${t(title)} ${t('Sub-maps')}`}>
            {locIds.map((loc) => (
              <NavLink
                key={loc}
                className={({ isActive }) =>
                  [
                    'tldMenu__item',
                    'tldMenu__item--sub',
                    isActive ? 'active' : '',
                    isCurrentMap ? 'tldMenu__item--currentConnection' : '',
                  ].filter(Boolean).join(' ')
                }
                to={toLocation(id, loc)}
              >
                {t(titleForMapPath(maps, [id, loc]))}
              </NavLink>
            ))}
            {shortcutIds.map((shortcut) => (
              <NavLink
                key={`shortcut-${shortcut}`}
                className={() => `tldMenu__item tldMenu__item--sub${isCurrentMap ? ' tldMenu__item--currentConnection' : ''}`}
                to={toRegion(shortcut)}
                onClick={() => {
                  setOpenMenuGroups((prev) => {
                    if (!prev.has(id)) return prev
                    const next = new Set(prev)
                    next.delete(id)
                    return next
                  })
                }}
              >
                {t(titleForMapPath(maps, [shortcut]))}
              </NavLink>
            ))}
          </div>
        )}
      </div>
    )
  }

  const renderStartingRegion = (id: string, modeOverride: string) => {
    if (!maps) return null
    const title = titleForMapPath(maps, [id])
    return (
      <NavLink
        key={id}
        className={({ isActive }) => (isActive ? 'tldMenu__item active' : 'tldMenu__item')}
        to={toRegion(id, modeOverride)}
      >
        {t(title)}
      </NavLink>
    )
  }

  const menu = (
    <aside
      ref={menuRef}
      id="tld-side-nav"
      className={[
        'tldMenu',
        effectiveMenuCollapsed && 'tldMenu--collapsed',
        narrow && drawerOpen && 'tldMenu--drawerOpen',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={t("Navigation")}
      role={narrow ? 'dialog' : undefined}
      aria-modal={narrow ? true : undefined}
      style={!narrow && !effectiveMenuCollapsed ? { width: `${menuWidth}px` } : undefined}
    >
      <div className="tldMenu__header">
        <div className="tldMenu__headerText">
          <div className="tldMenu__regionName">{t(menuRegionTitle)}</div>
        </div>
        <button
          type="button"
          className="tldMenu__toggle"
          onClick={() => {
            if (narrow) setDrawerOpen(false)
            else setMenuCollapsed((v) => !v)
          }}
          aria-pressed={narrow ? undefined : effectiveMenuCollapsed}
          title={t(narrow ? 'Close menu' : effectiveMenuCollapsed ? 'Expand menu' : 'Collapse menu')}
        >
          {narrow ? '×' : effectiveMenuCollapsed ? '»' : '«'}
        </button>
      </div>

      {!isStartingSection && <div className="tldMenu__section">
        <div className="tldMenu__label">{t("Map type")}</div>
        <div className="tldMenu__row">
          {MAP_TYPE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={mapType === option.id ? 'tldMenu__pill active' : 'tldMenu__pill'}
              onClick={() => changeMapType(option.id)}
              aria-pressed={mapType === option.id}
            >
              {t(option.title)}
            </button>
          ))}
        </div>
      </div>}

      {isStartingSection ? (
        STARTING_LOCATION_GROUPS.map((group) => (
          <div className="tldMenu__section" key={t(group.title)}>
            <div className="tldMenu__label">{t(group.title)}</div>
            {group.regions.map((region) => renderStartingRegion(region, group.modeId))}
          </div>
        ))
      ) : (
        <>
      <div className="tldMenu__section">
        <div className="tldMenu__sectionHeader">
          <span className="tldMenu__label" id="tld-menu-label-regions">{t("Region maps")}</span>
          {regionIdsWithSubmaps.length > 0 && (
            <button
              type="button"
              className="tldMenu__sectionToggle"
              onClick={toggleAllRegionSubmaps}
              title={t(allRegionSubmapsOpen
                  ? 'Collapse all sub-maps (every region with locations)'
                  : 'Expand all sub-maps (every region with locations)')}
              aria-label={t(allRegionSubmapsOpen
                  ? 'Collapse all sub-maps for regions with locations'
                  : 'Expand all sub-maps for regions with locations')}
            >
              {allRegionSubmapsOpen ? '▼' : '▶'}
            </button>
          )}
        </div>
        <div id="tld-menu-regions" role="region" aria-labelledby="tld-menu-label-regions">
          {maps && regions.map((r) => renderMapNavGroup(r))}
        </div>
      </div>

      <div className="tldMenu__section">
        <div className="tldMenu__sectionHeader">
          <span className="tldMenu__label" id="tld-menu-label-transitions">{t("Transition maps")}</span>
          {transitionIdsWithSubmaps.length > 0 && (
            <button
              type="button"
              className="tldMenu__sectionToggle"
              onClick={toggleAllTransitionSubmaps}
              title={t(allTransitionSubmapsOpen
                  ? 'Collapse all sub-maps (every transition with locations)'
                  : 'Expand all sub-maps (every transition with locations)')}
              aria-label={t(allTransitionSubmapsOpen
                  ? 'Collapse all sub-maps for transitions with locations'
                  : 'Expand all sub-maps for transitions with locations')}
            >
              {allTransitionSubmapsOpen ? '▼' : '▶'}
            </button>
          )}
        </div>
        <div id="tld-menu-transitions" role="region" aria-labelledby="tld-menu-label-transitions">
          {maps && transitions.map((t) => renderMapNavGroup(t))}
        </div>
      </div>
        </>
      )}

      <div className="tldMenu__section tldMenu__section--about">
        <NavLink className="tldMenu__item" to={href('/about')}>{t("About & credits")}</NavLink>
        <a className="tldMenu__item" href={`${import.meta.env.BASE_URL}sitemap.html`}>Sitemap</a>
      </div>
      {!narrow && !effectiveMenuCollapsed && (
        <div
          className="tldMenu__resizeHandle"
          role="separator"
          aria-label={t("Resize navigation panel")}
          aria-orientation="vertical"
          aria-valuemin={MIN_MENU_WIDTH}
          aria-valuemax={menuMaxWidth}
          aria-valuenow={menuWidth}
          tabIndex={0}
          onPointerDown={(event) => {
            menuResizeRef.current = { startX: event.clientX, startWidth: menuWidth }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => {
            const resize = menuResizeRef.current
            if (!resize) return
            setMenuWidth(
              Math.min(menuMaxWidth, Math.max(MIN_MENU_WIDTH, resize.startWidth + event.clientX - resize.startX)),
            )
          }}
          onPointerUp={(event) => {
            menuResizeRef.current = null
            event.currentTarget.releasePointerCapture(event.pointerId)
          }}
          onPointerCancel={() => {
            menuResizeRef.current = null
          }}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            const direction = event.key === 'ArrowRight' ? 1 : -1
            setMenuWidth((width) =>
              Math.min(menuMaxWidth, Math.max(MIN_MENU_WIDTH, width + direction * (event.shiftKey ? 40 : 10))),
            )
          }}
        />
      )}
    </aside>)

  const mapTopBar = narrow ? (<div className="tldMapBar" role="navigation" aria-label={t("Map toolbar")}>
      <button
        ref={menuButtonRef}
        type="button"
        className="tldMapBar__menuBtn"
        onClick={() => setDrawerOpen(true)}
        aria-expanded={drawerOpen}
        aria-controls="tld-side-nav"
        title={t("Open navigation menu")}
      >
        <span className="tldMapBar__hamburger" aria-hidden />
        <span className="tld-sr-only">{t("Open navigation menu")}</span>
      </button>
      <div className="tldMapBar__title" title={t(menuRegionTitle)}>
        {t(menuRegionTitle)}
      </div>
    </div>) : null

  const navBackdrop =
    narrow && drawerOpen ? (<button
        type="button"
        className="tldMenu__backdrop"
        onClick={() => setDrawerOpen(false)}
        aria-label={t("Close navigation menu")}
      />) : null

  const topLevelBar = (<header className="tldTopBar">
      <NavLink className="tldTopBar__brand" to={href('/maps')}>{t("Unofficial Long Dark Maps")}</NavLink>
      <nav className="tldTopBar__nav" aria-label={t("Top-level navigation")}>
        <NavLink
          end
          className={({ isActive }) => (isActive || (inViewer && !isStartingSection) ? 'tldTopBar__maps active' : 'tldTopBar__maps')}
          to={href('/maps')}
        >{t("Maps")}</NavLink>
        <NavLink className={({ isActive }) => (isActive ? 'active' : '')} to={href('/starting-locations')}>{t("Starting locations")}</NavLink>
        <LanguageMenu />
      </nav>
    </header>
  )

  if (isAbout) {
    return (
      <main className={['tldLayout', narrow && 'tldLayout--narrow'].filter(Boolean).join(' ')}>
        {topLevelBar}
        {(!narrow || drawerOpen) && menu}
        {navBackdrop}
        <div className="tldMain" aria-hidden={narrow && drawerOpen ? true : undefined}>
          {mapTopBar}
          <AboutPage />
        </div>
      </main>
    )
  }

  if (isStartingLocations) {
    return (
      <main className={['tldLayout', narrow && 'tldLayout--narrow'].filter(Boolean).join(' ')}>
        {topLevelBar}
        {(!narrow || drawerOpen) && menu}
        {navBackdrop}
        <div className="tldMain" aria-hidden={narrow && drawerOpen ? true : undefined}>
          {mapTopBar}
          <StartingLocationsPage />
        </div>
      </main>
    )
  }

  if (isStartingSection && inViewer) {
    return (
      <main className={['tldLayout', narrow && 'tldLayout--narrow'].filter(Boolean).join(' ')}>
        {topLevelBar}
        {(!narrow || drawerOpen) && menu}
        {navBackdrop}
        <div className="tldMain" aria-hidden={narrow && drawerOpen ? true : undefined}>
          {mapTopBar}
          <StartingLocationPlaceholderPage modeId={modeId} regionId={regionId} title={t(viewerTitle)} />
        </div>
      </main>
    )
  }

  if (inViewer) {
    return (
      <main className={['tldLayout', narrow && 'tldLayout--narrow'].filter(Boolean).join(' ')}>
        {topLevelBar}
        {(!narrow || drawerOpen) && menu}
        {navBackdrop}
        <div className="tldMain" aria-hidden={narrow && drawerOpen ? true : undefined}>
          {mapTopBar}
          {locale !== 'en' && <h1 className="tld-sr-only">{t('site.mapHeading', { name: t(viewerTitle) })}</h1>}
          <section className="tld__viewer" aria-label={t("Map viewer")}>
            {selectedMapUrl ? (
              <>
                <div
                  ref={viewerRef}
                  className={[
                    dragging && !isDev ? 'tldViewer tldViewer--dragging' : 'tldViewer',
                    isDev ? 'tldViewer--dev' : '',
                    drawingTool !== 'pan' ? 'tldViewer--drawing' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  tabIndex={0}
                  role="application"
                  aria-label={t('viewer.description', { name: t(viewerTitle) })}
                  onKeyDown={onViewerKeyDown}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUpOrCancel}
                  onPointerCancel={event => onPointerUpOrCancel(event, true)}
                  onPointerLeave={() => { if (drawingTool === 'pin') setPlacementPreview(null) }}
                >
                  <div
                    className="tldMapTransform"
                    style={{
                      width: mobileViewerImageWidth === null ? undefined : `${mobileViewerImageWidth}px`,
                      maxWidth: mobileViewerImageWidth === null ? undefined : 'none',
                      willChange: mobileViewerImageWidth === null ? undefined : 'auto',
                      transform: mobileViewerImageWidth === null
                        ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
                        : `translate(${pan.x}px, ${pan.y}px)`,
                      transformOrigin: 'center center',
                    }}
                  >
                    <img
                      key={`${selectedMapUrl}-${imageRetry}`}
                      ref={viewerImgRef}
                      src={selectedMapUrl}
                      alt={t(viewerTitle)}
                      draggable={false}
                      onLoad={(event) => {
                        setViewerImageSize({
                          width: event.currentTarget.naturalWidth,
                          height: event.currentTarget.naturalHeight,
                        })
                        setImageStatus('ready')
                      }}
                      onError={() => setImageStatus('error')}
                      style={{
                        visibility: imageStatus === 'error' ? 'hidden' : undefined,
                        width: mobileViewerImageWidth === null ? undefined : '100%',
                        maxWidth: mobileViewerImageWidth === null ? undefined : 'none',
                        maxHeight: mobileViewerImageWidth === null ? undefined : 'none',
                        transform: 'none',
                      }}
                    />
                    {drawing.pins.length > 0 || (drawingTool === 'pin' && drawingPositions.preview !== null) ? (
                    <div className="tldDrawingOverlay" aria-label={t('Map drawing')}>
                      <svg className="tldDrawingOverlay__lines" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
                        {drawing.connections.map(([from, to]) => {
                          const a = drawingPositions.pins.get(from)
                          const b = drawingPositions.pins.get(to)
                          return a && b ? <line key={`${from}-${to}`} x1={a.x * 1000} y1={a.y * 1000} x2={b.x * 1000} y2={b.y * 1000} /> : null
                        })}
                      </svg>
                      {drawing.pins.map((pin, index) => {
                        const position = drawingPositions.pins.get(pin.id)
                        if (!position) return null
                        return (
                          <button
                            key={pin.id}
                            type="button"
                            className={`tldDrawingPin${pin.label.trim() ? '' : ' tldDrawingPin--round'}`}
                            style={{ left: `${position.x * 100}%`, top: `${position.y * 100}%` }}
                            aria-label={t('Pin {number}: {label}', { number: String(index + 1), label: pin.label.trim() || t('Unlabeled') })}
                            title={t('Pin {number}: {label}', { number: String(index + 1), label: pin.label.trim() || t('Unlabeled') })}
                            onPointerDown={event => onPinPointerDown(event, pin)}
                            onPointerMove={onPinPointerMove}
                            onPointerUp={onPinPointerUp}
                            onPointerCancel={event => onPinPointerUp(event, true)}
                            onClick={event => { event.stopPropagation(); handlePinClick(pin, event) }}
                          >
                            <span>{index + 1}</span>
                            {pin.label.trim() && <span className="tldDrawingPin__label">{pin.label}</span>}
                          </button>
                        )
                      })}
                      {drawingTool === 'pin' && drawingPositions.preview && (
                        <span className="tldDrawingPin tldDrawingPin--round tldDrawingPin--preview" style={{ left: `${drawingPositions.preview.x * 100}%`, top: `${drawingPositions.preview.y * 100}%` }} aria-hidden="true">+</span>
                      )}
                    </div>
                    ) : null}
                  </div>
                  {isDev && (
                    <LinkRectTool
                      imageRef={viewerImgRef}
                      mapPath={mapPath}
                      mapTitle={t(viewerTitle)}
                      mapType={mapType}
                    />
                  )}
                </div>
                {imageStatus === 'loading' && <p className="tldViewerStatus" role="status">{t("Loading map…")}</p>}
                {imageStatus === 'error' && (
                  <div className="tldViewerStatus tldViewerStatus--error" role="alert">
                    <strong>{t('viewer.failed', { name: t(viewerTitle) })}</strong>
                    <div className="tld__emptyViewer-actions">
                      <button type="button" onClick={() => {
                        setImageStatus('loading')
                        setImageRetry((value) => value + 1)
                      }}>{t("Retry")}</button>
                      <a href={selectedMapUrl} target="_blank" rel="noreferrer">{t("Open original")}</a>
                    </div>
                  </div>
                )}
                {mapControls}
                {showViewerHint && <p className="tldViewerHint">{t("Pinch or use +/− to zoom • drag to move • Fit to reset")}</p>}
              </>) : catalogStatus === 'loading' ? (<p className="tld__missing" role="status">{t("Loading map data…")}</p>) : catalogStatus === 'error' ? (<div className="tld__emptyViewer" role="alert">
                <p className="tld__emptyViewer-hint">{t("The map catalogue could not be loaded.")}</p>
                <button type="button" className="tldMenu__pill" onClick={() => window.location.reload()}>{t("Retry")}</button>
              </div>) : mapType === 'topographic' ? (<div className="tld__emptyViewer" role="status">
                <p className="tld__emptyViewer-hint">{t("No topographic maps for new regions Hinterland created after October 2017.")}</p>
                <div className="tld__emptyViewer-actions">
                  <button type="button" className="tldMenu__pill" onClick={() => changeMapType('pilgrim')}>{t("Use Pilgrim")}</button>
                  <button type="button" className="tldMenu__pill" onClick={() => changeMapType('interloper')}>{t("Use Interloper")}</button>
                </div>
              </div>
            ) : (
              <p className="tld__missing">{t('viewer.unavailable', { variant: t(mapType) })}</p>
            )}
            <div className="tldMapPanels">
              {showPlaceGuide && (placeGuideOpen ? (
                <aside className="tldPlaceNameGuide" aria-label={t('mapGuide.title')}>
                <div className="tldPlaceNameGuide__heading">
                  <strong>{t('mapGuide.title')}</strong>
                  <button type="button" title={t('mapGuide.close')} aria-label={t('mapGuide.close')} onClick={() => setPlaceGuideOpen(false)}>×</button>
                </div>
                <p className="tldPlaceNameGuide__intro">{t('site.mapIntro')}</p>
                {locale !== 'en' && <div className="tldPlaceNameGuide__direction" role="group" aria-label={t('mapGuide.order')}>
                  <button type="button" title={`EN → ${locale === 'zh-Hans' ? 'ZH' : locale.toUpperCase()}`} aria-pressed={placeNameOrder === 'en-local'} onClick={() => setPlaceNameOrder('en-local')}>{`EN → ${locale === 'zh-Hans' ? 'ZH' : locale.toUpperCase()}`}</button>
                  <button type="button" title={`${locale === 'zh-Hans' ? 'ZH' : locale.toUpperCase()} → EN`} aria-pressed={placeNameOrder === 'local-en'} onClick={() => setPlaceNameOrder('local-en')}>{`${locale === 'zh-Hans' ? 'ZH' : locale.toUpperCase()} → EN`}</button>
                </div>}
                <div className="tldPlaceNameGuide__tiers">
                  {([
                    { id: 'key', title: t('mapGuide.keyPlaces') },
                    { id: 'landmark', title: t('mapGuide.navigationLandmarks') },
                    { id: 'generic', title: t('mapGuide.commonLabels') },
                  ] as const).filter((tier) => sortedRegionPlaceNames(mapPath[0], tier.id, placeNameOrder, locale).length > 0).map((tier) => (
                    <section className={`tldPlaceNameGuide__tier tldPlaceNameGuide__tier--${tier.id}`} key={tier.id}>
                      <h3>{tier.title}</h3>
                      {locale === 'en' ? (
                        <ul className="tldPlaceNameGuide__englishList" aria-label={tier.title}>
                          {sortedRegionPlaceNames(mapPath[0], tier.id, placeNameOrder, locale).map((entry) => (
                            <li key={entry.english}>{entry.english}</li>
                          ))}
                        </ul>
                      ) : <table className="tldPlaceNameGuide__table" aria-label={tier.title}>
                        <thead>
                          <tr>
                            <th scope="col">{placeNameOrder === 'en-local' ? 'English' : localeInfo(locale).label}</th>
                            <th scope="col">{placeNameOrder === 'en-local' ? localeInfo(locale).label : 'English'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedRegionPlaceNames(mapPath[0], tier.id, placeNameOrder, locale).map((entry) => (
                            <tr key={entry.english}>
                              <td>{placeNameOrder === 'en-local' ? entry.english : entry.local}</td>
                              <td>{placeNameOrder === 'en-local' ? entry.local : entry.english}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>}
                    </section>
                  ))}
                </div>
                <p className="tldPlaceNameGuide__note">{t('mapGuide.note')}</p>
                </aside>
              ) : (
                <button className="tldPlaceNameGuide__trigger" type="button" title={t('mapGuide.trigger')} aria-expanded="false" onClick={() => setPlaceGuideOpen(true)}>{t('mapGuide.trigger').replace(/\s+/gu, '\n')}</button>
              ))}
              {pinsPanelOpen ? <aside className={`tldPinsPanel${drawing.pins.length === 0 ? ' tldPinsPanel--empty' : ''}`} aria-label={t('Pins')}>{pinsPanelContents}</aside> : <button className="tldPinsPanel__trigger" type="button" title={t('Open pins')} aria-label={t('Open pins')} aria-expanded="false" onClick={() => setPinsPanelOpen(true)}>{t('Pins').replace(/\s+/gu, '\n')}</button>}
            </div>
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className={['tldLayout', narrow && 'tldLayout--narrow'].filter(Boolean).join(' ')}>
      {topLevelBar}
      {(!narrow || drawerOpen) && menu}
      {navBackdrop}
      <div className="tldMain" aria-hidden={narrow && drawerOpen ? true : undefined}>
        {mapTopBar}
        {locale !== 'en' && <div className="tldLocaleIntro"><h1>{t('site.homeTitle')}</h1><p>{t('site.homeIntro')}</p></div>}
        <section
          className={isDev ? 'tld__start tld__start--dev' : 'tld__start'}
          aria-label={t("World map")}
        >
          <div
            ref={startViewerRef}
            className={[
              dragging && !isDev ? 'tldViewer tldViewer--dragging' : 'tldViewer',
              isDev ? 'tldViewer--dev' : '',
              drawingTool !== 'pan' ? 'tldViewer--drawing' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            tabIndex={0}
            role="application"
            aria-label={t("World map. Drag to pan, pinch or use plus and minus to zoom, and use Fit to reset.")}
            onKeyDown={onViewerKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUpOrCancel}
            onPointerCancel={onPointerUpOrCancel}
            onPointerLeave={() => { if (drawingTool === 'pin') setPlacementPreview(null) }}
          >
            <div
              className="tldStartTransform"
              style={{
                width: mobileStartMapWidth === null ? undefined : `${mobileStartMapWidth}px`,
                maxWidth: mobileStartMapWidth === null ? undefined : 'none',
                willChange: mobileStartMapWidth === null ? undefined : 'auto',
                transform: mobileStartMapWidth === null
                  ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
                  : `translate(${pan.x}px, ${pan.y}px)`,
                transformOrigin: 'center center',
              }}
            >
              <div
                className="tldStartMapStack"
                style={mobileStartMapWidth === null ? undefined : { width: '100%', maxWidth: 'none' }}
              >
                <img
                  ref={startImgRef}
                  src={startMapSrc}
                  alt={t("Start map — drag to pan, scroll or pinch to zoom, tap a region to open it")}
                  id="start-map-image"
                  draggable={false}
                  style={mobileStartMapWidth === null ? undefined : { width: '100%', maxWidth: 'none', maxHeight: 'none' }}
                  onLoad={(e) => {
                    const img = e.currentTarget
                    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                      setStartMapNaturalSize({ w: img.naturalWidth, h: img.naturalHeight })
                    }
                  }}
                />
                {startMapNaturalSize && (
                  <svg
                    className="tldAreaOverlay"
                    viewBox={`0 0 ${startMapNaturalSize.w} ${startMapNaturalSize.h}`}
                    preserveAspectRatio="xMidYMid meet"
                    role="presentation"
                    aria-hidden
                  >
                    {AREAS.map((a) => {
                      const [x1, y1, x2, y2] = a.coords
                      return (
                        <g key={a.id}>
                          <title>{t(a.title)}</title>
                          <rect
                            x={x1}
                            y={y1}
                            width={Math.max(1, x2 - x1)}
                            height={Math.max(1, y2 - y1)}
                            fill="rgba(255, 255, 255, 0.04)"
                            stroke="rgba(255, 210, 120, 0.7)"
                            strokeWidth={2}
                            vectorEffect="non-scaling-stroke"
                            strokeLinejoin="round"
                          />
                        </g>
                      )
                    })}
                  </svg>
                )}
                {drawing.pins.length > 0 || (drawingTool === 'pin' && drawingPositions.preview !== null) ? (
                  <div className="tldDrawingOverlay tldDrawingOverlay--overview" aria-label={t('Map drawing')}>
                    <svg className="tldDrawingOverlay__lines" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
                      {drawing.connections.map(([from, to]) => {
                        const a = drawingPositions.pins.get(from)
                        const b = drawingPositions.pins.get(to)
                        return a && b ? <line key={`${from}-${to}`} x1={a.x * 1000} y1={a.y * 1000} x2={b.x * 1000} y2={b.y * 1000} /> : null
                      })}
                    </svg>
                    {drawing.pins.map((pin, index) => {
                      const position = drawingPositions.pins.get(pin.id)
                      if (!position) return null
                      return <button key={pin.id} type="button" className={`tldDrawingPin${pin.label.trim() ? '' : ' tldDrawingPin--round'}`} style={{ left: `${position.x * 100}%`, top: `${position.y * 100}%` }} aria-label={t('Pin {number}: {label}', { number: String(index + 1), label: pin.label.trim() || t('Unlabeled') })} title={t('Pin {number}: {label}', { number: String(index + 1), label: pin.label.trim() || t('Unlabeled') })} onPointerDown={event => onPinPointerDown(event, pin)} onPointerMove={onPinPointerMove} onPointerUp={onPinPointerUp} onPointerCancel={event => onPinPointerUp(event, true)} onClick={event => { event.stopPropagation(); handlePinClick(pin, event) }}><span>{index + 1}</span>{pin.label.trim() && <span className="tldDrawingPin__label">{pin.label}</span>}</button>
                    })}
                    {drawingTool === 'pin' && drawingPositions.preview && <span className="tldDrawingPin tldDrawingPin--round tldDrawingPin--preview" style={{ left: `${drawingPositions.preview.x * 100}%`, top: `${drawingPositions.preview.y * 100}%` }} aria-hidden="true">+</span>}
                  </div>
                ) : null}
                {isDev && (
                  <LinkRectTool
                    imageRef={startImgRef}
                    mapPath={[]}
                    mapTitle={t(titleForMapPath(maps, []))}
                    mapType={mapType}
                  />
                )}
              </div>
            </div>
          </div>
          {mapControls}
          {showViewerHint && <p className="tldViewerHint">{t("Tap a region • pinch or use +/− to zoom • Fit to reset")}</p>}
          <div className="tldMapPanels">
            {pinsPanelOpen ? <aside className={`tldPinsPanel${drawing.pins.length === 0 ? ' tldPinsPanel--empty' : ''}`} aria-label={t('Pins')}>{pinsPanelContents}</aside> : <button className="tldPinsPanel__trigger" type="button" title={t('Open pins')} aria-label={t('Open pins')} aria-expanded="false" onClick={() => setPinsPanelOpen(true)}>{t('Pins').replace(/\s+/gu, '\n')}</button>}
          </div>
        </section>
      </div>
    </main>
  )
}
