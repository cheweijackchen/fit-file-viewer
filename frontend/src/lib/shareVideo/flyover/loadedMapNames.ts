/**
 * The map names a renderer has already loaded, for the UI to reuse. Reading them never requests anything: what was
 * not loaded for the video's own labels is simply not there.
 */
import type { OsmFeature } from './mapLabelData'

const loaded = new WeakMap<object, readonly OsmFeature[]>()
const listeners = new Set<() => void>()

/** `route` identifies the activity, e.g. its track points. */
export function publishMapNames(route: object, features: readonly OsmFeature[]) {
  if (loaded.get(route) !== features) {
    loaded.set(route, features)
    listeners.forEach(listener => listener())
  }
}

export function readMapNames(route: object): readonly OsmFeature[] | null {
  return loaded.get(route) ?? null
}

export function subscribeMapNames(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
