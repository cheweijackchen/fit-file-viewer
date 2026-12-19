'use client'

import { useEffect, useState } from 'react'
import { canEncodeShareVideo } from '@/lib/shareVideo/encode'
import type { VideoTemplate } from '@/lib/shareVideo/types'

/** `null` while checking (or without a template), then whether this browser can encode the template. */
export function useVideoCapability(template: VideoTemplate | null): boolean | null {
  const [result, setResult] = useState<{ templateId: string; supported: boolean; } | null>(null)
  const templateId = template?.id

  useEffect(() => {
    if (!template) {
      return
    }
    let cancelled = false
    canEncodeShareVideo(template.size, template.fps)
      .then((supported) => {
        if (!cancelled) {
          setResult({
            templateId: template.id,
            supported 
          })
        }
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!cancelled) {
          setResult({
            templateId: template.id,
            supported: false 
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [template])

  return result && result.templateId === templateId ? result.supported : null
}
