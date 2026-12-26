'use client'

import type { ReactNode } from 'react'
import { VideoCameraDistanceControls } from '@/components/ActivityShareDialog/components/video/VideoCameraDistanceControls'
import { VideoStatsPositionControls } from '@/components/ActivityShareDialog/components/video/VideoStatsPositionControls'
import { VideoTrackPositionControls } from '@/components/ActivityShareDialog/components/video/VideoTrackPositionControls'
import {
  applyStatsPlacement,
  chooseStatsArrangement,
  chooseStatsPosition,
  resolveStatsOffset,
  resolveStatsPlacementChoice,
  type StatsPlacementChoice,
} from '@/lib/shareVideo/statsPosition'
import type { StatsOffsetBounds, VideoTemplate } from '@/lib/shareVideo/types'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'

interface Props {
  template: VideoTemplate;
  settings: TrailRecapSettings;
  /** How far this template's stats can be moved; null until measured. */
  statsBounds: StatsOffsetBounds | null;
  /** Right below the camera distance. */
  cameraFooter?: ReactNode;
  onChange: (patch: Partial<TrailRecapSettings>) => void;
}

/** Where the stats and the track sit and how far the camera is, as far as the template lets the user choose. */
export function VideoPlacementSettings({ template, settings, statsBounds, cameraFooter, onChange }: Props) {
  const { id, statsLayouts } = template
  const { statsPlacements, statsOffsets } = settings

  // A new placement restarts the offset in the same update (the offset is relative to the old anchor).
  function changePlacement(next: StatsPlacementChoice | undefined) {
    const result = applyStatsPlacement(statsPlacements, statsOffsets, id, next)
    onChange({
      statsPlacements: result.placements,
      statsOffsets: result.offsets,
    })
  }

  return (
    <>
      {statsLayouts && (
        <VideoStatsPositionControls
          layouts={statsLayouts}
          {...resolveStatsPlacementChoice(statsLayouts, statsPlacements[id])}
          offset={resolveStatsOffset(statsOffsets[id])}
          bounds={statsBounds}
          onArrangementChange={arrangement => changePlacement(chooseStatsArrangement(statsLayouts, statsPlacements[id], arrangement))}
          onPositionChange={position => changePlacement(chooseStatsPosition(statsLayouts, statsPlacements[id], position))}
          onOffsetChange={offset => onChange({
            statsOffsets: {
              ...statsOffsets,
              [id]: offset,
            },
          })}
        />
      )}
      {template.supportsTrackPosition && (
        <VideoTrackPositionControls
          value={settings.trackPosition}
          onChange={trackPosition => onChange({ trackPosition })}
        />
      )}
      {template.supportsCameraDistance && (
        <div className="flex flex-col items-start">
          <div className="self-stretch">
            <VideoCameraDistanceControls
              value={settings.cameraDistance}
              onChange={cameraDistance => onChange({ cameraDistance })}
            />
          </div>
          {cameraFooter}
        </div>
      )}
    </>
  )
}
