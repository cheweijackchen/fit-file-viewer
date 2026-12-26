import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { StageView } from '@/lib/shareVideo/types'
import type { OrientationListener } from '@/lib/trailStory/playerController'
import { renderWithProviders } from '../testUtils'
import { PreviewStage } from './PreviewStage'

vi.mock('@mantine/hooks', async importOriginal => ({
  ...await importOriginal<object>(),
  useElementSize: () => ({
    ref: () => {},
    width: 800,
    height: 900,
  }),
}))

const loader = {
  loading: false,
  errorMessage: null,
  loadFile: vi.fn(),
  loadDemo: vi.fn(),
}
const view: StageView = {
  target: {
    lat: 24,
    lng: 121,
  },
  distanceM: 1000,
  bearingDeg: 90,
  pitchDeg: 30,
  aimOffsetDeg: 0,
}

// One array per route: its identity is what tells routes apart.
const route = () => [view.target]

function setup(props: Partial<React.ComponentProps<typeof PreviewStage>> = {}) {
  const moved: StageView[] = []
  const onMoveView = vi.fn((update: (current: StageView) => StageView) => {
    moved.push(update(view))
  })
  const onExitView = vi.fn()
  const unsubscribe = vi.fn()
  const subscribeOrientation = vi.fn((listener: OrientationListener) => {
    listener(90, 60)
    return unsubscribe
  })
  const getView = vi.fn((): StageView | null => view)
  const routePoints = route()
  const element = (override: Partial<React.ComponentProps<typeof PreviewStage>> = {}) => (
    <PreviewStage
      hasRoute
      canExplore
      shownBaseMap="satellite"
      aspect={9 / 16}
      compact={false}
      routePoints={routePoints}
      loader={loader}
      guideDismissed={false}
      isFreeView={false}
      controlsHidden={false}
      getView={getView}
      subscribeOrientation={subscribeOrientation}
      isFullscreen={false}
      onDismissGuide={vi.fn()}
      onCanvas={vi.fn()}
      onLayout={vi.fn()}
      onMoveView={onMoveView}
      onExitView={onExitView}
      {...props}
      {...override}
    />
  )
  const rendered = renderWithProviders(element())
  return {
    ...rendered,
    update: (override: Partial<React.ComponentProps<typeof PreviewStage>>) => rendered.rerender(element(override)),
    getView,
    moved,
    onMoveView,
    onExitView,
  }
}

const canvas = () => screen.getByRole('application', { name: 'Video preview' })
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

describe('PreviewStage', () => {
  afterEach(() => {
    act(() => cleanup())
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('masks everything outside the frame', () => {
    setup()

    const mask = screen.getByTestId('frame-mask')
    expect(mask.style.width).toBe('452px')
    expect(mask.className).toContain('pointer-events-none')
    expect(screen.queryByRole('button', { name: 'Back to video view' })).toBeNull()
    const sources = screen.getByRole('button', { name: '© Esri' })
    expect(sources.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(sources)
    expect(sources.getAttribute('aria-expanded')).toBe('true')
    expect(sources.textContent).toMatch(/Imagery © Esri.*Terrain/)
  })

  it('shows the map of Taiwan without a route, with the controls and no video extras', () => {
    const { moved } = setup({
      hasRoute: false,
      routePoints: undefined,
      isFreeView: true,
    })

    expect(screen.getByRole('application', { name: 'Map of Taiwan' })).toBeTruthy()
    expect(screen.queryByTestId('frame-mask')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Back to video view' })).toBeNull()
    expect(screen.queryByText(/video/i, { selector: '.sr-only' })).toBeNull()
    expect(screen.getByText('Drop a FIT or GPX file here')).toBeTruthy()
    fireEvent.click(button('© Esri'))
    expect(screen.getByText(/Imagery © Esri.*Terrain/)).toBeTruthy()

    fireEvent.click(button('Zoom in'))
    fireEvent.click(button('Zoom out'))

    expect(moved.map(v => v.distanceM)).toEqual([800, 1250])
  })

  it('credits nothing and locks the controls while there is no map', () => {
    setup({
      hasRoute: false,
      routePoints: undefined,
      canExplore: false,
    })

    expect(button('Zoom in').disabled).toBe(true)
    expect(screen.queryByText('© Esri')).toBeNull()
    expect(screen.getByRole('button', { name: 'Choose file' })).toBeTruthy()
  })

  it('turns the compass with the camera on screen', () => {
    setup()

    expect(screen.getByTestId('compass').style.transform).toContain('rotateX(60deg) rotateZ(-90deg)')
  })

  it('offers fullscreen only where the browser has it, even while the view cannot move', () => {
    setup({ canExplore: false })
    expect(screen.queryByRole('button', { name: 'Full screen' })).toBeNull()
    act(() => cleanup())

    const onToggleFullscreen = vi.fn()
    setup({
      canExplore: false,
      onToggleFullscreen,
    })
    fireEvent.click(button('Full screen'))
    expect(onToggleFullscreen).toHaveBeenCalledOnce()
  })

  it('keeps room for the controls beside the frame on narrow screens', () => {
    setup({ compact: true })

    const { left, width } = screen.getByTestId('frame-mask').style
    // 800px wide area: 12px on the left, at least 64px on the right.
    expect(parseFloat(left) + parseFloat(width)).toBeLessThanOrEqual(800 - 64)
    expect(parseFloat(left) + (parseFloat(width) / 2)).toBe(12 + ((800 - 76) / 2))
  })

  it.each([9 / 16, 1, 16 / 9])('keeps the map as it is when a sheet opens over it on narrow screens (aspect %f)', (aspect) => {
    const layoutWith = (controlsHidden: boolean) => {
      const onLayout = vi.fn()
      setup({
        compact: true,
        aspect,
        controlsHidden,
        onLayout,
      })
      act(() => cleanup())
      return onLayout.mock.lastCall?.[0]
    }

    const closed = layoutWith(false)
    expect(closed.frame.width).toBeGreaterThan(0)
    expect(layoutWith(true)).toEqual(closed)
  })

  it('tells narrow screens to choose a file', () => {
    setup({
      hasRoute: false,
      compact: true,
    })

    expect(screen.getByText('Choose a FIT or GPX file from your phone')).toBeTruthy()
  })

  it('hides the mask in the free view and offers the way back', () => {
    const { onExitView } = setup({ isFreeView: true })

    expect(screen.queryByTestId('frame-mask')).toBeNull()
    fireEvent.click(button('Back to video view'))
    expect(onExitView).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(canvas())
  })

  it('disables the controls while the view cannot be moved', () => {
    setup({ canExplore: false })

    expect(button('Zoom in').disabled).toBe(true)
    expect(button('Drag to rotate, click to face north').disabled).toBe(true)
  })

  it('zooms and turns north from the buttons', () => {
    const { moved } = setup()

    fireEvent.click(button('Zoom in'))
    fireEvent.click(button('Zoom out'))
    fireEvent.click(button('Drag to rotate, click to face north'))

    expect(moved.map(v => v.distanceM)).toEqual([800, 1250, 1000])
    expect(moved[2].bearingDeg).toBe(0)
  })

  it('pans and zooms from the keyboard', () => {
    const { moved } = setup()

    fireEvent.keyDown(canvas(), { key: 'ArrowUp' })
    fireEvent.keyDown(canvas(), { key: '+' })
    fireEvent.keyDown(canvas(), { key: 'a' })

    expect(moved).toHaveLength(2)
    expect(moved[0].target.lng).toBeGreaterThan(view.target.lng)
    expect(moved[1].distanceM).toBe(800)
  })

  it('pans on drag, rotates on right drag, and ignores a plain click', () => {
    const { moved } = setup()
    const pointer = (type: string, clientX: number, clientY: number, buttonId = 0) => {
      const event = new MouseEvent(type, {
        clientX,
        clientY,
        button: buttonId,
        bubbles: true,
      })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      fireEvent(canvas(), event)
    }

    pointer('pointerdown', 10, 10)
    pointer('pointermove', 11, 10)
    pointer('pointerup', 11, 10)
    expect(moved).toHaveLength(0)

    pointer('pointerdown', 10, 10)
    pointer('pointermove', 60, 10)
    pointer('pointerup', 60, 10)
    expect(moved[0].target).not.toEqual(view.target)

    pointer('pointerdown', 10, 10, 2)
    pointer('pointermove', 30, 10, 2)
    expect(moved[1]).toMatchObject({
      target: view.target,
      bearingDeg: 97,
    })
  })

  it('zooms with the wheel without scrolling the page', () => {
    const { moved } = setup()

    const followed = fireEvent.wheel(canvas(), { deltaY: -100 })

    expect(followed).toBe(false)
    expect(moved[0].distanceM).toBeLessThan(view.distanceM)
  })

  function dragCompass() {
    const compass = button('Drag to rotate, click to face north')
    const at = (clientX: number, clientY: number) => ({
      pointerId: 1,
      button: 0,
      clientX,
      clientY,
    })
    fireEvent.pointerDown(compass, at(0, 0))
    fireEvent.pointerMove(compass, at(10, -20))
    fireEvent.pointerUp(compass, at(10, -20))
    fireEvent.click(compass, { detail: 1 })
  }

  it('turns and tilts the view when the compass is dragged, without facing north afterwards', () => {
    const { moved } = setup()

    dragCompass()

    expect(moved).toHaveLength(1)
    expect(moved[0].bearingDeg).toBeCloseTo(98)
    expect(moved[0].pitchDeg).toBeCloseTo(40)
  })

  describe('range lock', () => {
    const far: StageView = {
      ...view,
      target: {
        lat: 35,
        lng: 139,
      },
    }
    const farthest = (onMoveView: ReturnType<typeof setup>['onMoveView']) => {
      fireEvent.wheel(canvas(), { deltaY: 100_000 })
      const update = onMoveView.mock.lastCall![0]
      return update(view).distanceM
    }

    it('offers the padlock only along with the way back', () => {
      setup()
      expect(screen.queryByRole('button', { name: 'Unlock map range' })).toBeNull()
      act(() => cleanup())

      setup({
        hasRoute: false,
        routePoints: undefined,
        isFreeView: true,
      })
      expect(screen.queryByRole('button', { name: 'Unlock map range' })).toBeNull()
      act(() => cleanup())

      setup({ isFreeView: true })
      expect(button('Unlock map range').getAttribute('aria-pressed')).toBeNull()
    })

    it('lifts the limits and puts them back', () => {
      const { onMoveView } = setup({ isFreeView: true })
      expect(farthest(onMoveView)).toBe(20_000)

      fireEvent.click(button('Unlock map range'))
      expect(farthest(onMoveView)).toBe(2_000_000)

      fireEvent.click(button('Keep map near route'))
      expect(farthest(onMoveView)).toBe(20_000)
    })

    it.each([
      ['zoom-out button', () => fireEvent.click(button('Zoom out'))],
      ['minus key', () => fireEvent.keyDown(canvas(), { key: '-' })],
    ])('zooms past the route limit with the %s once unlocked', (_, zoomOut) => {
      const { onMoveView } = setup({ isFreeView: true })
      const distanceFrom = (distanceM: number) => {
        zoomOut()
        return onMoveView.mock.lastCall![0]({
          ...view,
          distanceM,
        }).distanceM
      }
      expect(distanceFrom(20_000)).toBe(20_000)

      fireEvent.click(button('Unlock map range'))

      expect(distanceFrom(20_000)).toBe(25_000)
    })

    it.each([
      ['arrow keys', () => fireEvent.keyDown(canvas(), { key: 'ArrowUp' })],
      ['drag', () => {
        const pointer = (type: string, clientY: number) => {
          const event = new MouseEvent(type, {
            clientY,
            bubbles: true,
          })
          Object.defineProperty(event, 'pointerId', { value: 1 })
          fireEvent(canvas(), event)
        }
        pointer('pointerdown', 10)
        pointer('pointermove', 60)
        pointer('pointerup', 60)
      }],
    ])('pans past the route limit with the %s once unlocked', (_, pan) => {
      const { onMoveView } = setup({ isFreeView: true })
      const pannedFar = () => {
        pan()
        // Looking east from far outside the route's range.
        return onMoveView.mock.lastCall![0](far).target
      }
      // Locked, the target is pulled back to the edge of the range.
      expect(pannedFar().lng).toBeLessThan(122)

      fireEvent.click(button('Unlock map range'))

      expect(pannedFar().lng).toBeGreaterThan(139)
    })

    it('keeps the route limits while a camera view is adjusted', () => {
      const { onMoveView, update } = setup({ isFreeView: true })
      fireEvent.click(button('Unlock map range'))

      update({
        isFreeView: false,
        adjusting: true,
      })

      expect(farthest(onMoveView)).toBe(20_000)
    })

    it('returns to the video view when locked from outside the range', () => {
      const { getView, onExitView } = setup({ isFreeView: true })
      fireEvent.click(button('Unlock map range'))
      getView.mockReturnValue(far)

      fireEvent.click(button('Keep map near route'))

      expect(onExitView).toHaveBeenCalledOnce()
      expect(document.activeElement).toBe(canvas())
    })

    it('keeps the view when locked from inside the range', () => {
      const { onExitView } = setup({ isFreeView: true })
      fireEvent.click(button('Unlock map range'))

      fireEvent.click(button('Keep map near route'))

      expect(onExitView).not.toHaveBeenCalled()
      expect(button('Unlock map range')).toBeTruthy()
    })

    it('stays unlocked after leaving and entering the free view', () => {
      const { update } = setup({ isFreeView: true })
      fireEvent.click(button('Unlock map range'))

      update({ isFreeView: false })
      update({ isFreeView: true })

      expect(button('Keep map near route')).toBeTruthy()
    })

    it('locks again for another route', () => {
      const { update } = setup({ isFreeView: true })
      fireEvent.click(button('Unlock map range'))

      update({
        isFreeView: true,
        routePoints: route(),
      })

      expect(button('Unlock map range')).toBeTruthy()
    })
  })
})
