import type { StateCreator } from 'zustand'
import type { ImageBackgroundKind } from '@/components/ActivityShareDialog/useShareSettings'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import type { ShareColor, ShareTextColorId } from '@/lib/shareImage/types'
import { getDefaultStatKeys } from '@/lib/shareVideo/statSelection'
import type { StatsPlacementChoice } from '@/lib/shareVideo/statsPosition'
import type {
  FlyoverCameraDistance,
  ShareStatKey,
  ShareVideoTemplateId,
  StatsOffset,
  VideoBackgroundKind,
  VideoTrackPosition,
} from '@/lib/shareVideo/types'
import type { TemplateFilter, TrailRecapTemplateId } from '@/lib/trailRecap/templates'

/** `upload` asks for a route; `gallery` is the template wall for it; `preview` is the phone-only page of one template. */
export type TrailRecapStage = 'upload' | 'gallery' | 'preview'

/**
 * The look shared by the thumbnails, the preview and the output; defaults match the viewer's share dialog.
 * The background photo is not kept here (see useBackgroundImage).
 */
export interface TrailRecapSettings {
  color: ShareColor;
  /** Image templates, and videos over a photo (light / dark videos pick it themselves). */
  textColor: ShareTextColorId;
  imageBackground: ImageBackgroundKind;
  videoBackground: VideoBackgroundKind;
  showTitle: boolean;
  titleText: string;
  statKeys: ShareStatKey[];
  /** Per template; a missing one uses the template's default length. */
  durations: Partial<Record<ShareVideoTemplateId, number>>;
  trackPosition: VideoTrackPosition;
  cameraDistance: FlyoverCameraDistance;
  statsPlacements: Partial<Record<ShareVideoTemplateId, StatsPlacementChoice>>;
  statsOffsets: Partial<Record<ShareVideoTemplateId, StatsOffset>>;
}

export interface TrailRecapSlice {
  route: TrailRoute | null;
  stage: TrailRecapStage;
  filter: TemplateFilter;
  /** Null until the user picks one; the desktop layout then shows the first of the wall. */
  templateId: TrailRecapTemplateId | null;
  settings: TrailRecapSettings;
  actions: {
    /** A new route always starts at the template wall, with fresh settings. */
    setRoute: (route: TrailRoute) => void;
    /** Drops the route and goes back to the upload page. */
    removeRoute: () => void;
    setFilter: (filter: TemplateFilter) => void;
    selectTemplate: (templateId: TrailRecapTemplateId) => void;
    openPreview: (templateId: TrailRecapTemplateId) => void;
    closePreview: () => void;
    updateSettings: (patch: Partial<TrailRecapSettings>) => void;
  };
}

type TrailRecapData = Omit<TrailRecapSlice, 'actions'>

const DEFAULT_SETTINGS: TrailRecapSettings = {
  color: {
    kind: 'preset',
    id: 'brand',
  },
  textColor: 'white',
  imageBackground: 'transparent',
  videoBackground: 'light',
  showTitle: false,
  titleText: '',
  statKeys: [],
  durations: {},
  trackPosition: 'center',
  cameraDistance: 'standard',
  statsPlacements: {},
  statsOffsets: {},
}

const INITIAL_STATE: TrailRecapData = {
  route: null,
  stage: 'upload',
  filter: 'all',
  templateId: null,
  settings: DEFAULT_SETTINGS,
}

export const createTrailRecapSlice: StateCreator<TrailRecapSlice> = set => ({
  ...INITIAL_STATE,
  actions: {
    setRoute: route => set({
      ...INITIAL_STATE,
      route,
      stage: 'gallery',
      settings: {
        ...DEFAULT_SETTINGS,
        titleText: route.name,
        statKeys: getDefaultStatKeys(route.data.stats),
      },
    }),
    removeRoute: () => set(INITIAL_STATE),
    setFilter: filter => set({ filter }),
    selectTemplate: templateId => set({ templateId }),
    openPreview: templateId => set({
      templateId,
      stage: 'preview',
    }),
    closePreview: () => set({ stage: 'gallery' }),
    updateSettings: patch => set(state => ({
      settings: {
        ...state.settings,
        ...patch,
      },
    })),
  },
})
