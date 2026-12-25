import { beforeEach, describe, expect, it } from 'vitest'
import { repaceCameraViews } from '@/lib/trailStory/cameraTimeline'
import { createDemoTrailRoute } from '@/lib/trailStory/demoRoute'
import { resolveTrailStatKeys } from '@/lib/trailStory/settings'
import { useTrailStoryStore } from './useTrailStoryStore'

const get = () => useTrailStoryStore.getState()

const VIEW = {
  id: 'view',
  arrivalShare: 0.4,
  holdMs: 2000,
  bearingOffsetDeg: 0,
  pitchDeg: 60,
  distanceRatio: 1,
}

describe('useTrailStoryStore', () => {
  beforeEach(() => get().actions.reset())

  it('keeps settings but takes the new route title and length', () => {
    get().actions.updateSettings({
      templateId: 'flyoverHud',
      title: 'mine',
      durationMs: 90_000,
    })
    get().actions.setRoute(createDemoTrailRoute('Demo'))
    expect(get()).toMatchObject({
      templateId: 'flyoverHud',
      title: 'Demo',
      durationMs: 15_000,
    })
  })

  it('removes the route and its title, keeping the other settings', () => {
    get().actions.setRoute(createDemoTrailRoute('Demo'))
    get().actions.updateSettings({
      templateId: 'flyoverHud',
      durationMs: 90_000,
    })
    get().actions.removeRoute()
    expect(get()).toMatchObject({
      route: null,
      title: '',
      templateId: 'flyoverHud',
      durationMs: 90_000,
      activeStep: 'route',
    })
  })

  it('collapses the panel when the open step is picked again', () => {
    get().actions.toggleStep('style')
    expect(get().activeStep).toBe('style')
    get().actions.toggleStep('style')
    expect(get().activeStep).toBeNull()
  })

  it('clamps out-of-range settings', () => {
    get().actions.updateSettings({
      durationMs: 1,
      trackWidthLevel: 9 as 5,
      markerSizeLevel: 0 as 1,
    })
    expect(get()).toMatchObject({
      durationMs: 15_000,
      trackWidthLevel: 5,
      markerSizeLevel: 1,
    })
  })

  it('keeps the camera pitch within its range and rejects non-numbers', () => {
    const pitchAfter = (cameraPitchDeg: number) => {
      get().actions.updateSettings({ cameraPitchDeg })
      return get().cameraPitchDeg
    }
    expect(get().cameraPitchDeg).toBe(65)
    expect(pitchAfter(90)).toBe(75)
    expect(pitchAfter(10)).toBe(40)
    expect(pitchAfter(52.4)).toBe(52)
    expect(pitchAfter(Number.NaN)).toBe(65)
    expect(pitchAfter(Infinity)).toBe(65)
  })

  it('keeps every part length within its range, whether the part is on or off', () => {
    get().actions.updateSettings({
      timelineParts: {
        intro: {
          enabled: true,
          seconds: 99 
        },
        outro: {
          enabled: false,
          seconds: 0 
        },
        flat: {
          enabled: true,
          seconds: 2.3 
        },
        hold: {
          enabled: true,
          seconds: Number.NaN 
        },
      },
    })
    expect(get().timelineParts).toEqual({
      intro: {
        enabled: true,
        seconds: 6 
      },
      outro: {
        enabled: false,
        seconds: 1 
      },
      flat: {
        enabled: true,
        seconds: 2.5 
      },
      hold: {
        enabled: true,
        seconds: 3 
      },
    })
  })

  it('uses the route defaults until stats are picked, and drops unavailable ones', () => {
    const { data } = createDemoTrailRoute('Demo')
    expect(resolveTrailStatKeys(null, data)).toEqual(['distance', 'ascent', 'duration'])
    expect(resolveTrailStatKeys(['avgHeartRate', 'distance'], data)).toEqual(['distance'])
  })
})

describe('map settings', () => {
  it('keeps the terrain exaggeration within its range and remembers it while the terrain is off', () => {
    const { updateSettings } = useTrailStoryStore.getState().actions
    updateSettings({ terrainExaggeration: 9 })
    expect(useTrailStoryStore.getState().terrainExaggeration).toBe(3)
    updateSettings({ terrainExaggeration: 0.2 })
    expect(useTrailStoryStore.getState().terrainExaggeration).toBe(1)
    updateSettings({ terrainExaggeration: Number.NaN })
    expect(useTrailStoryStore.getState().terrainExaggeration).toBe(1.5)
    updateSettings({
      terrainExaggeration: 2.3000000000000003,
      terrainEnabled: false,
    })
    expect(useTrailStoryStore.getState().terrainExaggeration).toBe(2.3)
  })
})

describe('map overlay switches', () => {
  it('start off and are kept', () => {
    const { actions } = useTrailStoryStore.getState()
    actions.reset()
    expect(useTrailStoryStore.getState()).toMatchObject({
      peakLabels: false,
      placeNames: false,
      contourLines: false,
    })
    actions.updateSettings({
      peakLabels: true,
      contourLines: true,
    })
    expect(useTrailStoryStore.getState()).toMatchObject({
      peakLabels: true,
      placeNames: false,
      contourLines: true,
    })
  })
})

describe('output settings', () => {
  it('start as a 9:16 1080p 30 fps video and are kept when the route changes', () => {
    get().actions.reset()
    expect(get()).toMatchObject({
      aspect: '9:16',
      quality: '1080p',
      fps: 30,
    })
    get().actions.updateSettings({
      aspect: '16:9',
      quality: '720p',
      fps: 60,
    })
    get().actions.setRoute(createDemoTrailRoute('Demo'))
    expect(get()).toMatchObject({
      aspect: '16:9',
      quality: '720p',
      fps: 60,
    })
  })

  it('drops the camera views with their route', () => {
    get().actions.setRoute(createDemoTrailRoute('Demo'))
    get().actions.updateSettings({ cameraViews: [VIEW] })
    get().actions.selectCameraView(VIEW.id)
    get().actions.setRoute(createDemoTrailRoute('Other'))
    expect(get()).toMatchObject({
      cameraViews: [],
      selectedCameraViewId: null,
    })

    get().actions.updateSettings({ cameraViews: [VIEW] })
    get().actions.removeRoute()
    expect(get().cameraViews).toEqual([])
  })

  it('moves the camera views with the route when the travel pacing changes', () => {
    get().actions.setRoute(createDemoTrailRoute('Demo'))
    get().actions.updateSettings({ cameraViews: [VIEW] })
    get().actions.updateSettings({ travelPacing: 'time' })
    const { data } = get().route!
    expect(get().cameraViews).toEqual(repaceCameraViews([VIEW], data, 'distance', 'time'))
    expect(get().cameraViews[0].arrivalShare).not.toBe(VIEW.arrivalShare)

    get().actions.updateSettings({ travelPacing: 'distance' })
    expect(get().cameraViews[0].arrivalShare).toBeCloseTo(VIEW.arrivalShare, 2)
  })

  it('points the timeline out until it is opened or closed by hand', () => {
    get().actions.flashCameraTimeline()
    get().actions.flashCameraTimeline()
    expect(get()).toMatchObject({
      cameraTimelineOpen: true,
      cameraTimelineFlash: 2,
    })

    get().actions.setCameraTimelineOpen(false)
    expect(get()).toMatchObject({
      cameraTimelineOpen: false,
      cameraTimelineFlash: 0,
    })
  })
})
