'use client'

import { Chip, Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { ShareLabels } from '@/lib/shareImage/types'
import { MAX_SELECTED_STATS } from '@/lib/shareVideo/statSelection'
import { canToggleStat, toggleStat } from '@/lib/shareVideo/statToggle'
import type { ShareStatKey } from '@/lib/shareVideo/types'

const LABEL_KEYS: Record<ShareStatKey, keyof ShareLabels> = {
  distance: 'distance',
  ascent: 'ascent',
  duration: 'time',
  pace: 'avgPace',
  speed: 'avgSpeed',
  avgHeartRate: 'avgHeartRate',
  maxElevation: 'maxElevation',
}

interface Props {
  available: ShareStatKey[];
  selected: ShareStatKey[];
  labels: ShareLabels;
  onChange: (selected: ShareStatKey[]) => void;
}

/** Pick 1–MAX stats; unchecked chips are disabled at the limit and the last checked one cannot be unchecked. */
export function VideoStatsPicker({ available, selected, labels, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex flex-col gap-2">
      <Text
        size="sm"
        fw={500}
      >{t('video.stats', { max: MAX_SELECTED_STATS })}</Text>
      <div
        role="group"
        aria-label={t('video.stats', { max: MAX_SELECTED_STATS })}
        className="flex flex-wrap gap-2"
      >
        {available.map(key => (
          <Chip
            key={key}
            size="xs"
            checked={selected.includes(key)}
            disabled={!canToggleStat(selected, key)}
            onChange={() => onChange(toggleStat(selected, key, available))}
          >
            {labels[LABEL_KEYS[key]]}
          </Chip>
        ))}
      </div>
    </div>
  )
}
