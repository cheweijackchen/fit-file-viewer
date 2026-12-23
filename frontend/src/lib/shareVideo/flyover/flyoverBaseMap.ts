import type { LayerSpecification, SourceSpecification, SpriteSpecification, StyleSpecification } from 'maplibre-gl'
import { VECTOR_STYLE_URL } from '@/constants/vectorMap'

/** Prefix of every source and layer the standard map adds, so they never clash with the flyover's own. */
export const BASE_PREFIX = 'flyover-base-'

const STYLE_TIMEOUT_MS = 10_000

/** The vector (standard) basemap, ready to be laid under the route. The satellite basemap needs none. */
export interface VectorBaseStyle {
  sources: Record<string, SourceSpecification>;
  layers: LayerSpecification[];
  sprite?: SpriteSpecification;
  glyphs?: string;
}

export function toBaseStyle({ sources, layers, sprite, glyphs }: StyleSpecification): VectorBaseStyle {
  return {
    sources: Object.fromEntries(Object.entries(sources).map(([id, source]) => [`${BASE_PREFIX}${id}`, source])),
    layers: layers.map(layer => ({
      ...layer,
      id: `${BASE_PREFIX}${layer.id}`,
      ...('source' in layer && layer.source && { source: `${BASE_PREFIX}${layer.source}` }),
    }) as LayerSpecification),
    sprite,
    glyphs,
  }
}

let loaded: VectorBaseStyle | null = null
let loading: Promise<VectorBaseStyle> | null = null

async function fetchStyle(): Promise<VectorBaseStyle> {
  const response = await fetch(VECTOR_STYLE_URL, { signal: AbortSignal.timeout(STYLE_TIMEOUT_MS) })
  if (!response.ok) {
    throw new Error(`Map style failed to load: ${response.status}`)
  }
  const style = await response.json() as Partial<StyleSpecification>
  if (!style.sources || !Array.isArray(style.layers)) {
    throw new Error('Map style is not a MapLibre style')
  }
  return toBaseStyle(style as StyleSpecification)
}

/** Fetched once per page; a failure is not kept, so the next call tries again. */
export function loadStandardStyle(): Promise<VectorBaseStyle> {
  loading ??= fetchStyle().then((style) => {
    loaded = style
    return style
  }, (error: unknown) => {
    loading = null
    throw error
  })
  return loading
}

/** The standard style if it has arrived already. */
export function getStandardStyle(): VectorBaseStyle | null {
  return loaded
}
