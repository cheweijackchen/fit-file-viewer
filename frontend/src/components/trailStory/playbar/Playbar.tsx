'use client'

import { ActionIcon } from '@mantine/core'
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef } from 'react'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { computeElevationProfile, computePlaybarSections } from '@/lib/trailStory/playbar'
import { formatClock } from './formatClock'
import classes from './Playbar.module.scss'
import { PlaybarTimeline } from './PlaybarTimeline'

const DRAG_STEP_MS = 100
const KEY_STEP_MS = 1000
const KEY_DIRECTIONS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
}

interface Props {
  className?: string;
  data: ShareRenderData;
  durationMs: number;
  /** Merges the parts after the travel into one (narrow screens). */
  compact: boolean;
  isPlaying: boolean;
  disabled: boolean;
  onToggle: () => void;
  onSeek: (tMs: number) => void;
  getTime: () => number;
  subscribeTime: (listener: (tMs: number) => void) => () => void;
}

export function Playbar({
  className, data, durationMs, compact, isPlaying, disabled, onToggle, onSeek, getTime, subscribeTime,
}: Props) {
  const t = useTranslations('trail-story.playbar')
  const inputRef = useRef<HTMLInputElement>(null)
  const clockRef = useRef<HTMLSpanElement>(null)
  const sections = useMemo(() => computePlaybarSections(durationMs, { compact }), [durationMs, compact])
  const profile = useMemo(() => computeElevationProfile(data, durationMs), [data, durationMs])

  // Per-frame updates go straight to the DOM: re-rendering React 60 times a second is not needed.
  useEffect(() => subscribeTime((tMs) => {
    const input = inputRef.current
    if (input) {
      input.value = String(Math.round(tMs))
      input.style.setProperty('--progress', `${(tMs / durationMs) * 100}%`)
      input.setAttribute('aria-valuetext', `${formatClock(tMs)} / ${formatClock(durationMs)}`)
    }
    if (clockRef.current) {
      clockRef.current.textContent = formatClock(tMs)
    }
  }), [subscribeTime, durationMs])

  function handleKeyDown(event: React.KeyboardEvent) {
    const direction = KEY_DIRECTIONS[event.key]
    if (direction) {
      event.preventDefault()
      onSeek(getTime() + (direction * KEY_STEP_MS))
    }
  }

  return (
    <div className={clsx('flex shrink-0 items-center gap-3 px-3 lg:h-22 lg:gap-4 lg:border-0 lg:border-t lg:border-solid lg:border-(--ts-border) lg:bg-(--ts-surface) lg:px-4', 'max-lg:h-18 max-lg:rounded-2xl max-lg:bg-[color-mix(in_srgb,var(--ts-surface)_80%,transparent)] max-lg:shadow-md max-lg:backdrop-blur-md max-lg:[--ts-unplayed:light-dark(var(--mantine-color-stone-5),var(--mantine-color-dark-2))]', className)}>
      <ActionIcon
        size={44}
        radius="xl"
        disabled={disabled}
        aria-label={isPlaying ? t('pause') : t('play')}
        onClick={onToggle}
      >
        {isPlaying ? <IconPlayerPauseFilled size={20} /> : <IconPlayerPlayFilled size={20} />}
      </ActionIcon>
      <div className="flex min-w-0 flex-1 flex-col">
        <PlaybarTimeline
          sections={sections}
          profile={profile}
          subscribeTime={subscribeTime}
        />
        <input
          ref={inputRef}
          type="range"
          className={classes.range}
          min={0}
          max={durationMs}
          step={DRAG_STEP_MS}
          defaultValue={0}
          disabled={disabled}
          aria-label={t('position')}
          onChange={event => onSeek(Number(event.currentTarget.value))}
          onKeyDown={handleKeyDown}
        />
      </div>
      <span className="font-mono text-sm font-medium whitespace-nowrap">
        <span ref={clockRef}>0:00</span>
        <span className="text-(--ts-muted)">
          {' / '}
          {formatClock(durationMs)}
        </span>
      </span>
    </div>
  )
}
