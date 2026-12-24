import type { FlyoverBaseMap } from '@/lib/shareVideo/types'
import type { TrailStorySettings } from './settings'

export type MapSourceId = FlyoverBaseMap | 'names' | 'terrain'

type Params = Pick<TrailStorySettings, 'terrainEnabled' | 'peakLabels' | 'placeNames' | 'contourLines'> & {
  /** The basemap on screen. */
  baseMap: FlyoverBaseMap;
  hasRoute: boolean;
}

/** The data sources of the map on screen. */
export function getMapSources({ baseMap, hasRoute, terrainEnabled, peakLabels, placeNames, contourLines }: Params): MapSourceId[] {
  return [
    baseMap,
    // Names are only drawn around a route; the standard map's own credit already names OpenStreetMap.
    ...(hasRoute && baseMap === 'satellite' && (peakLabels || placeNames) ? ['names' as const] : []),
    // Contour lines are made from the elevation data too.
    ...(terrainEnabled || contourLines ? ['terrain' as const] : []),
  ]
}
