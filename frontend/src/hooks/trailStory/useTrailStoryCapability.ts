'use client'

import { useEffect, useState } from 'react'
import { checkShareVideoCapability } from '@/lib/shareVideo/encode'
import { FLYOVER_VIDEO_SIZE } from '@/lib/shareVideo/templates/flyover'
import type { ShareVideoCapability } from '@/lib/shareVideo/types'
import type { TrailStoryFps } from '@/lib/trailStory/settings'

/** `fps-unsupported`: 30 fps works but 60 does not; `unsupported`: this browser cannot make the video at all. */
export type TrailStorySupport = 'checking' | 'supported' | 'fps-unsupported' | 'unsupported'

async function check(fps: TrailStoryFps): Promise<ShareVideoCapability> {
  try {
    return await checkShareVideoCapability(FLYOVER_VIDEO_SIZE, fps)
  } catch (error) {
    console.error(error)
    return 'config-unsupported'
  }
}

export function useTrailStoryCapability(fps: TrailStoryFps) {
  const [result, setResult] = useState<{ base: ShareVideoCapability; high: ShareVideoCapability; } | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([check(30), check(60)]).then(([base, high]) => {
      if (!cancelled) {
        setResult({
          base,
          high,
        })
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  let support: TrailStorySupport = 'checking'
  if (result) {
    if (result.base !== 'supported') {
      support = 'unsupported'
    } else {
      support = fps === 60 && result.high !== 'supported' ? 'fps-unsupported' : 'supported'
    }
  }

  return {
    support,
    /** Why the browser cannot encode at all (when `support` is `unsupported`). */
    reason: result && result.base !== 'supported' ? result.base : null,
    /** Null while checking. */
    supports60: result ? result.high === 'supported' : null,
  }
}
