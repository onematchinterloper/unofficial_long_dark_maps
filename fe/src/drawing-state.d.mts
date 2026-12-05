export type DrawingPin = { id: number; x: number; y: number; label: string }
export type MapDrawing = { pins: DrawingPin[]; connections: [number, number][] }
export type DrawingView = { version: 2; visibleWidth: number; centerX: number; centerY: number }
export type DecodedDrawingView = DrawingView

export const MAX_DRAWING_PINS: number
export const MAX_PIN_LABEL_LENGTH: number
export const MAX_SHARE_URL_LENGTH: number
export function encodeDrawing(drawing: MapDrawing): string
export function decodeDrawing(value: string): { drawing: MapDrawing; error: string | null }
export function drawingFromSearch(search: string): { drawing: MapDrawing; error: string | null }
export function encodeDrawingView(view: DrawingView): string | null
export function decodeDrawingView(value: string | null): DecodedDrawingView | null
export function drawingViewFromSearch(search: string): DecodedDrawingView | null
export function drawingUrlFits(pathname: string, params: URLSearchParams): boolean
