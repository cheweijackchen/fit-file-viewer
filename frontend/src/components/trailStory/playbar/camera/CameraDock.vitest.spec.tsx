import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { cameraTravel, viewShareAt } from '@/lib/trailStory/cameraTimeline'
import { createDemoTrailRoute } from '@/lib/trailStory/demoRoute'
import { DEFAULT_TIMELINE_PARTS } from '@/lib/trailStory/settings'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { CameraDock } from './CameraDock'
import { renderWithProviders } from '../../testUtils'

const DURATION_MS = 40_000
const route = createDemoTrailRoute('Demo')
const renderer = {
  durationMs: DURATION_MS,
  setCameraViews: vi.fn(),
  viewAt: () => ({
    target: {
      lng: 121,
      lat: 24,
    },
    distanceM: 500,
    bearingDeg: 0,
    pitchDeg: 60,
    aimOffsetDeg: 0,
  }),
  viewValuesAt: () => ({
    bearingOffsetDeg: 0,
    pitchDeg: 60,
    distanceRatio: 1,
  }),
  viewCameraAt: () => null,
} as unknown as VideoFrameRenderer
const player = {
  getTime: () => 10_000,
  getView: () => null,
  seek: vi.fn(),
  pause: vi.fn(),
  setAdjust: vi.fn(),
  scheduleDraw: vi.fn(),
}
const onApplied = vi.fn()

function Harness() {
  const editor = useCameraViewEditor({
    renderer,
    player,
    durationMs: DURATION_MS,
    timelineParts: DEFAULT_TIMELINE_PARTS,
    travelPacing: 'distance',
    data: route.data,
    onApplied,
  })
  return (
    <CameraDock
      expanded
      editor={editor}
      tabHidden={false}
      data={route.data}
      durationMs={DURATION_MS}
      timelineParts={DEFAULT_TIMELINE_PARTS}
      travelPacing="distance"
      compact={false}
      isPlaying={false}
      disabled={false}
      getTime={player.getTime}
      subscribeTime={(listener) => {
        listener(10_000)
        return () => {}
      }}
      onToggle={() => {}}
      onSeek={player.seek}
      onToggleExpanded={() => {}}
      onHeight={() => {}}
      onTabWidth={() => {}}
    />
  )
}

const views = () => useTrailStoryStore.getState().cameraViews
const selectedId = () => useTrailStoryStore.getState().selectedCameraViewId
const add = () => fireEvent.click(screen.getByRole('button', { name: 'Add view' }))
const endHandle = () => screen.getByRole('slider', { name: 'Hold time of view 1' })

describe('CameraDock', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const { actions } = useTrailStoryStore.getState()
    actions.reset()
    actions.setRoute(route)
    renderWithProviders(<Harness />)
  })

  afterEach(() => act(() => cleanup()))

  it('adds a two second view at the playhead, selects it and applies it', () => {
    add()

    expect(views()).toHaveLength(1)
    expect(views()[0].holdMs).toBe(2000)
    expect(selectedId()).toBe(views()[0].id)
    expect(renderer.setCameraViews).toHaveBeenLastCalledWith(views())
    expect(onApplied).toHaveBeenCalled()
  })

  it('changes the hold time with the arrow keys on a handle, one second with Shift', () => {
    add()

    fireEvent.keyDown(endHandle(), { key: 'ArrowRight' })
    expect(views()[0].holdMs).toBeCloseTo(2100)

    fireEvent.keyDown(endHandle(), {
      key: 'ArrowRight',
      shiftKey: true,
    })
    expect(views()[0].holdMs).toBeCloseTo(3100)
    expect(endHandle().getAttribute('aria-valuenow')).toBe('3.1')
  })

  it('ends adjusting with Escape and deletes the selected view with Delete', () => {
    add()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(selectedId()).toBeNull()
    expect(views()).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'View 1, held for 2.0 seconds' }))
    fireEvent.keyDown(window, { key: 'Delete' })
    expect(views()).toEqual([])
  })

  it('deletes from the button on the top row', () => {
    add()
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(views()).toEqual([])
  })

  it('says how many views the video is too short for', () => {
    add()
    act(() => useTrailStoryStore.getState().actions.updateSettings({
      cameraViews: [views()[0], {
        ...views()[0],
        id: 'second',
        holdMs: 20_000,
      }, {
        ...views()[0],
        id: 'third',
        holdMs: 20_000,
      }],
    }))

    expect(screen.getByText('1 won\'t fit')).toBeTruthy()
  })

  const suggestion = () => screen.queryByRole('button', { name: /^Suggested view: / })

  it('marks the summit, hides it under its view and brings it back', () => {
    // The demo route ends on 合歡山北峰; without loaded map names the Chinese name stays.
    expect(suggestion()?.getAttribute('aria-label')).toContain('合歡山北峰')

    fireEvent.click(suggestion()!)
    expect(views()).toHaveLength(1)
    expect(views()[0]).toMatchObject({
      pitchDeg: 65,
      distanceRatio: 1.5,
      holdMs: 2000,
    })
    expect(selectedId()).toBe(views()[0].id)
    expect(player.pause).toHaveBeenCalled()
    expect(suggestion()).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(suggestion()).not.toBeNull()
  })

  it('takes what room there is when another view is close to the place', () => {
    add()
    const travel = cameraTravel(DURATION_MS, DEFAULT_TIMELINE_PARTS)
    // The summit is reached at 30 s: a view ending half a second before leaves it only the last 1.5 s.
    act(() => useTrailStoryStore.getState().actions.updateSettings({
      cameraViews: [{
        ...views()[0],
        arrivalShare: viewShareAt(27_500, travel),
      }],
    }))

    fireEvent.click(suggestion()!)

    expect(views()).toHaveLength(2)
    expect(views()[1].holdMs).toBeCloseTo(1500)
    expect(views()[1].arrivalShare).toBeCloseTo(viewShareAt(30_500, travel))
  })
})
