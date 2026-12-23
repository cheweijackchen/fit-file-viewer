/** Raster tile sources and terrain settings shared by every MapLibre map of the app. */
export const SATELLITE_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'

export const TERRARIUM_TILES =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'

/** The default, and what every map outside Trail Story draws. */
export const TERRAIN_EXAGGERATION = 1.5
