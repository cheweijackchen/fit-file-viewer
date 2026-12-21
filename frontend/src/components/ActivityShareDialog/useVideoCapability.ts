'use client'

import { useEffect, useState } from 'react'
import { checkShareVideoCapability } from '@/lib/shareVideo/encode'
import type { ShareVideoCapability, VideoTemplate } from '@/lib/shareVideo/types'

/**
 * `null` while checking (or without a template), then whether (and if not, why not) this browser can encode the template.
 * The answer is keyed by the encoding config (size + fps), not by template: switching between templates
 * that encode the same way must not go back to "checking", or the editor unmounts and loses its state.
 */
export function useVideoCapability(template: VideoTemplate | null): ShareVideoCapability | null {
  const [result, setResult] = useState<{ configKey: string; capability: ShareVideoCapability; } | null>(null)
  const width = template?.size.width
  const height = template?.size.height
  const fps = template?.fps
  const configKey = template ? `${width}x${height}@${fps}` : null

  useEffect(() => {
    if (width === undefined || height === undefined || fps === undefined || configKey === null) {
      return
    }
    let cancelled = false
    checkShareVideoCapability({
      width,
      height,
    }, fps)
      .then((capability) => {
        if (!cancelled) {
          setResult({
            configKey,
            capability,
          })
        }
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!cancelled) {
          setResult({
            configKey,
            capability: 'config-unsupported',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [width, height, fps, configKey])

  return result && result.configKey === configKey ? result.capability : null
}
