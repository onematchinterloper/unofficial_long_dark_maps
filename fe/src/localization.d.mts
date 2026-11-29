export type LocaleId = 'en' | 'zh-Hans' | 'ko' | 'ja' | 'ru' | 'hu' | 'cs' | 'tr' | 'es' | 'it' | 'uk' | 'th'
export type MetadataOptions = { pageType?: string; title?: string; parentTitle?: string; modeId?: string; images?: Record<string, string | undefined>; locale?: string }
export const locales: { id: LocaleId; flag: string; prefix: string; label: string; ogLocale: string }[]
export function localeInfo(locale?: string): (typeof locales)[number]
export function localeFromPath(path: string): LocaleId
export function unlocalizedPath(path: string): string
export function localizedPath(path: string, locale?: string): string
export function localizedNameValue(value: string, locale?: string): string | null
export function localizeName(value: string, locale?: string): string
export function translate(value: string, locale?: string, parameters?: Record<string, string | number>): string
export function localizedMetadata(options: MetadataOptions): { title: string; description: string }
export function localizeStartingGroups<T>(groups: T[], locale?: string): T[]
export const localePacks: Record<LocaleId, { names: Record<string, string>; strings: Record<string, string> }>
export const directionPacks: Record<Exclude<LocaleId, 'en'>, Record<string, string>>
