'use client'

// Mounted in the root layout, outside next-intl's provider, so `@/i18n/navigation` is unavailable
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { hasLocaleCookie, isLocale, readStoredLocale, writeLocaleCookie } from '@/i18n/localePreference'
import type { Locale } from '@/i18n/routing'

/** The current URL under `locale`, or undefined when there is nothing to navigate to. */
function getRestoredUrl(locale: Locale) {
  const { pathname, search, hash } = window.location
  if (pathname === '/') {
    return `/${locale}${search}${hash}`
  }

  const [, prefix, ...rest] = pathname.split('/')
  if (!isLocale(prefix) || prefix === locale) {
    return undefined
  }
  return `${['', locale, ...rest].join('/')}${search}${hash}`
}

export function LocaleRestorer() {
  const router = useRouter()

  useEffect(() => {
    const locale = readStoredLocale()
    if (!locale || hasLocaleCookie()) {
      return
    }

    writeLocaleCookie(locale)
    const url = getRestoredUrl(locale)
    if (url) {
      router.replace(url)
    }
  }, [router])

  return null
}
