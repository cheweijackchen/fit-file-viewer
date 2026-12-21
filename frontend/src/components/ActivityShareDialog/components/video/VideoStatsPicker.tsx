'use client'

import { Chip, Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { ShareLabels } from '@/lib/shareImage/types'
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
  /** How many stats can be checked at most (the template's `maxStats`). */
  max: number;
  onChange: (selected: ShareStatKey[]) => void;
}

/** Pick 1–MAX stats; unchecked chips are disabled at the limit and the last checked one cannot be unchecked. */
export function VideoStatsPicker({ available, selected, labels, max, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex flex-col gap-2">
      <Text
        size="sm"
        fw={500}
      >{t('video.stats', { max: max })}</Text>
      <div
        role="group"
        aria-label={t('video.stats', { max: max })}
        className="flex flex-wrap gap-2"
      >
        {available.map(key => (
          <Chip
            key={key}
            size="xs"
            checked={selected.includes(key)}
            disabled={!canToggleStat(selected, key, max)}
            onChange={() => onChange(toggleStat(selected, key, available, max))}
          >
            {labels[LABEL_KEYS[key]]}
          </Chip>
        ))}
      </div>
    </div>
  )
}
