import type { StateCreator } from 'zustand'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'

/** `upload` asks for a route; `gallery` is the template wall for it. */
export type TrailRecapStage = 'upload' | 'gallery'

export interface TrailRecapSlice {
  route: TrailRoute | null;
  stage: TrailRecapStage;
  actions: {
    /** A new route always starts at the template wall. */
    setRoute: (route: TrailRoute) => void;
    /** Drops the route and goes back to the upload page. */
    removeRoute: () => void;
  };
}

type TrailRecapData = Omit<TrailRecapSlice, 'actions'>

const INITIAL_STATE: TrailRecapData = {
  route: null,
  stage: 'upload',
}

export const createTrailRecapSlice: StateCreator<TrailRecapSlice> = set => ({
  ...INITIAL_STATE,
  actions: {
    setRoute: route => set({
      route,
      stage: 'gallery',
    }),
    removeRoute: () => set(INITIAL_STATE),
  },
})
