'use client'

import { useCallback, useEffect, useState } from 'react'
import { checkShareVideoCapability } from '@/lib/shareVideo/encode'
import type { ShareVideoCapability } from '@/lib/shareVideo/types'
import { getOutputSize, VIDEO_ASPECTS, VIDEO_QUALITIES, type VideoAspect, type VideoQuality } from '@/lib/shareVideo/videoSize'
import { TRAIL_STORY_FPS_OPTIONS, type TrailStoryFps } from '@/lib/trailStory/settings'

/** `combo-unsupported`: other output settings work, the picked ones do not; `unsupported`: none does. */
export type TrailStorySupport = 'checking' | 'supported' | 'combo-unsupported' | 'unsupported'

export interface TrailStoryOutput {
  aspect: VideoAspect;
  quality: VideoQuality;
  fps: TrailStoryFps;
}

/** Whether these output settings can be encoded here; true while still checking. */
export type TrailStorySupports = (output: TrailStoryOutput) => boolean

const OUTPUTS: TrailStoryOutput[] = VIDEO_ASPECTS.flatMap(aspect => VIDEO_QUALITIES.flatMap(quality => (
  TRAIL_STORY_FPS_OPTIONS.map(fps => ({
    aspect,
    quality,
    fps,
  }))
)))

const keyOf = ({ aspect, quality, fps }: TrailStoryOutput) => `${aspect} ${quality} ${fps}`

async function check({ aspect, quality, fps }: TrailStoryOutput): Promise<ShareVideoCapability> {
  try {
    return await checkShareVideoCapability(getOutputSize(aspect, quality), fps)
  } catch (error) {
    console.error(error)
    return 'config-unsupported'
  }
}

export function useTrailStoryCapability(output: TrailStoryOutput) {
  const [results, setResults] = useState<ReadonlyMap<string, ShareVideoCapability> | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all(OUTPUTS.map(async option => [keyOf(option), await check(option)] as const)).then((entries) => {
      if (!cancelled) {
        setResults(new Map(entries))
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const supports = useCallback<TrailStorySupports>(
    option => !results || results.get(keyOf(option)) === 'supported',
    [results],
  )

  const none = results !== null && [...results.values()].every(result => result !== 'supported')
  let support: TrailStorySupport = 'checking'
  if (results) {
    support = none ? 'unsupported' : (supports(output) ? 'supported' : 'combo-unsupported')
  }

  return {
    support,
    /** Why the browser cannot encode at all (when `support` is `unsupported`). */
    reason: none ? results.get(keyOf(output)) ?? null : null,
    supports,
  }
}
