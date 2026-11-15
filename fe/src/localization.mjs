import english from './locales/en.json' with { type: 'json' }
import chinese from './locales/zh-Hans.json' with { type: 'json' }
import korean from './locales/ko.json' with { type: 'json' }
import japanese from './locales/ja.json' with { type: 'json' }
import russian from './locales/ru.json' with { type: 'json' }
import zhDirections from './starting-directions.zh.json' with { type: 'json' }
import koDirections from './starting-directions.ko.json' with { type: 'json' }
import jaDirections from './starting-directions.ja.json' with { type: 'json' }
import ruDirections from './starting-directions.ru.json' with { type: 'json' }

export const locales = [
  { id: 'en', flag: '🇬🇧', prefix: '', label: 'English', ogLocale: 'en_US' },
  { id: 'zh-Hans', flag: '🇨🇳', prefix: '/zh-hans', label: '简体中文', ogLocale: 'zh_CN' },
  { id: 'ko', flag: '🇰🇷', prefix: '/ko', label: '한국어', ogLocale: 'ko_KR' },
  { id: 'ja', flag: '🇯🇵', prefix: '/ja', label: '日本語', ogLocale: 'ja_JP' },
  { id: 'ru', flag: '🇷🇺', prefix: '/ru', label: 'Русский', ogLocale: 'ru_RU' },
]
export const localePacks = { en: english, 'zh-Hans': chinese, ko: korean, ja: japanese, ru: russian }
export const directionPacks = { 'zh-Hans': zhDirections, ko: koDirections, ja: jaDirections, ru: ruDirections }
export function localeInfo(locale = 'en') {
  return locales.find(item => item.id === locale) ?? locales[0]
}
export function localeFromPath(path) {
  return locales.find(item => item.prefix && (path === item.prefix || path.startsWith(`${item.prefix}/`)))?.id ?? 'en'
}
export function unlocalizedPath(path) {
  const { prefix } = localeInfo(localeFromPath(path))
  return (prefix ? path.slice(prefix.length) : path) || '/maps/'
}
export function localizedPath(path, locale = 'en') {
  return `${localeInfo(locale).prefix}${unlocalizedPath(path)}`
}
// Names use community terminology where checked. The remaining names and copy
// are project translations, not an extraction of official localization files.
// English stays visible so names can be matched to the original map images.
export function localizeName(value, locale = 'en') {
  const name = localePacks[locale]?.names[value]
  return name ? `${name} (${value})` : value
}
export function translate(value, locale = 'en', parameters = {}) {
  const translated = localePacks[locale]?.strings[value] ?? english.strings[value] ?? localizeName(value, locale)
  return translated.replace(/\{(\w+)\}/g, (match, key) => parameters[key] ?? match)
}
export function localizedMetadata(options) {
  const { locale, pageType = 'map', title = '', parentTitle, modeId, images = {} } = options
  const t = (key, parameters) => translate(`meta.${key}`, locale, parameters)
  if (pageType === 'home') return { title: t('homeTitle'), description: t('homeDescription') }
  if (pageType === 'about') return { title: t('aboutTitle'), description: t('aboutDescription') }
  if (pageType === 'starting-locations') return { title: t('startTitle'), description: t('startDescription') }
  const name = `${parentTitle ? `${localizeName(parentTitle, locale)} · ` : ''}${localizeName(title, locale)}`
  if (pageType === 'starting-region') {
    const mode = localizeName(modeId === 'misery' ? 'Misery' : 'Interloper', locale)
    return { title: t('regionTitle', { name, mode }), description: t('regionDescription', { name, mode }) }
  }
  const variants = ['pilgrim', 'interloper', 'topographic'].filter(key => images[key]?.trim())
    .map(key => localizeName(key === 'pilgrim' ? 'Pilgrim' : key === 'interloper' ? 'Interloper' : key, locale)).join(', ')
  return { title: t('mapTitle', { name }), description: t(variants ? 'mapDescriptionWithVariants' : 'mapDescription', { name, variants }) }
}

export function localizeStartingGroups(groups, locale = 'en') {
  const directions = directionPacks[locale]
  if (!directions) return groups
  return groups.map(group => ({ ...group, starting_locations: group.starting_locations.map(location => ({
    ...location, description: directions[location.description] ?? location.description,
  })) }))
}
