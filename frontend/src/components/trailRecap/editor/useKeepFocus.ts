import { type RefObject, useEffect, useRef } from 'react'

/** When the focused button was swapped out with the rest of `ref`'s buttons, the first new one takes the focus. */
export function useKeepFocus(ref: RefObject<HTMLElement | null>, view: string) {
  const lastViewRef = useRef(view)

  useEffect(() => {
    if (lastViewRef.current === view) {
      return
    }
    lastViewRef.current = view
    const active = document.activeElement
    if (!active || active === document.body) {
      ref.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    }
  }, [ref, view])
}

/** Closing the settings removes the focused control with them: the button that opened them takes the focus again. */
export function useReturnToAdjust(ref: RefObject<HTMLElement | null>, view: string) {
  const lastViewRef = useRef(view)

  useEffect(() => {
    const closed = lastViewRef.current === 'adjust' && view !== 'adjust'
    lastViewRef.current = view
    const active = document.activeElement
    if (closed && (!active || active === document.body)) {
      ref.current?.querySelector<HTMLElement>('[data-opens-adjust]')?.focus({ preventScroll: true })
    }
  }, [ref, view])
}
