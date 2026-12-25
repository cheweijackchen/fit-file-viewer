import type { StateCreator } from 'zustand'
import { getFlyoverDefaultDurationMs } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { limitStatKeys } from '@/lib/shareVideo/statSelection'
import type { TrailRoute } from '@/lib/trailStory/buildRoute'
import { repaceCameraViews } from '@/lib/trailStory/cameraTimeline'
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
  /** The camera view being adjusted. */
  selectedCameraViewId: string | null;
  /** The camera view timeline is unfolded. */
  cameraTimelineOpen: boolean;
  /** Counts the requests to point the timeline out; 0 when there is none to show. */
  cameraTimelineFlash: number;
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
    selectCameraView: (id: string | null) => void;
    setCameraTimelineOpen: (open: boolean) => void;
    /** Unfolds the timeline and points it out. */
    flashCameraTimeline: () => void;
    endCameraTimelineFlash: () => void;
  };
}

type TrailStoryData = Omit<TrailStorySlice, 'actions'>

const INITIAL_STATE: TrailStoryData = {
  ...DEFAULT_TRAIL_STORY_SETTINGS,
  route: null,
  activeStep: 'route',
  infoOpen: false,
  selectedCameraViewId: null,
  cameraTimelineOpen: false,
  cameraTimelineFlash: 0,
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
      cameraViews: [],
      selectedCameraViewId: null,
      durationMs: getFlyoverDefaultDurationMs(route.data.stats.distanceKm),
    }),
    removeRoute: () => set({
      route: null,
      title: DEFAULT_TRAIL_STORY_SETTINGS.title,
      cameraViews: [],
      selectedCameraViewId: null,
    }),
    setActiveStep: activeStep => set({ activeStep }),
    toggleStep: step => set(state => ({ activeStep: state.activeStep === step ? null : step })),
    setInfoOpen: infoOpen => set({ infoOpen }),
    updateSettings: patch => set((state) => {
      const next = sanitize(patch)
      if (next.travelPacing && state.route) {
        return {
          ...next,
          cameraViews: repaceCameraViews(next.cameraViews ?? state.cameraViews, state.route.data, state.travelPacing, next.travelPacing),
        }
      }
      return next
    }),
    selectCameraView: selectedCameraViewId => set({ selectedCameraViewId }),
    setCameraTimelineOpen: cameraTimelineOpen => set({
      cameraTimelineOpen,
      cameraTimelineFlash: 0,
    }),
    flashCameraTimeline: () => set(state => ({
      cameraTimelineOpen: true,
      cameraTimelineFlash: state.cameraTimelineFlash + 1,
    })),
    endCameraTimelineFlash: () => set({ cameraTimelineFlash: 0 }),
    reset: () => set(INITIAL_STATE),
  },
})
