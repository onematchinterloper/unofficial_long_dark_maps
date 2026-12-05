export const MAX_DRAWING_PINS = 50
export const MAX_PIN_LABEL_LENGTH = 80
export const MAX_SHARE_URL_LENGTH = 2000
const MIN_VISIBLE_MAP_WIDTH = 0.005
const MAX_VISIBLE_MAP_WIDTH = 10

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })

function encodeBase64Url(value) {
  const bytes = encoder.encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function decodeBase64Url(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid Base64URL encoding')
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/')
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
  return decoder.decode(bytes)
}

export function encodeDrawing(drawing) {
  const payload = {
    v: 2,
    pins: drawing.pins.map(pin => ({
      id: pin.id,
      x: Math.round(pin.x * 10000) / 10000,
      y: Math.round(pin.y * 10000) / 10000,
      label: pin.label,
    })),
    connections: drawing.connections.map(([from, to]) => ({ from, to })),
  }
  return encodeBase64Url(JSON.stringify(payload))
}

export function decodeDrawing(value) {
  try {
    if (!value || value.length > MAX_SHARE_URL_LENGTH) throw new Error('Invalid drawing size')
    const data = JSON.parse(decodeBase64Url(value))
    if (!data || data.v !== 2 || !Array.isArray(data.pins) || !Array.isArray(data.connections)) throw new Error('Unsupported drawing')
    const pinData = data.pins
    const connectionData = data.connections
    if (pinData.length > MAX_DRAWING_PINS) throw new Error('Too many pins')
    const ids = new Set()
    const pins = pinData.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Invalid pin')
      const { id, x: rawX, y: rawY, label } = item
      if (!Number.isSafeInteger(id) || id !== index + 1 || ids.has(id)) throw new Error('Invalid pin id')
      if (!Number.isFinite(rawX) || rawX < 0 || rawX > 1 || !Number.isFinite(rawY) || rawY < 0 || rawY > 1) throw new Error('Invalid pin position')
      if (typeof label !== 'string' || label.length > MAX_PIN_LABEL_LENGTH) throw new Error('Invalid pin label')
      ids.add(id)
      return { id, x: rawX, y: rawY, label }
    })
    const edges = new Set()
    const connections = connectionData.map(edge => {
      if (!edge || typeof edge !== 'object' || Array.isArray(edge)) throw new Error('Invalid connection')
      const { from, to } = edge
      if (!ids.has(from) || !ids.has(to) || from === to) throw new Error('Invalid connection endpoint')
      const key = [from, to].sort((a, b) => a - b).join(':')
      if (edges.has(key)) throw new Error('Duplicate connection')
      edges.add(key)
      return [from, to]
    })
    return { drawing: { pins, connections }, error: null }
  } catch {
    return { drawing: { pins: [], connections: [] }, error: 'invalid' }
  }
}

export function drawingFromSearch(search) {
  const params = new URLSearchParams(search)
  const value = params.get('draw')
  return value ? decodeDrawing(value) : { drawing: { pins: [], connections: [] }, error: null }
}

export function encodeDrawingView(view) {
  if (!view || !Number.isFinite(view.visibleWidth) || !Number.isFinite(view.centerX) || !Number.isFinite(view.centerY)) return null
  const roundTo4 = value => Math.round(value * 10000) / 10000
  const compact = {
    v: 2,
    visibleWidth: roundTo4(Math.max(MIN_VISIBLE_MAP_WIDTH, Math.min(MAX_VISIBLE_MAP_WIDTH, view.visibleWidth))),
    centerX: roundTo4(Math.max(-1000, Math.min(1000, view.centerX))),
    centerY: roundTo4(Math.max(-1000, Math.min(1000, view.centerY))),
  }
  return encodeBase64Url(JSON.stringify(compact))
}

export function decodeDrawingView(value) {
  if (!value || value.length > 256) return null
  try {
    const data = JSON.parse(decodeBase64Url(value))
    if (!data || data.v !== 2) return null
    if (!Number.isFinite(data.visibleWidth) || data.visibleWidth < MIN_VISIBLE_MAP_WIDTH || data.visibleWidth > MAX_VISIBLE_MAP_WIDTH) return null
    if (!Number.isFinite(data.centerX) || Math.abs(data.centerX) > 1000) return null
    if (!Number.isFinite(data.centerY) || Math.abs(data.centerY) > 1000) return null
    return { version: 2, visibleWidth: data.visibleWidth, centerX: data.centerX, centerY: data.centerY }
  } catch {
    return null
  }
}

export function drawingViewFromSearch(search) {
  return decodeDrawingView(new URLSearchParams(search).get('drawView'))
}

export function drawingUrlFits(pathname, params) {
  return `${window.location.origin}${pathname}?${params.toString()}${window.location.hash}`.length <= MAX_SHARE_URL_LENGTH
}
