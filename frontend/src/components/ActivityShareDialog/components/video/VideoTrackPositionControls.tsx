'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { VideoTrackPosition } from '@/lib/shareVideo/types'
import { ShareOptionRow } from '../ShareOptionRow'

const TRACK_POSITIONS: VideoTrackPosition[] = ['top', 'center', 'bottom']

interface Props {
  value: VideoTrackPosition;
  onChange: (value: VideoTrackPosition) => void;
}

/** Top / center / bottom placement of the route in the frame. */
export function VideoTrackPositionControls({ value, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <ShareOptionRow label={t('video.trackPosition')}>
      <SegmentedControl
        size="xs"
        value={value}
        data={TRACK_POSITIONS.map(id => ({
          value: id,
          label: t(`video.trackPositions.${id}`),
        }))}
        onChange={next => onChange(next as VideoTrackPosition)}
      />
    </ShareOptionRow>
  )
}
