/** The part of MapLibre's terrain that every height lookup goes through. */
interface TerrainLookup {
  getElevation: (...args: never[]) => number;
}

/**
 * Runs `run` with failed terrain lookups answered by `fallbackM`. While tiles of another zoom level are loading,
 * MapLibre can throw a RangeError from any call that looks up a height, which would cost the whole frame.
 */
export function withTerrainFallback<T>(terrain: TerrainLookup | null | undefined, fallbackM: number, run: () => T): T {
  if (!terrain) {
    return run()
  }
  const original = terrain.getElevation
  terrain.getElevation = (...args) => {
    try {
      return original.apply(terrain, args)
    } catch (error) {
      if (error instanceof RangeError) {
        return fallbackM
      }
      throw error
    }
  }
  try {
    return run()
  } finally {
    terrain.getElevation = original
  }
}
