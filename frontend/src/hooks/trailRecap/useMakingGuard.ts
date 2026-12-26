'use client'

import { type MouseEvent as ReactMouseEvent, useCallback, useState } from 'react'
import type { LocaleSwitchGuard } from '@/hooks/localeSwitchGuard'
import { useTrailStoryLeaveGuard } from '@/hooks/trailStory/useTrailStoryLeaveGuard'
import { LOCALES } from '@/i18n/routing'

/** The path the locale-aware router expects; null for other sites and for links within the page. */
export function toAppPath(href: string, location: { origin: string; pathname: string; }): string | null {
  const url = new URL(href, location.origin)
  if (url.origin !== location.origin || url.pathname === location.pathname) {
    return null
  }
  const [, first, ...rest] = url.pathname.split('/')
  const pathname = (LOCALES as readonly string[]).includes(first) ? `/${rest.join('/')}` : url.pathname
  return `${pathname}${url.search}${url.hash}`
}

/**
 * While a video is made (`making`), everything that would lose it asks first: closing the tab, links, the language
 * menu and (through `ask`) the browser's Back.
 */
export function useMakingGuard(making: boolean) {
  const links = useTrailStoryLeaveGuard(making)
  const [pending, setPending] = useState<{ proceed: () => void; navigates: boolean; } | null>(null)

  // Once there is nothing to lose the question is moot, and must not come back with the next video.
  if (!making && pending !== null) {
    setPending(null)
  }

  const ask = useCallback((proceed: () => void, navigates = false) => {
    setPending({
      proceed,
      navigates,
    })
  }, [])

  const guardLocaleSwitch: LocaleSwitchGuard = useCallback((proceed) => {
    if (making) {
      ask(proceed, true)
    } else {
      proceed()
    }
  }, [making, ask])

  /** For the capture phase around the header: its links, also those in its drawer, bubble here through React. */
  function handleClickCapture(event: ReactMouseEvent) {
    if (!making) {
      return
    }
    const anchor = (event.target as Element).closest('a[href]')
    const path = anchor && anchor.getAttribute('target') !== '_blank' && toAppPath(anchor.getAttribute('href') ?? '', window.location)
    if (path) {
      links.handleNavigate(event, path)
      if (event.defaultPrevented) {
        event.stopPropagation()
      }
    }
  }

  // The making itself stops with the page or the preview it belongs to.
  function leave(beforeNavigation: () => void) {
    if (links.confirming || pending?.navigates) {
      beforeNavigation()
    }
    links.leave()
    pending?.proceed()
    setPending(null)
  }

  return {
    confirming: links.confirming || (making && pending !== null),
    ask,
    guardLocaleSwitch,
    handleClickCapture,
    stay() {
      links.stay()
      setPending(null)
    },
    leave,
  }
}
