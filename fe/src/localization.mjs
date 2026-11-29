import huPack from './locales/hu.json' with { type: 'json' }
import huDirections from './starting-directions.hu.json' with { type: 'json' }
import csPack from './locales/cs.json' with { type: 'json' }
import csDirections from './starting-directions.cs.json' with { type: 'json' }
import trPack from './locales/tr.json' with { type: 'json' }
import trDirections from './starting-directions.tr.json' with { type: 'json' }
import esPack from './locales/es.json' with { type: 'json' }
import esDirections from './starting-directions.es.json' with { type: 'json' }
import itPack from './locales/it.json' with { type: 'json' }
import itDirections from './starting-directions.it.json' with { type: 'json' }
import ukPack from './locales/uk.json' with { type: 'json' }
import ukDirections from './starting-directions.uk.json' with { type: 'json' }
import thPack from './locales/th.json' with { type: 'json' }
import thDirections from './starting-directions.th.json' with { type: 'json' }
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
  { id: 'en', flag: 'gb', prefix: '', label: 'English', ogLocale: 'en_US' },
  { id: 'zh-Hans', flag: 'cn', prefix: '/zh-hans', label: '简体中文', ogLocale: 'zh_CN' },
  { id: 'ko', flag: 'kr', prefix: '/ko', label: '한국어', ogLocale: 'ko_KR' },
  { id: 'ja', flag: 'jp', prefix: '/ja', label: '日本語', ogLocale: 'ja_JP' },
  { id: 'ru', flag: 'ru', prefix: '/ru', label: 'Русский', ogLocale: 'ru_RU' },
  { id: 'hu', flag: 'hu', prefix: '/hu', label: 'Magyar', ogLocale: 'hu_HU' },
  { id: 'cs', flag: 'cz', prefix: '/cs', label: 'Čeština', ogLocale: 'cs_CZ' },
  { id: 'tr', flag: 'tr', prefix: '/tr', label: 'Türkçe', ogLocale: 'tr_TR' },
  { id: 'es', flag: 'es', prefix: '/es', label: 'Español', ogLocale: 'es_ES' },
  { id: 'it', flag: 'it', prefix: '/it', label: 'Italiano', ogLocale: 'it_IT' },
  { id: 'uk', flag: 'ua', prefix: '/uk', label: 'Українська', ogLocale: 'uk_UA' },
  { id: 'th', flag: 'th', prefix: '/th', label: 'ไทย', ogLocale: 'th_TH' },
]
export const localePacks = { en: english, 'zh-Hans': chinese, ko: korean, ja: japanese, ru: russian, hu: huPack, cs: csPack, tr: trPack, es: esPack, it: itPack, uk: ukPack, th: thPack }
export const directionPacks = { 'zh-Hans': zhDirections, ko: koDirections, ja: jaDirections, ru: ruDirections, hu: huDirections, cs: csDirections, tr: trDirections, es: esDirections, it: itDirections, uk: ukDirections, th: thDirections }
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
export function localizedNameValue(value, locale = 'en') {
  return localePacks[locale]?.names[value] ?? null
}
export function localizeName(value, locale = 'en') {
  const name = localizedNameValue(value, locale)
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
