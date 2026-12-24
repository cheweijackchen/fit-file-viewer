import type { LayerSpecification, SourceSpecification } from 'maplibre-gl'
import { TERRARIUM_TILES } from '../../mapTiles'
import type { FlyoverBaseMap } from '../types'

/** Contour lines of the flyover map, generated in the browser from the same Terrarium tiles as the 3D terrain. */
export const SOURCE_CONTOUR = 'flyover-contour'
export const LAYER_CONTOUR_LINE = 'flyover-contour-line'
const CONTOUR_SOURCE_LAYER = 'contours'
/** [interval, index interval] in meters from each zoom on. Preview and export differ by a zoom level, so few steps. */
export const THRESHOLDS: Record<number, [number, number]> = {
  9: [250, 1000],
  11: [100, 500],
}
/** Elevation figures are written on the multiples of this (see contourMarks). */
// Must be a multiple of every line interval above, or figures land where no line is drawn.
export const CONTOUR_LABEL_INTERVAL_M = 500
/** Sizes for a 1920 px tall frame. */
export const CONTOUR_LINE_WIDTH = 1.8
export const CONTOUR_INDEX_WIDTH = 3

let tiles: Promise<string> | null = null

/** Sets up the contour generator once per page (only in the browser) and returns its tile URL. */
export function loadContourTiles(): Promise<string> {
  tiles ??= Promise.all([import('maplibre-contour'), import('maplibre-gl')]).then(([contour, maplibre]) => {
    const source = new contour.default.DemSource({
      // Its own protocol name: other maps of the app register the default one.
      id: 'flyover-dem',
      url: TERRARIUM_TILES,
      encoding: 'terrarium',
      maxzoom: 13,
      worker: true,
    })
    source.setupMaplibre((maplibre as unknown as { default?: typeof maplibre; }).default ?? maplibre)
    return source.contourProtocolUrl({
      thresholds: THRESHOLDS,
      elevationKey: 'ele',
      levelKey: 'level',
      contourLayer: CONTOUR_SOURCE_LAYER,
    })
  }).catch((error: unknown) => {
    tiles = null
    throw error
  })
  return tiles
}

export function contourSource(url: string): SourceSpecification {
  return {
    type: 'vector',
    tiles: [url],
    // The terrain source's: a lower one makes MapLibre overscale the tiles, which 3D terrain cannot place.
    maxzoom: 15,
  }
}

/** Colors belong to the video picture: light on imagery, brown on the light standard map. */
export function contourPaint(baseMap: FlyoverBaseMap) {
  return baseMap === 'satellite'
    ? {
      line: '#ffe9b8',
      opacity: 0.7,
    }
    : {
      line: '#8a6431',
      opacity: 0.75,
    }
}

/**
 * The contour lines. Their elevation figures are not a MapLibre layer (line labels are hidden by high terrain on this
 * map, see labelLayout): the video draws them with the other labels.
 */
export function contourLayers(baseMap: FlyoverBaseMap): LayerSpecification[] {
  const paint = contourPaint(baseMap)
  return [{
    id: LAYER_CONTOUR_LINE,
    type: 'line',
    source: SOURCE_CONTOUR,
    'source-layer': CONTOUR_SOURCE_LAYER,
    paint: {
      'line-color': paint.line,
      'line-opacity': paint.opacity,
      'line-width': ['match', ['get', 'level'], 1, CONTOUR_INDEX_WIDTH, CONTOUR_LINE_WIDTH],
    },
  }]
}
