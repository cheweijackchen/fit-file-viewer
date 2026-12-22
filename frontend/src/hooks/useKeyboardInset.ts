'use client'

import { type RefObject, useEffect, useState } from 'react'

// Below this the visual viewport only differs from the element by browser chrome.
const MIN_KEYBOARD_PX = 80

/**
 * Height (px) the on-screen keyboard covers at the bottom of the element; 0 when it is closed or the page is pinch-zoomed.
 * The element's bottom edge must not move with the returned value.
 *
 * This is an upper bound: Android Chrome with a bottom toolbar hides that toolbar while the keyboard is open but still
 * subtracts it from `visualViewport.height`. Extend content behind the keyboard instead of ending it at this line,
 * or a blank strip shows above the keyboard.
 */
export function useKeyboardInset(ref: RefObject<HTMLElement | null>): number {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const viewport = window.visualViewport
    const element = ref.current
    if (!viewport || !element) {
      return
    }
    const update = () => {
      const covered = element.getBoundingClientRect().bottom - viewport.height - viewport.offsetTop
      setInset(viewport.scale <= 1.01 && covered > MIN_KEYBOARD_PX ? Math.round(covered) : 0)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    // The element can settle on its new height after the viewport event.
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [ref])

  return inset
}
