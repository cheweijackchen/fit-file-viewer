'use client'

import { Accordion, Button, SegmentedControl, Slider, Text } from '@mantine/core'
import { IconAdjustmentsHorizontal } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useState } from 'react'
import { NO_STATS_OFFSET, offsetToSlider, STATS_ARRANGEMENTS, statsSliderSpec, type StatsOffsetAxis } from '@/lib/shareVideo/statsPosition'
import type { StatsArrangement, StatsOffset, StatsOffsetBounds, StatsPosition } from '@/lib/shareVideo/types'
import { ShareOptionRow } from '../ShareOptionRow'
import classes from './VideoStatsPositionControls.module.scss'

interface Props {
  /** The arrangements of the active template with their positions. */
  layouts: Record<StatsArrangement, readonly StatsPosition[]>;
  arrangement: StatsArrangement;
  position: StatsPosition;
  offset: StatsOffset;
  /** How far the stats can move on each axis; null until it is measured (the sliders wait). */
  bounds: StatsOffsetBounds | null;
  onArrangementChange: (value: StatsArrangement) => void;
  onPositionChange: (value: StatsPosition) => void;
  onOffsetChange: (value: StatsOffset) => void;
}

const OFFSET_AXES: readonly StatsOffsetAxis[] = ['x', 'y']
const SLIDER_STEP = 10
const CENTER_MARK = [{ value: 0 }]
const NO_BOUNDS: StatsOffsetBounds = {
  x: [0, 0],
  y: [0, 0],
}

/** A signed distance for the value text: + = right / up, − = left / down. */
function formatSliderValue(value: number): string {
  const rounded = Math.round(value)
  return `${rounded > 0 ? '+' : (rounded < 0 ? '−' : '')}${Math.abs(rounded)} px`
}

/** Arrangement (row / column) and position of the live stats, with a collapsed fine-tune section. */
export function VideoStatsPositionControls({ layouts, arrangement, position, offset, bounds, onArrangementChange, onPositionChange, onOffsetChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  // Renderers (a WebGL map) are rebuilt only for the released value; the sliders follow the drag through `draft`.
  const [draft, setDraft] = useState<StatsOffset | null>(null)
  const shown = draft ?? offset
  const limits = bounds ?? NO_BOUNDS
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
            <Text
              size="xs"
              c="dimmed"
            >{t('video.statsOffset.unit')}</Text>
            {OFFSET_AXES.map((axis) => {
              const spec = statsSliderSpec(axis, limits[axis], SLIDER_STEP)
              const sliderValue = offsetToSlider(axis, shown[axis])
              // Percent positions on the symmetric track; the bar runs from the centre (50) to the thumb.
              const thumbPercent = ((sliderValue - spec.domain[0]) / (spec.domain[1] - spec.domain[0])) * 100
              return (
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
                    >{formatSliderValue(sliderValue)}</Text>
                  </div>
                  {/* The fill variables are inherited by the slider's bar (see the module's `.bar`). */}
                  <div style={{
                    '--stats-fill-start': Math.min(50, thumbPercent),
                    '--stats-fill-width': Math.abs(thumbPercent - 50),
                  } as CSSProperties}
                  >
                    <Slider
                      min={spec.min}
                      max={spec.max}
                      domain={spec.domain}
                      step={SLIDER_STEP}
                      value={sliderValue}
                      marks={CENTER_MARK}
                      disabled={!bounds}
                      classNames={{ bar: classes.bar }}
                      thumbLabel={t(`video.statsOffset.${axis}`)}
                      onChange={next => setDraft({
                        ...shown,
                        [axis]: offsetToSlider(axis, next),
                      })}
                      onChangeEnd={(next) => {
                        onOffsetChange({
                          ...shown,
                          [axis]: offsetToSlider(axis, next),
                        })
                        setDraft(null)
                      }}
                    />
                  </div>
                </div>
              )
            })}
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
