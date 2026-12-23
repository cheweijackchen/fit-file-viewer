import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { StageView } from '@/lib/shareVideo/types'
import type { OrientationListener } from '@/lib/trailStory/playerController'
import { renderWithProviders } from '../testUtils'
import { PreviewStage } from './PreviewStage'

const maps = vi.hoisted(() => ({
  created: [] as { options: Record<string, unknown>; map: Record<string, ReturnType<typeof vi.fn>>; }[],
  fail: false,
}))

vi.mock('maplibre-gl', () => ({
  default: {
    Map: function (options: Record<string, unknown>) {
      if (maps.fail) {
        throw new Error('Failed to initialize WebGL')
      }
      const map = {
        on: vi.fn(),
        off: vi.fn(),
        remove: vi.fn(),
        resize: vi.fn(),
        zoomIn: vi.fn(),
        zoomOut: vi.fn(),
        resetNorthPitch: vi.fn(),
        jumpTo: vi.fn(),
        getBearing: vi.fn(() => 30),
        getPitch: vi.fn(() => 0),
      }
      maps.created.push({
        options,
        map,
      })
      return map
    },
  },
}))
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
  const rendered = renderWithProviders((
    <PreviewStage
      hasRoute
      canExplore
      shownBaseMap="satellite"
      aspect={9 / 16}
      compact={false}
      routePoints={[view.target]}
      loader={loader}
      guideDismissed={false}
      isFreeView={false}
      controlsHidden={false}
      subscribeOrientation={subscribeOrientation}
      isFullscreen={false}
      onDismissGuide={vi.fn()}
      onCanvas={vi.fn()}
      onLayout={vi.fn()}
      onMoveView={onMoveView}
      onExitView={onExitView}
      {...props}
    />
  ))
  return {
    ...rendered,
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
    maps.created.length = 0
    maps.fail = false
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

  it('shows a map of Taiwan without a route, with the controls and no mask', async () => {
    setup({ hasRoute: false })

    await waitFor(() => expect(button('Zoom in').disabled).toBe(false))
    expect(maps.created).toHaveLength(1)
    expect(maps.created[0].options).toMatchObject({
      center: [121, 24],
      zoom: 7,
      attributionControl: false,
    })
    expect(screen.queryByTestId('frame-mask')).toBeNull()
    expect(screen.queryByRole('application')).toBeNull()
    expect(screen.getByText('Drop a FIT or GPX file here')).toBeTruthy()
    fireEvent.click(button('© Esri'))
    expect(screen.getByText('Imagery © Esri')).toBeTruthy()

    const { map } = maps.created[0]
    fireEvent.click(button('Zoom in'))
    fireEvent.click(button('Zoom out'))
    fireEvent.click(button('Drag to rotate, click to face north'))
    expect(map.zoomIn).toHaveBeenCalledOnce()
    expect(map.zoomOut).toHaveBeenCalledOnce()
    expect(map.resetNorthPitch).toHaveBeenCalledOnce()
    expect(screen.getByTestId('compass').style.transform).toContain('rotateZ(-30deg)')
  })

  it('removes that map once it is unmounted', async () => {
    const { unmount } = setup({ hasRoute: false })
    await waitFor(() => expect(maps.created).toHaveLength(1))

    act(() => unmount())

    expect(maps.created[0].map.remove).toHaveBeenCalledOnce()
  })

  it('creates no such map with a route', () => {
    setup()

    expect(maps.created).toHaveLength(0)
  })

  it('keeps the page working when the map cannot be created', async () => {
    maps.fail = true
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    setup({ hasRoute: false })

    await waitFor(() => expect(log).toHaveBeenCalledWith('Could not create the map', expect.any(Error)))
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

  it('turns the map of Taiwan with the compass too', async () => {
    setup({ hasRoute: false })
    await waitFor(() => expect(button('Zoom in').disabled).toBe(false))

    dragCompass()

    const { map } = maps.created[0]
    expect(map.jumpTo).toHaveBeenCalledExactlyOnceWith({
      bearing: 38,
      pitch: 10,
    })
    expect(map.resetNorthPitch).not.toHaveBeenCalled()
  })
})
