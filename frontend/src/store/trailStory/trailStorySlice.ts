import type { StateCreator } from 'zustand'
import { getFlyoverDefaultDurationMs } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { limitStatKeys } from '@/lib/shareVideo/statSelection'
import type { TrailRoute } from '@/lib/trailStory/buildRoute'
import {
  clampCameraPitchDeg,
  clampDurationMs,
  clampLevel,
  clampTerrainExaggeration,
  clampTimelineParts,
  DEFAULT_TRAIL_STORY_SETTINGS,
  type TrailStorySettings,
} from '@/lib/trailStory/settings'

export const TRAIL_STORY_STEPS = ['route', 'time', 'style', 'map', 'camera', 'media', 'export'] as const
export type TrailStoryStep = typeof TRAIL_STORY_STEPS[number]

export interface TrailStorySlice extends TrailStorySettings {
  route: TrailRoute | null;
  /** Null = the settings panel is collapsed. */
  activeStep: TrailStoryStep | null;
  infoOpen: boolean;
  actions: {
    /** Keeps the settings; the title and video length become the new route's defaults. */
    setRoute: (route: TrailRoute) => void;
    /** Drops the route and the title it brought; every other setting stays. */
    removeRoute: () => void;
    setActiveStep: (step: TrailStoryStep | null) => void;
    /** Step icon click: opens that step, or collapses the panel when it is already open. */
    toggleStep: (step: TrailStoryStep) => void;
    setInfoOpen: (open: boolean) => void;
    updateSettings: (patch: Partial<TrailStorySettings>) => void;
    reset: () => void;
  };
}

type TrailStoryData = Omit<TrailStorySlice, 'actions'>

const INITIAL_STATE: TrailStoryData = {
  ...DEFAULT_TRAIL_STORY_SETTINGS,
  route: null,
  activeStep: 'route',
  infoOpen: false,
}

function sanitize(patch: Partial<TrailStorySettings>): Partial<TrailStorySettings> {
  return {
    ...patch,
    ...(patch.durationMs !== undefined && { durationMs: clampDurationMs(patch.durationMs) }),
    ...(patch.timelineParts && { timelineParts: clampTimelineParts(patch.timelineParts) }),
    ...(patch.trackWidthLevel !== undefined && { trackWidthLevel: clampLevel(patch.trackWidthLevel) }),
    ...(patch.markerSizeLevel !== undefined && { markerSizeLevel: clampLevel(patch.markerSizeLevel) }),
    ...(patch.cameraPitchDeg !== undefined && { cameraPitchDeg: clampCameraPitchDeg(patch.cameraPitchDeg) }),
    ...(patch.terrainExaggeration !== undefined && { terrainExaggeration: clampTerrainExaggeration(patch.terrainExaggeration) }),
    ...(patch.statKeys && { statKeys: limitStatKeys(patch.statKeys) }),
  }
}

export const createTrailStorySlice: StateCreator<TrailStorySlice> = set => ({
  ...INITIAL_STATE,
  actions: {
    setRoute: route => set({
      route,
      title: route.name,
      durationMs: getFlyoverDefaultDurationMs(route.data.stats.distanceKm),
    }),
    removeRoute: () => set({
      route: null,
      title: DEFAULT_TRAIL_STORY_SETTINGS.title,
    }),
    setActiveStep: activeStep => set({ activeStep }),
    toggleStep: step => set(state => ({ activeStep: state.activeStep === step ? null : step })),
    setInfoOpen: infoOpen => set({ infoOpen }),
    updateSettings: patch => set(sanitize(patch)),
    reset: () => set(INITIAL_STATE),
  },
})
