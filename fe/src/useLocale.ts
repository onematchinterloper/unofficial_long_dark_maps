import { useLocation } from 'react-router-dom'
import { localeFromPath, localizedPath, translate } from './localization.mjs'

export function useLocale() {
  const { pathname } = useLocation()
  const locale = localeFromPath(pathname)
  return {
    locale,
    t: (value: string, parameters?: Record<string, string | number>) => translate(value, locale, parameters),
    href: (path: string) => localizedPath(path, locale),
  }
}
