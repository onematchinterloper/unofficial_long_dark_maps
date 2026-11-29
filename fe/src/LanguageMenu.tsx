import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { canonicalPath } from './canonical-path.mjs'
import { locales, localeInfo, localizedPath, unlocalizedPath } from './localization.mjs'
import { useLocale } from './useLocale'

export default function LanguageMenu() {
  const { locale, t } = useLocale()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0, width: 480, maxHeight: 560 })
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const initialFocus = useRef<'current' | 'first' | 'last'>('current')
  const menuId = useId()
  const current = localeInfo(locale)
  const route = canonicalPath(unlocalizedPath(location.pathname))

  useLayoutEffect(() => {
    if (!open) return
    const reposition = () => {
      if (!trigger.current) return
      const bounds = trigger.current.getBoundingClientRect()
      const width = Math.min(window.innerWidth >= 360 ? 480 : 280, window.innerWidth - 24)
      const top = bounds.bottom + 6
      setPosition({
        top,
        width,
        left: Math.max(12, Math.min(bounds.right - width, window.innerWidth - width - 12)),
        maxHeight: Math.max(0, Math.min(560, window.innerHeight - top - 12)),
      })
    }
    reposition()
    const items = menu.current?.querySelectorAll<HTMLAnchorElement>('[role="menuitemradio"]')
    const index = initialFocus.current === 'first' ? 0 : initialFocus.current === 'last' ? locales.length - 1 : locales.findIndex(language => language.id === locale)
    items?.[index]?.focus({ preventScroll: true })
    // Scroll the list itself, never the page or the popup's anchor.
    const active = items?.[index]
    if (active && menu.current) {
      const available = Math.min(560, window.innerHeight - (trigger.current?.getBoundingClientRect().bottom ?? 0) - 18)
      menu.current.scrollTop = active.offsetTop + active.offsetHeight > available
        ? Math.max(0, active.offsetTop + active.offsetHeight - available + 10) : 0
    }
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)
    return () => {
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [open, locale])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !trigger.current?.contains(event.target) && !menu.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }
  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menu.current?.querySelectorAll<HTMLAnchorElement>('[role="menuitemradio"]') ?? [])
    const index = items.findIndex(item => item === document.activeElement)
    const columns = window.innerWidth >= 360 ? 2 : 1
    let next: number | undefined
    if (event.key === 'ArrowDown') next = (index + columns) % items.length
    if (event.key === 'ArrowUp') next = (index - columns + items.length) % items.length
    if (event.key === 'ArrowRight') next = (index + 1) % items.length
    if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = items.length - 1
    if (next !== undefined) {
      event.preventDefault()
      items[next]?.focus({ preventScroll: true })
      items[next]?.scrollIntoView({ block: 'nearest' })
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    if (event.key === 'Tab') close()
    if (event.key === ' ' && event.target instanceof HTMLAnchorElement) {
      event.preventDefault()
      event.target.click()
    }
  }

  return (
    <div className="tldLanguageSwitch">
      <button
        ref={trigger}
        type="button"
        className="tldLanguageSwitch__trigger"
        aria-label={`${t('Language')}: ${current.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => { initialFocus.current = 'current'; setOpen(value => !value) }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            initialFocus.current = event.key === 'ArrowDown' ? 'first' : 'last'
            setOpen(true)
          }
        }}
      >
        <img className="tldLanguageFlag" src={`${import.meta.env.BASE_URL}assets/flags/${current.flag}.svg`} alt="" aria-hidden="true" />
        <span lang={locale}>{current.label}</span>
        <span className="tldLanguageSwitch__chevron" aria-hidden="true">▾</span>
      </button>
      {open && createPortal(
        <div ref={menu} id={menuId} className="tldLanguageMenu" role="menu" aria-label={t('Language')} style={position} onKeyDown={onMenuKeyDown}>
          {locales.map(language => (
            <Link
              key={language.id}
              role="menuitemradio"
              aria-checked={language.id === locale}
              tabIndex={-1}
              lang={language.id}
              to={`${localizedPath(route, language.id)}${location.search}${location.hash}`}
              onClick={close}
            >
              <img className="tldLanguageFlag" src={`${import.meta.env.BASE_URL}assets/flags/${language.flag}.svg`} alt="" aria-hidden="true" />
              <span>{language.label}</span>
              <span className="tldLanguageMenu__check" aria-hidden="true">{language.id === locale ? '✓' : ''}</span>
            </Link>
          ))}
        </div>, document.body,
      )}
    </div>
  )
}
