'use client'

import { type RefObject, useEffect, useState } from 'react'
import { createDrawQueue } from '@/lib/trailRecap/drawQueue'

/** How far outside the wall's visible area a card starts to draw. */
const NEARBY_MARGIN = '300px'

const queue = createDrawQueue()

/** True once the element has come near the visible part of `rootRef` and its turn to draw has arrived; stays true. */
export function useThumbnailTurn(ref: RefObject<Element | null>, rootRef: RefObject<Element | null>): boolean {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element || ready) {
      return
    }
    let drop: (() => void) | null = null
    const observer = new IntersectionObserver((entries) => {
      drop?.()
      drop = entries.some(entry => entry.isIntersecting) ? queue.add(() => setReady(true)) : null
    }, {
      root: rootRef.current,
      rootMargin: NEARBY_MARGIN,
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      drop?.()
    }
  }, [ref, rootRef, ready])

  return ready
}
