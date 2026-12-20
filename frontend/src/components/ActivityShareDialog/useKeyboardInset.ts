'use client'

import { useEffect, useState } from 'react'

// Below this the visual viewport only differs from the layout viewport by browser chrome.
const MIN_KEYBOARD_PX = 80

/** Height (px) the on-screen keyboard covers at the bottom of the layout viewport; 0 when it is closed or the page is pinch-zoomed. */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) {
      return
    }
    const update = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop
      setInset(viewport.scale <= 1.01 && covered > MIN_KEYBOARD_PX ? Math.round(covered) : 0)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [])

  return inset
}
