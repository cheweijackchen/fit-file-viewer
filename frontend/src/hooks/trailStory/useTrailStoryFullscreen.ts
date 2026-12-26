'use client'

import { useFullscreen } from '@mantine/hooks'
import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** iPhone Safari has no fullscreen mode for elements; older iPad Safari only the prefixed one. */
function isSupported() {
  const { fullscreenEnabled, webkitFullscreenEnabled } = document as Document & { webkitFullscreenEnabled?: boolean; }
  return !!(fullscreenEnabled || webkitFullscreenEnabled)
}

export function useTrailStoryFullscreen() {
  const { ref, toggle, fullscreen } = useFullscreen<HTMLElement>()
  const supported = useSyncExternalStore(subscribe, isSupported, () => false)

  function handleToggle() {
    toggle()?.catch((error: unknown) => console.error('Could not switch fullscreen', error))
  }

  return {
    ref,
    active: fullscreen,
    toggle: supported ? handleToggle : undefined,
  }
}
