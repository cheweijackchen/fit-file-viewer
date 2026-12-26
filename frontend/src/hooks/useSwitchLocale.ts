'use client'

import { saveLocalePreference } from '@/i18n/localePreference'
import { usePathname, useRouter } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { useLocaleSwitchGuard } from './localeSwitchGuard'

/** Switches language while staying on the current page, and remembers the choice. */
export function useSwitchLocale() {
  const router = useRouter()
  const pathname = usePathname()
  const guard = useLocaleSwitchGuard()

  function switchLocale(target: Locale) {
    const { search, hash } = window.location
    router.push(`${pathname}${search}${hash}`, { locale: target })
    // Must run after push: next-intl writes a session-only NEXT_LOCALE cookie there
    saveLocalePreference(target)
  }

  return (target: Locale) => (guard ? guard(() => switchLocale(target)) : switchLocale(target))
}
