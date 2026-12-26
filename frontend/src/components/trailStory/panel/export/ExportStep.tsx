'use client'

import { useEffect, useRef } from 'react'
import type { TrailStoryOutput, TrailStorySupport, TrailStorySupports } from '@/hooks/trailStory/useTrailStoryCapability'
import type { TrailStoryExportState } from '@/hooks/trailStory/useTrailStoryExport'
import type { ShareVideoCapability } from '@/lib/shareVideo/types'
import type { VideoAspect, VideoQuality } from '@/lib/shareVideo/videoSize'
import type { TrailStoryFps } from '@/lib/trailStory/settings'
import { ExportDone } from './ExportDone'
import { ExportFailed } from './ExportFailed'
import { ExportIdle } from './ExportIdle'
import { ExportMaking } from './ExportMaking'
import { ExportUnsupported } from './ExportUnsupported'

export interface ExportStepProps {
  state: TrailStoryExportState;
  support: TrailStorySupport;
  unsupportedReason: ShareVideoCapability | null;
  supports: TrailStorySupports;
  hasRoute: boolean;
  /** The renderer is up to date with the settings. */
  ready: boolean;
  durationMs: number;
  aspect: VideoAspect;
  quality: VideoQuality;
  fps: TrailStoryFps;
  onOutputChange: (patch: Partial<TrailStoryOutput>) => void;
  onStart: () => void;
  onCancel: () => void;
  /** Back to the settings after done / failed. */
  onAdjust: () => void;
  onGoToRoute: () => void;
}

/** Marks the button that takes the focus when the export moves to the state showing it. */
export const EXPORT_FOCUS_ATTRIBUTE = 'data-export-focus'

export function ExportStep(props: ExportStepProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const status = props.state.status
  const previousStatusRef = useRef(status)

  // The button that was pressed is gone with the old state, which would drop the focus on the body.
  useEffect(() => {
    if (previousStatusRef.current === status) {
      return
    }
    previousStatusRef.current = status
    const container = containerRef.current
    const focused = document.activeElement
    // Leave the focus alone when the user has moved elsewhere in the page.
    if (container && (!focused || focused === document.body || container.contains(focused))) {
      container.querySelector<HTMLElement>(`[${EXPORT_FOCUS_ATTRIBUTE}]`)?.focus()
    }
  }, [status])

  return (
    <div ref={containerRef}>
      <ExportState {...props} />
    </div>
  )
}

function ExportState(props: ExportStepProps) {
  const { state, support, unsupportedReason, durationMs, onStart, onCancel, onAdjust } = props

  if (support === 'unsupported') {
    return <ExportUnsupported reason={unsupportedReason} />
  }
  if (state.status === 'making') {
    return (
      <ExportMaking
        state={state}
        onCancel={onCancel}
      />
    )
  }
  if (state.status === 'done') {
    return (
      <ExportDone
        file={state.file}
        durationMs={durationMs}
        onAdjust={onAdjust}
      />
    )
  }
  if (state.status === 'failed') {
    return (
      <ExportFailed
        progress={state.progress}
        ready={props.ready}
        onRetry={onStart}
        onAdjust={onAdjust}
      />
    )
  }
  return <ExportIdle {...props} />
}
