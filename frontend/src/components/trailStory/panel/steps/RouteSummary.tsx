'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { formatShareDistanceKm, formatShareMeters } from '@/lib/shareImage/format'
import type { TrailRoute } from '@/lib/trailStory/buildRoute'
import { computeElevationProfile } from '@/lib/trailStory/playbar'
import { DEFAULT_TRAIL_STORY_SETTINGS } from '@/lib/trailStory/settings'

export function RouteSummary({ route }: { route: TrailRoute; }) {
  const t = useTranslations('trail-story.route')
  const profile = useMemo(() => computeElevationProfile(route.data, DEFAULT_TRAIL_STORY_SETTINGS.durationMs, 80), [route])
  const line = profile?.points.map(p => `${p.ratio * 100},${44 - (p.level * 38)}`).join(' ')
  const { distanceKm, maxElevationM } = route.data.stats

  return (
    <div className="flex flex-col gap-2">
      <div className="text-[13px] font-semibold">{t('current')}</div>
      <div className="flex flex-col gap-3 rounded-md bg-(--ts-inset) p-4">
        <span className="font-bold break-words">{route.name}</span>
        {line && (
          <svg
            viewBox="0 0 100 48"
            preserveAspectRatio="none"
            role="img"
            aria-label={t('profileLabel')}
            className="h-12 w-full"
          >
            <polygon
              points={`0,48 ${line} 100,48`}
              fill="var(--mantine-color-yellow-5)"
              fillOpacity={0.35}
            />
            <polyline
              points={line}
              fill="none"
              stroke="var(--ts-ridge)"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        <span className="flex justify-between font-mono text-[13px] font-medium">
          <span>
            {formatShareDistanceKm(distanceKm)}
            {' km'}
          </span>
          {maxElevationM !== null && <span>{t('highest', { elevation: formatShareMeters(maxElevationM) })}</span>}
        </span>
      </div>
    </div>
  )
}
