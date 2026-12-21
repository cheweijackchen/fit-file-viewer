'use client'

import { Accordion, Button, SegmentedControl, Slider, Text } from '@mantine/core'
import { IconAdjustmentsHorizontal } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { NO_STATS_OFFSET, STATS_ARRANGEMENTS, STATS_OFFSET_RANGE } from '@/lib/shareVideo/statsPosition'
import type { StatsArrangement, StatsOffset, StatsPosition } from '@/lib/shareVideo/types'
import { ShareOptionRow } from '../ShareOptionRow'

interface Props {
  /** The arrangements of the active template with their positions. */
  layouts: Record<StatsArrangement, readonly StatsPosition[]>;
  arrangement: StatsArrangement;
  position: StatsPosition;
  offset: StatsOffset;
  onArrangementChange: (value: StatsArrangement) => void;
  onPositionChange: (value: StatsPosition) => void;
  onOffsetChange: (value: StatsOffset) => void;
}

const OFFSET_AXES = ['x', 'y'] as const

/**
 * Slider value <-> offset. The offset is in canvas units (y grows downwards), but a slider dragged to the right
 * should move the stats up, so the vertical axis is mirrored. The mapping is its own inverse.
 */
function toSlider(axis: (typeof OFFSET_AXES)[number], value: number): number {
  return axis === 'y' ? -value : value
}

/** Arrangement (row / column) and position of the live stats, with a collapsed fine-tune section. */
export function VideoStatsPositionControls({ layouts, arrangement, position, offset, onArrangementChange, onPositionChange, onOffsetChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  // Renderers (a WebGL map) are rebuilt only for the released value; the sliders follow the drag through `draft`.
  const [draft, setDraft] = useState<StatsOffset | null>(null)
  const shown = draft ?? offset
  const moved = offset.x !== 0 || offset.y !== 0

  return (
    <div className="flex flex-col gap-2">
      <ShareOptionRow label={t('video.statsArrangement')}>
        <SegmentedControl
          size="xs"
          value={arrangement}
          data={STATS_ARRANGEMENTS.map(id => ({
            value: id,
            label: t(`video.statsArrangements.${id}`),
          }))}
          onChange={(next) => {
            setDraft(null)
            onArrangementChange(next as StatsArrangement)
          }}
        />
      </ShareOptionRow>
      <ShareOptionRow label={t('video.statsPosition')}>
        <SegmentedControl
          size="xs"
          value={position}
          data={layouts[arrangement].map(id => ({
            value: id,
            label: t(`video.statsPositions.${id}`),
          }))}
          onChange={(next) => {
            setDraft(null)
            onPositionChange(next as StatsPosition)
          }}
        />
      </ShareOptionRow>
      <Accordion
        variant="contained"
        radius="md"
        chevronPosition="right"
        classNames={{
          control: 'py-1',
          content: 'flex flex-col gap-3',
        }}
      >
        <Accordion.Item value="offset">
          <Accordion.Control icon={<IconAdjustmentsHorizontal size={16} />}>
            <Text
              size="sm"
              fw={500}
            >{t('video.statsOffset.toggle')}</Text>
          </Accordion.Control>
          <Accordion.Panel>
            {OFFSET_AXES.map(axis => (
              <div
                key={axis}
                className="flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-3">
                  <Text size="sm">{t(`video.statsOffset.${axis}`)}</Text>
                  <Text
                    size="sm"
                    c="dimmed"
                    className="tabular-nums"
                  >{toSlider(axis, shown[axis])}</Text>
                </div>
                <Slider
                  min={-STATS_OFFSET_RANGE[axis]}
                  max={STATS_OFFSET_RANGE[axis]}
                  step={10}
                  value={toSlider(axis, shown[axis])}
                  label={null}
                  thumbLabel={t(`video.statsOffset.${axis}`)}
                  onChange={next => setDraft({
                    ...shown,
                    [axis]: toSlider(axis, next),
                  })}
                  onChangeEnd={(next) => {
                    onOffsetChange({
                      ...shown,
                      [axis]: toSlider(axis, next),
                    })
                    setDraft(null)
                  }}
                />
              </div>
            ))}
            <div className="flex justify-end">
              <Button
                variant="default"
                size="compact-xs"
                disabled={!moved}
                onClick={() => {
                  setDraft(null)
                  onOffsetChange(NO_STATS_OFFSET)
                }}
              >{t('video.statsOffset.reset')}</Button>
            </div>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </div>
  )
}
