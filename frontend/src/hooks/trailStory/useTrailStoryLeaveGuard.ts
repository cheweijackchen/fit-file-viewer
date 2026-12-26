'use client'

import { useEffect, useState } from 'react'
import { useRouter } from '@/i18n/navigation'

/** While `active`, leaving the page (in-app link, closing, reloading) asks first. */
export function useTrailStoryLeaveGuard(active: boolean) {
  const router = useRouter()
  const [pendingHref, setPendingHref] = useState<string | null>(null)

  // Once there is nothing to lose the question is moot, and must not come back with the next video.
  if (!active && pendingHref !== null) {
    setPendingHref(null)
  }

  useEffect(() => {
    if (!active) {
      return
    }
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      // Older browsers only prompt when this is set.
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [active])

  function handleNavigate(event: React.MouseEvent, href: string) {
    // A modified click opens another tab and leaves this page running.
    if (!active || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    event.preventDefault()
    setPendingHref(href)
  }

  function leave() {
    if (pendingHref !== null) {
      router.push(pendingHref)
    }
  }

  return {
    confirming: active && pendingHref !== null,
    handleNavigate,
    stay: () => setPendingHref(null),
    leave,
  }
}
