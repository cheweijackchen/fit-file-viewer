import { LOCALES, type Locale } from './routing'

const LOCALE_STORAGE_KEY = 'locale'
const LOCALE_COOKIE_NAME = 'NEXT_LOCALE'
const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 7

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value)
}

export function readStoredLocale(): Locale | undefined {
  const saved = localStorage.getItem(LOCALE_STORAGE_KEY)
  return saved && isLocale(saved) ? saved : undefined
}

export function hasLocaleCookie() {
  return document.cookie
    .split('; ')
    .some(row => row.startsWith(`${LOCALE_COOKIE_NAME}=`) && row !== `${LOCALE_COOKIE_NAME}=`)
}

export function writeLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}`
}

export function saveLocalePreference(locale: Locale) {
  localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  writeLocaleCookie(locale)
}
