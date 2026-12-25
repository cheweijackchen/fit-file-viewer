import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import type * as NextNavigation from 'next/navigation'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDemoTrailRoute } from '@/lib/trailStory/demoRoute'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { renderWithProviders } from './testUtils'
import { TrailStoryApp } from './TrailStoryApp'

/** The padlock with the real player and preview; only the map drawing is faked. */
const mocks = vi.hoisted(() => {
  const view = {
    target: {
      lat: 24.175,
      lng: 121.284,
    },
    distanceM: 1000,
    bearingDeg: 0,
    pitchDeg: 0,
    aimOffsetDeg: 0,
  }
  const drawStage = vi.fn()
  return {
    drawStage,
    template: {
      size: {
        width: 1080,
        height: 1920,
      },
    },
    renderer: {
      durationMs: 15_000,
      viewAt: () => view,
      drawStage,
    },
  }
})

vi.mock('next/navigation', async importOriginal => ({
  ...await importOriginal<typeof NextNavigation>(),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/en-US/trail-story',
}))
vi.mock('@mantine/hooks', async importOriginal => ({
  ...await importOriginal<object>(),
  useElementSize: () => ({
    ref: () => {},
    width: 800,
    height: 900,
  }),
}))
vi.mock('@/hooks/trailStory/useTrailStoryRenderer', async () => {
  const { useTrailStoryStore: useStore } = await import('@/store/trailStory/useTrailStoryStore')
  return {
    // As the real hook: the data is the stored route's own, so it changes only with the route.
    useTrailStoryRenderer: () => ({
      data: useStore.use.route()?.data ?? null,
      // Without a size nothing is drawn.
      template: mocks.template,
      renderer: mocks.renderer,
      idleRenderer: null,
      shownBaseMap: 'satellite',
      isPending: false,
    }),
  }
})
vi.mock('./playbar/camera/CameraDock', () => ({ CameraDock: () => null }))

/** The free view in the last picture drawn; null = the video's camera. */
const drawnView = () => mocks.drawStage.mock.lastCall?.[2].view
const nextFrame = () => act(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
const actions = () => useTrailStoryStore.getState().actions
const canvas = () => screen.getByRole('application', { name: 'Video preview' })
const button = (name: string) => screen.queryByRole('button', { name })
const press = (key: string, times = 1) => {
  for (let i = 0; i < times; i++) {
    fireEvent.keyDown(canvas(), { key })
  }
}

describe('TrailStoryApp range lock', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    actions().reset()
    actions().setRoute(createDemoTrailRoute('Demo'))
    // jsdom has no canvas; the fake renderer only needs something to be handed.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never)
    renderWithProviders(<TrailStoryApp />, { wide: true })
  })

  afterEach(() => {
    act(() => cleanup())
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function unlock() {
    press('ArrowUp')
    fireEvent.click(button('Unlock map range')!)
  }

  it('returns to the video camera when locked from far away', async () => {
    unlock()
    // 1.25 times farther each: well past the locked 20 km.
    press('-', 20)
    await nextFrame()
    expect(drawnView()?.distanceM).toBeGreaterThan(20_000)

    fireEvent.click(button('Keep map near route')!)
    await nextFrame()

    expect(button('Back to video view')).toBeNull()
    expect(drawnView()).toBeNull()
  })

  it('stays unlocked through a re-render, a style change and a duration change', () => {
    unlock()

    act(() => actions().setActiveStep('style'))
    act(() => actions().updateSettings({ showRemainingRoute: false }))
    act(() => actions().updateSettings({ durationMs: 30_000 }))

    expect(button('Keep map near route')).toBeTruthy()
  })

  it('locks again once the route is removed', () => {
    unlock()

    act(() => actions().removeRoute())
    act(() => actions().setRoute(createDemoTrailRoute('Demo')))
    press('ArrowUp')

    expect(button('Unlock map range')).toBeTruthy()
  })
})
