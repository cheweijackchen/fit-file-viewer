'use client'

import { useCallback, useEffect, useRef } from 'react'

const STEP_KEY = 'trailRecapStep'
/** Enough for the browser to leave; still here after it means there was no earlier page. */
const EXIT_TIMEOUT_MS = 1000

function onStep(): boolean {
  return window.history.state?.[STEP_KEY] === true
}

function pushStep() {
  // Next copies its own router state into the entry, and the URL stays the same.
  window.history.pushState({ [STEP_KEY]: true }, '')
}

interface Options {
  /** While true the browser's Back is kept on this page: it calls `onBack` instead of leaving. */
  held: boolean;
  /** Return true to stay on the step (e.g. while asking the user). */
  onBack: () => boolean;
}

/**
 * One extra history entry for a step inside the page. It exists exactly while `held`: closing the step in the page
 * takes the entry back out, so no dead entry is left behind.
 */
export function useStepHistory({ held, onBack }: Options) {
  const heldRef = useRef(held)
  const onBackRef = useRef(onBack)
  /** Our own `history.back()` is on its way; its popstate is not the user's. */
  const removingRef = useRef(false)
  const exitingRef = useRef(false)

  useEffect(() => {
    onBackRef.current = onBack
  })

  const sync = useCallback(() => {
    if (exitingRef.current || removingRef.current) {
      return
    }
    if (heldRef.current && !onStep()) {
      pushStep()
    } else if (!heldRef.current && onStep()) {
      removingRef.current = true
      window.history.back()
    }
  }, [])

  useEffect(() => {
    heldRef.current = held
    if (held) {
      exitingRef.current = false
    }
    sync()
  }, [held, sync])

  useEffect(() => {
    function handlePopState() {
      if (exitingRef.current) {
        return
      }
      if (removingRef.current) {
        removingRef.current = false
        // Opened again in the meantime.
        sync()
        return
      }
      if (heldRef.current && !onStep()) {
        if (onBackRef.current()) {
          pushStep()
        }
        return
      }
      // Forward onto a step that is closed.
      sync()
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [sync])

  /** Leaves for the page before this one, past the step's entry. */
  const exit = useCallback(() => {
    exitingRef.current = true
    window.history.go(onStep() ? -2 : -1)
    setTimeout(() => {
      exitingRef.current = false
      sync()
    }, EXIT_TIMEOUT_MS)
  }, [sync])

  /** Call before a navigation to another page: going back meanwhile would cancel it. */
  const suspend = useCallback(() => {
    exitingRef.current = true
  }, [])

  return {
    exit,
    suspend,
  }
}
