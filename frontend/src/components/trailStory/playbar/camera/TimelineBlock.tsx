'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { CAMERA_VIEW_HOLD_MS, type TimeRange } from '@/lib/shareVideo/flyover/cameraViews'
import type { ViewDragMode } from '@/lib/trailStory/cameraTimeline'
import classes from './CameraTimeline.module.scss'

/** A block narrower than this still gets this much to press on, and its handles start outside it. */
const MIN_HIT_PX = 28
/** From this width the seconds fit between the handles: a two second view on a phone. */
const SECONDS_WIDTH_PX = 44

interface Props {
  id: string;
  index: number;
  left: number;
  width: number;
  range: TimeRange;
  totalMs: number;
  selected: boolean;
  onPointerDown: (event: React.PointerEvent, mode: ViewDragMode) => void;
  onSelect: () => void;
  onKeyDown: (event: React.KeyboardEvent, mode: ViewDragMode) => void;
}

/** One camera view on the track: the block is the time it holds, its handles move the two ends. */
export function TimelineBlock({ id, index, left, width, range, totalMs, selected, onPointerDown, onSelect, onKeyDown }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const hitWidth = Math.max(width, MIN_HIT_PX)
  const hitLeft = left - ((hitWidth - width) / 2)
  const holdMs = range.endMs - range.startMs
  const hold = (holdMs / 1000).toFixed(1)
  const time = (range.startMs / 1000).toFixed(1)
  const handles = [
    {
      mode: 'start' as const,
      label: t('startHandle', { index }),
      valueText: t('startValue', {
        time,
        hold,
      }),
      value: range.startMs / 1000,
      min: 0,
      max: totalMs / 1000,
      style: { left: hitLeft },
      className: '-translate-x-[calc(100%-4px)] justify-end',
    },
    {
      mode: 'end' as const,
      label: t('endHandle', { index }),
      valueText: t('endValue', { hold }),
      value: holdMs / 1000,
      min: CAMERA_VIEW_HOLD_MS.min / 1000,
      max: CAMERA_VIEW_HOLD_MS.max / 1000,
      style: { left: hitLeft + hitWidth },
      className: '-translate-x-1 justify-start',
    },
  ]

  return (
    <div className={clsx(classes.view, selected && classes.selected)}>
      <div
        aria-hidden
        className={clsx('pointer-events-none absolute inset-y-0.5 flex flex-col items-center justify-center gap-1.5 overflow-hidden rounded-md text-sm leading-none font-bold whitespace-nowrap', selected ? 'z-10' : 'z-2', classes.block)}
        style={{
          left,
          width,
        }}
      >
        {width >= 10 && <span>{index}</span>}
        {/* Below the number: side by side, "1" and "2.0" read as 12.0. Not monospaced, which is too wide for a phone. */}
        {width >= SECONDS_WIDTH_PX && <span className="text-xs leading-none font-medium tabular-nums">{t('seconds', { value: hold })}</span>}
      </div>
      <div
        role="button"
        data-view-id={id}
        tabIndex={0}
        aria-pressed={selected}
        aria-label={t('block', {
          index,
          hold,
        })}
        className={clsx('absolute inset-y-0.5 rounded-md', selected ? 'z-10' : 'z-2', classes.hit)}
        style={{
          left: hitLeft,
          width: hitWidth,
        }}
        onPointerDown={event => onPointerDown(event, 'move')}
        onClick={(event) => {
          event.stopPropagation()
          onSelect()
        }}
        onKeyDown={event => onKeyDown(event, 'move')}
      />
      {handles.map(handle => (
        <div
          key={handle.mode}
          role="slider"
          tabIndex={0}
          aria-label={handle.label}
          aria-valuemin={handle.min}
          aria-valuemax={handle.max}
          aria-valuenow={Number(handle.value.toFixed(1))}
          aria-valuetext={handle.valueText}
          className={clsx(
            'absolute inset-y-0 flex w-3.5 items-center pointer-coarse:w-11',
            selected ? 'z-20' : 'z-3 pointer-coarse:hidden',
            handle.className,
            classes.handle,
          )}
          style={handle.style}
          onPointerDown={event => onPointerDown(event, handle.mode)}
          onClick={(event) => {
            event.stopPropagation()
            onSelect()
          }}
          onKeyDown={event => onKeyDown(event, handle.mode)}
        >
          <span className={clsx('h-9 w-1.5 rounded-full', classes.grip)} />
        </div>
      ))}
    </div>
  )
}
