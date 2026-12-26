import { describe, expect, it, vi } from 'vitest'
import { MAP_VERTICAL_FOV_RAD } from './constants'
import { createFlyoverMap, overrideFrameNearPlane } from './flyoverMap'
import { stageVerticalFovRad } from './stageView'

interface Transform {
  nearZ: number;
  farZ: number;
  cameraToCenterDistance: number;
  autoCalculateNearFarZ: boolean;
  resize: (width: number, height: number) => void;
  setFov: (deg: number) => void;
  setZoom: (zoom: number) => void;
  clone: () => Transform;
  apply: (from: Transform, constrain: boolean) => void;
}

const { transforms, loadTransform } = vi.hoisted(() => ({
  transforms: [] as unknown[],
  // Not a literal, so tsc does not type check MapLibre's sources.
  loadTransform: async () => {
    const path = 'maplibre-gl/src/geo/projection/mercator_transform'
    const source: { MercatorTransform: new () => unknown; } = await import(/* @vite-ignore */ path)
    return source.MercatorTransform
  },
}))

/** A map without WebGL around MapLibre's own transform, so an upgrade that changes it fails here. */
vi.mock('maplibre-gl', async () => {
  const MercatorTransform = await loadTransform() as new () => Transform
  class Map {
    transform = new MercatorTransform()
    constructor() {
      this.transform.resize(400, 800)
      transforms.push(this.transform)
    }

    on() {}
    once(_type: string, listener: () => void) {
      listener()
    }

    calculateCameraOptionsFromCameraLngLatAltRotation() {
      return { zoom: 14 }
    }

    jumpTo({ zoom }: { zoom: number; }) {
      // As MapLibre does: the camera goes to a copy, which is then applied to the map's transform.
      const next = this.transform.clone()
      next.setZoom(zoom)
      this.transform.apply(next, false)
    }

    setVerticalFieldOfView(deg: number) {
      this.transform.setFov(deg)
    }

    redraw() {}
    setPaintProperty() {}
    remove() {}
  }
  return { Map }
})

const stageFov = stageVerticalFovRad({
  width: 390,
  height: 720,
  frame: {
    x: 0,
    y: 254,
    width: 376,
    height: 212,
  },
})
const degrees = (rad: number) => (rad * 180) / Math.PI

async function makeTransform(fovRad: number) {
  const MercatorTransform = await loadTransform() as new () => Transform
  const transform = new MercatorTransform()
  transform.resize(400, 800)
  transform.setFov(degrees(fovRad))
  transform.setZoom(14)
  return transform
}

/** Near plane distance in pixels of a map showing only the frame, comparable across fields of view. */
const nearDepth = (t: Transform) => t.nearZ / t.cameraToCenterDistance

describe('overrideFrameNearPlane', () => {
  it('puts the near plane of a wide view where the frame-only view has it, and leaves the far plane', async () => {
    const transform = await makeTransform(stageFov)
    const { nearZ, farZ } = transform

    const restore = overrideFrameNearPlane(transform, stageFov)

    expect(nearDepth(transform)).toBeCloseTo(nearDepth(await makeTransform(MAP_VERTICAL_FOV_RAD)), 10)
    expect(transform.nearZ).toBeLessThan(nearZ)
    expect(transform.farZ).toBe(farZ)
    restore?.()
    expect(transform.nearZ).toBe(nearZ)
    expect(transform.autoCalculateNearFarZ).toBe(true)
  })

  it('does nothing for the video\'s own field of view or without the internal methods', async () => {
    const transform = await makeTransform(MAP_VERTICAL_FOV_RAD)
    expect(overrideFrameNearPlane(transform, MAP_VERTICAL_FOV_RAD)).toBeNull()
    expect(transform.autoCalculateNearFarZ).toBe(true)
    expect(overrideFrameNearPlane(undefined, stageFov)).toBeNull()
    expect(overrideFrameNearPlane({
      height: 800,
      farZ: 1000,
    }, stageFov)).toBeNull()
  })
})

describe('near plane of the flyover map', () => {
  it('is overridden only while the view is wider than the video, with a far plane that follows the camera', async () => {
    const at = (distanceM: number) => ({
      camera: {
        target: {
          lng: 121,
          lat: 24,
          altM: 3000,
        },
        distanceM,
        bearingDeg: 0,
        pitchDeg: 45,
        aimOffsetDeg: 0,
      },
      groundFromTerrain: true,
      progress: 0,
      markerAlpha: 0,
    })
    const handle = await createFlyoverMap({
      route: [],
      colors: {
        track: '',
        base: '',
      },
      withoutRoute: true,
      initial: at(1000),
      width: 400,
      height: 800,
    })
    const transform = transforms.at(-1) as Transform
    expect(transform.autoCalculateNearFarZ).toBe(true)
    const videoNear = transform.nearZ

    handle.setVerticalFov(stageFov)
    handle.render(at(1000))
    expect(transform.autoCalculateNearFarZ).toBe(false)
    expect(transform.nearZ).toBeLessThan(videoNear)

    handle.setVerticalFov(MAP_VERTICAL_FOV_RAD)
    expect(transform.autoCalculateNearFarZ).toBe(true)
    handle.render(at(1000))
    expect(transform.autoCalculateNearFarZ).toBe(true)
    expect(transform.nearZ).toBe(videoNear)
    handle.dispose()
  })
})
