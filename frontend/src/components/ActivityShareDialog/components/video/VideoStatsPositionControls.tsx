'use client'

import { Button, Collapse, SegmentedControl, Slider, Text } from '@mantine/core'
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react'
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

/** Arrangement (row / column) and position of the live stats, with a collapsed fine-tune section. */
export function VideoStatsPositionControls({ layouts, arrangement, position, offset, onArrangementChange, onPositionChange, onOffsetChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const [opened, setOpened] = useState(false)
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
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="subtle"
          color="gray"
          size="compact-xs"
          leftSection={opened ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
          aria-expanded={opened}
          onClick={() => setOpened(previous => !previous)}
        >{t('video.statsOffset.toggle')}</Button>
        {moved && (
          <Button
            variant="subtle"
            color="gray"
            size="compact-xs"
            onClick={() => {
              setDraft(null)
              onOffsetChange(NO_STATS_OFFSET)
            }}
          >{t('video.statsOffset.reset')}</Button>
        )}
      </div>
      <Collapse in={opened}>
        <div className="flex flex-col gap-3 pb-2">
          {(['x', 'y'] as const).map(axis => (
            <div
              key={axis}
              className="flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-3">
                <Text
                  size="sm"
                  fw={500}
                >{t(`video.statsOffset.${axis}`)}</Text>
                <Text
                  size="sm"
                  c="dimmed"
                  className="tabular-nums"
                >{shown[axis]}</Text>
              </div>
              <Slider
                min={-STATS_OFFSET_RANGE[axis]}
                max={STATS_OFFSET_RANGE[axis]}
                step={10}
                value={shown[axis]}
                label={null}
                thumbLabel={t(`video.statsOffset.${axis}`)}
                onChange={next => setDraft({
                  ...shown,
                  [axis]: next 
                })}
                onChangeEnd={(next) => {
                  onOffsetChange({
                    ...shown,
                    [axis]: next 
                  })
                  setDraft(null)
                }}
              />
            </div>
          ))}
        </div>
      </Collapse>
    </div>
  )
}
