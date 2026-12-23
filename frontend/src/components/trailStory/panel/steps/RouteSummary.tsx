'use client'

import { ActionIcon } from '@mantine/core'
import { IconTrash } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { formatShareDistanceKm, formatShareMeters } from '@/lib/shareImage/format'
import type { TrailRoute } from '@/lib/trailStory/buildRoute'
import { computeElevationProfile } from '@/lib/trailStory/playbar'
import { DEFAULT_TRAIL_STORY_SETTINGS } from '@/lib/trailStory/settings'

interface Props {
  route: TrailRoute;
  removeDisabled: boolean;
  onRemove: () => void;
}

export function RouteSummary({ route, removeDisabled, onRemove }: Props) {
  const t = useTranslations('trail-story.route')
  const profile = useMemo(() => computeElevationProfile(route.data, DEFAULT_TRAIL_STORY_SETTINGS.durationMs, 80), [route])
  const line = profile?.points.map(p => `${p.ratio * 100},${44 - (p.level * 38)}`).join(' ')
  const { distanceKm, maxElevationM } = route.data.stats

  return (
    <div className="flex flex-col gap-3 rounded-md bg-(--ts-inset) p-4">
      <div className="-mt-2 -mr-2 flex items-center gap-2">
        <span
          title={route.name}
          className="min-w-0 flex-1 truncate font-bold"
        >
          {route.name}
        </span>
        <ActionIcon
          variant="subtle"
          color="gray"
          size={44}
          className="shrink-0"
          disabled={removeDisabled}
          aria-label={t('remove', { name: route.name })}
          onClick={onRemove}
        >
          <IconTrash
            size={20}
            stroke={1.8}
          />
        </ActionIcon>
      </div>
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
  )
}
