'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { FlyoverCameraDistance } from '@/lib/shareVideo/types'
import { ShareOptionRow } from '../ShareOptionRow'

const CAMERA_DISTANCES: FlyoverCameraDistance[] = ['near', 'standard', 'far', 'extraFar']

interface Props {
  value: FlyoverCameraDistance;
  onChange: (value: FlyoverCameraDistance) => void;
}

/** Near / standard / far: how far the flyover camera trails behind the moving point. */
export function VideoCameraDistanceControls({ value, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <ShareOptionRow label={t('video.cameraDistance')}>
      <SegmentedControl
        size="xs"
        value={value}
        data={CAMERA_DISTANCES.map(id => ({
          value: id,
          label: t(`video.cameraDistances.${id}`),
        }))}
        onChange={next => onChange(next as FlyoverCameraDistance)}
      />
    </ShareOptionRow>
  )
}
