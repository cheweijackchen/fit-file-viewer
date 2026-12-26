import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APPLY_DELAY_MS, useCameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import type { StageView, VideoFrameRenderer } from '@/lib/shareVideo/types'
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
  viewCameraAt: () => ({ raised }),
  subscribeCamera: (listener: () => void) => {
    cameraBuilt = listener
    return () => {}
  },
} as unknown as VideoFrameRenderer
let raised = false
let cameraBuilt = () => {}
const player = {
  getTime: vi.fn(() => 10_000),
  getView: vi.fn((): StageView | null => null),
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
    raised = false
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

  // The range can be unlocked on the preview; what goes into the video stays near the route.
  it.each([
    ['caps a view added from far away at the locked zoom limit', 2_000_000, 20_000],
    ['keeps the distance of a view added within the locked zoom limit', 3000, 3000],
  ])('%s', (_, onScreenM, storedM) => {
    player.getView.mockReturnValueOnce({
      ...renderer.viewAt!(0),
      distanceM: onScreenM,
    })
    const values = vi.spyOn(renderer, 'viewValuesAt').mockImplementation((_tMs, orbit) => ({
      bearingOffsetDeg: 0,
      pitchDeg: 60,
      distanceRatio: orbit.distanceM / 500,
    }))

    add()

    expect(views()[0].distanceRatio).toBe(storedM / 500)
    values.mockRestore()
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

  it('hides a suggestion with a view next to it, so it cannot be added again', () => {
    add()
    const travel = cameraTravel(DURATION_MS, DEFAULT_TIMELINE_PARTS)
    // The summit is reached at 30 s; this view ends a few tenths before.
    act(() => useTrailStoryStore.getState().actions.updateSettings({
      cameraViews: [{
        ...views()[0],
        arrivalShare: viewShareAt(27_500, travel),
      }],
    }))

    expect(suggestion()).toBeNull()
  })

  it('moves the focus along with keyboard actions', () => {
    // A click without a pointer (detail 0) is how the keyboard activates a button.
    add()
    const block = () => screen.getByRole('button', { name: /^View 1, held/ })
    expect(document.activeElement).toBe(block())

    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(document.activeElement).toBe(block())

    fireEvent.keyDown(block(), { key: 'Delete' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Add/ }))
  })

  it('leaves the focus alone after a pointer', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add view' }), { detail: 1 })

    expect(document.activeElement).toBe(document.body)
  })

  it('gives a view added nearby the angle of the free view on screen', () => {
    const free = { bearingDeg: 123 } as StageView
    player.getView.mockReturnValueOnce(free)
    const valuesAt = vi.spyOn(renderer, 'viewValuesAt')
    // The playhead is in the intro, so the view goes nearby.
    player.getTime.mockReturnValueOnce(0)

    add()

    expect(views()).toHaveLength(1)
    expect(valuesAt).toHaveBeenCalledWith(expect.any(Number), free)
    valuesAt.mockRestore()
  })

  it('rebuilds the camera once after a held arrow key', () => {
    vi.useFakeTimers()
    add()
    vi.mocked(renderer.setCameraViews!).mockClear()

    fireEvent.keyDown(endHandle(), { key: 'ArrowRight' })
    for (let i = 0; i < 5; i++) {
      fireEvent.keyDown(endHandle(), {
        key: 'ArrowRight',
        repeat: true,
      })
    }
    expect(views()[0].holdMs).toBeCloseTo(2600)
    expect(renderer.setCameraViews).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(APPLY_DELAY_MS)
    })
    expect(renderer.setCameraViews).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('says the camera was raised once the terrain has loaded', () => {
    add()
    expect(screen.queryByText(/raised to see past terrain/)).toBeNull()

    raised = true
    act(() => cameraBuilt())

    expect(screen.getByText(/raised to see past terrain/)).toBeTruthy()
  })
})
