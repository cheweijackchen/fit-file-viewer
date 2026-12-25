'use client'

import { useElementSize } from '@mantine/hooks'
import clsx from 'clsx'
import { type ComponentProps, useEffect, useMemo } from 'react'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { computeElevationProfile } from '@/lib/trailStory/playbar'
import { resolvePartSeconds, resolveTrailTravelPacing } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { CameraTimeline } from './CameraTimeline'
import classes from './CameraTimeline.module.scss'
import { TimelineTab } from './TimelineTab'
import { Playbar } from '../Playbar'
import barClasses from '../Playbar.module.scss'

interface Props extends Omit<ComponentProps<typeof Playbar>, 'className' | 'docked'> {
  className?: string;
  editor: CameraViewEditor;
  expanded: boolean;
  /** The camera takes no views, so there is no tab to unfold the timeline with. */
  tabHidden: boolean;
  onToggleExpanded: () => void;
  onHeight: (height: number) => void;
  onTabWidth: (width: number) => void;
}

/** The playbar with the camera view timeline that unfolds above it, and the tab that unfolds it. */
export function CameraDock({ className, editor, expanded, tabHidden, onToggleExpanded, onHeight, onTabWidth, ...playbar }: Props) {
  const { ref, height } = useElementSize()
  // The tab grows with the counts on it.
  const { ref: tabRef, width: tabWidth } = useElementSize()
  const flash = useTrailStoryStore.use.cameraTimelineFlash()
  const { endCameraTimelineFlash } = useTrailStoryActions()
  const { data, timelineParts, travelPacing, compact, disabled } = playbar
  const { totalMs, placed, unplaced } = editor
  const profile = useMemo(() => computeElevationProfile(data, totalMs, undefined, {
    parts: resolvePartSeconds(timelineParts),
    travelPacing: resolveTrailTravelPacing(travelPacing, data),
  }), [data, totalMs, timelineParts, travelPacing])

  useEffect(() => {
    if (height) {
      // Plus the border, which the content size leaves out.
      onHeight(Math.ceil(height) + (expanded ? 2 : 0))
    }
  }, [height, expanded, onHeight])

  useEffect(() => onTabWidth(Math.ceil(tabWidth)), [tabWidth, onTabWidth])

  return (
    <div className={className}>
      <div
        ref={tabRef}
        className="absolute bottom-full left-4"
      >
        {/* The box stays: its size is measured from the first mount on. */}
        {!tabHidden && (
          <TimelineTab
            expanded={expanded}
            count={placed.length}
            unplaced={unplaced.length}
            disabled={disabled}
            onToggle={onToggleExpanded}
          />
        )}
      </div>
      <div
        ref={ref}
        className={clsx(expanded && ['relative rounded-2xl', barClasses.bar])}
      >
        {expanded && flash > 0 && (
          <div
            key={flash}
            aria-hidden
            className={clsx('pointer-events-none absolute inset-0 z-10 rounded-2xl', classes.highlight)}
            onAnimationEnd={endCameraTimelineFlash}
          />
        )}
        {expanded && (
          <CameraTimeline
            editor={editor}
            data={data}
            compact={compact}
            isPlaying={playbar.isPlaying}
            profile={profile}
            subscribeTime={playbar.subscribeTime}
            onSeek={playbar.onSeek}
          />
        )}
        <Playbar
          {...playbar}
          docked={expanded}
        />
      </div>
    </div>
  )
}
