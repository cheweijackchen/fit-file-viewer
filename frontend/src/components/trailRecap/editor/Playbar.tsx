'use client'

import { ActionIcon, Slider } from '@mantine/core'
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useSyncExternalStore } from 'react'
import { formatClock } from '@/components/trailStory/playbar/formatClock'
import type { Playhead } from '@/lib/shareVideo/playhead'
import { FOCUS_RING } from '../focusRing'

const SEEK_STEP_MS = 100
/** The bar moves in steps this small: finer ones could not be seen, only rendered. */
const TIME_STEP_MS = 50

interface Props {
  playhead: Playhead;
  durationMs: number;
}

/** Play / pause, a draggable position and the time, below a video preview. */
export function Playbar({ playhead, durationMs }: Props) {
  const t = useTranslations('fit-file-viewer.share.video')
  const tRecap = useTranslations('trail-recap.preview')
  const playing = useSyncExternalStore(playhead.subscribe, playhead.isPlaying, playhead.isPlaying)
  const getShownTime = () => Math.min(durationMs, Math.round(playhead.getTime() / TIME_STEP_MS) * TIME_STEP_MS)
  const timeMs = useSyncExternalStore(playhead.subscribe, getShownTime, getShownTime)

  return (
    <div className="flex w-full items-center gap-3">
      <ActionIcon
        variant="default"
        size={44}
        radius="xl"
        className={clsx('border-(--mantine-color-text)! bg-(--mantine-color-text)! text-(--mantine-color-body)!', FOCUS_RING)}
        aria-label={playing ? t('pause') : t('play')}
        onClick={() => (playing ? playhead.pause() : playhead.play(durationMs))}
      >
        {playing ? <IconPlayerPauseFilled size={20} /> : <IconPlayerPlayFilled size={20} />}
      </ActionIcon>
      <Slider
        className="min-w-0 flex-1"
        min={0}
        max={durationMs}
        step={SEEK_STEP_MS}
        value={timeMs}
        label={null}
        // Read out in seconds.
        scale={value => Math.round(value / 100) / 10}
        thumbLabel={tRecap('position')}
        onChange={value => playhead.seek(value, durationMs)}
      />
      <span
        data-testid="playbar-time"
        className="shrink-0 font-mono text-[13px] whitespace-nowrap tabular-nums"
      >
        {`${formatClock(timeMs)} / ${formatClock(durationMs)}`}
      </span>
    </div>
  )
}
