'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import type { ShareRenderData } from '@/lib/shareImage/types'
import type { TrailElevationProfile } from '@/lib/trailStory/playbar'
import classes from './CameraTimeline.module.scss'
import { SuggestionMarks } from './SuggestionMarks'
import { TimelineBlock } from './TimelineBlock'
import type { useTimelineGestures } from './useTimelineGestures'

/** Rough width (px) of one character of a part's name, to drop a name that would not fit. */
const CHAR_PX = 8

interface Props {
  editor: CameraViewEditor;
  data: ShareRenderData;
  gestures: ReturnType<typeof useTimelineGestures>;
  profile: TrailElevationProfile | null;
  contentWidth: number;
  /** What the scroller shows at once. */
  viewWidth: number;
  compact: boolean;
}

/** The track: the altitude profile, the parts that take no views, the turns and the views. */
export function TimelineTrack({ editor, data, gestures, profile, contentWidth, viewWidth, compact }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const { totalMs, travel, region, placed, ramps, selected } = editor
  const xAt = (ms: number) => (ms / totalMs) * contentWidth

  const line = profile?.points.map(p => `${((p.timeMs / totalMs) * 100).toFixed(2)},${(58 - (p.level * 46)).toFixed(1)}`)
  const area = line && `${((travel.startMs / totalMs) * 100).toFixed(2)},60 ${line.join(' ')} ${((travel.endMs / totalMs) * 100).toFixed(2)},60`

  const zones = [
    {
      name: t('intro'),
      from: 0,
      to: region.startMs,
    },
    {
      name: t('outro'),
      from: region.endMs,
      to: totalMs,
    },
  ]
  const turns = placed.flatMap((view, i) => {
    const ramp = ramps[i]
    const into = {
      key: `in-${view.id}`,
      from: ramp.inStartMs,
      to: view.startMs,
      className: ramp.direct ? classes.turn : classes.rampIn,
    }
    // A direct turn to the next view is drawn as that view's way in.
    return ramps[i + 1]?.direct
      ? [into]
      : [into, {
        key: `out-${view.id}`,
        from: view.endMs,
        to: ramp.outEndMs,
        className: classes.rampOut,
      }]
  })
  const trackRef = useRef<HTMLDivElement>(null)
  /** A suggestion was picked from the keyboard; its mark is gone, so the focus moves to the new view. */
  const focusNext = useRef(false)
  useEffect(() => {
    if (focusNext.current && selected) {
      focusNext.current = false
      trackRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus()
    }
  })

  return (
    <div
      ref={trackRef}
      className={clsx('relative h-16', classes.track)}
      {...gestures.scrubHandlers(false)}
      onClick={gestures.handleTrackClick}
    >
      {area && (
        <svg
          aria-hidden
          viewBox="0 0 100 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
        >
          <polygon
            points={area}
            fill="var(--mantine-color-white)"
          />
        </svg>
      )}
      {zones.map(zone => (
        <div
          key={zone.from}
          className={clsx('pointer-events-none absolute inset-y-0 flex items-center justify-center overflow-hidden text-xs whitespace-nowrap', classes.dim)}
          style={{
            left: xAt(zone.from),
            width: xAt(zone.to - zone.from),
          }}
        >
          {xAt(zone.to - zone.from) >= zone.name.length * CHAR_PX ? zone.name : ''}
        </div>
      ))}
      {turns.map(turn => (
        <div
          key={turn.key}
          aria-hidden
          className={clsx('pointer-events-none absolute inset-y-0.5', turn.className)}
          style={{
            left: xAt(turn.from),
            width: xAt(turn.to - turn.from),
          }}
        />
      ))}
      {/* Before the views, which cover a mark where they meet. */}
      <SuggestionMarks
        editor={editor}
        data={data}
        contentWidth={contentWidth}
        onPick={(keyboard) => {
          focusNext.current = keyboard
        }}
      />
      {placed.map((view, i) => (
        <TimelineBlock
          key={view.id}
          index={i + 1}
          left={xAt(view.startMs)}
          width={xAt(view.endMs - view.startMs)}
          range={view}
          totalMs={totalMs}
          selected={selected?.id === view.id}
          onPointerDown={(event, mode) => gestures.startDrag(event, mode, view)}
          onSelect={() => gestures.selectByClick(view.id)}
          onKeyDown={(event, mode) => gestures.handleViewKey(event, mode, view)}
        />
      ))}
      {!placed.length && contentWidth > 0 && (
        // Along the bottom, under the chips of the suggestions, and as wide as what is in sight at first.
        <div
          className="pointer-events-none absolute bottom-0.5 left-0 flex justify-center text-xs font-medium whitespace-nowrap lg:text-sm"
          style={{ width: compact ? viewWidth : contentWidth }}
        >
          {t(compact ? 'guideCompact' : 'guide')}
        </div>
      )}
    </div>
  )
}
