import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { StageView } from '@/lib/shareVideo/types'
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

function setup(props: Partial<React.ComponentProps<typeof PreviewStage>> = {}) {
  const moved: StageView[] = []
  const onMoveView = vi.fn((update: (current: StageView) => StageView) => {
    moved.push(update(view))
  })
  const onExitView = vi.fn()
  renderWithProviders((
    <PreviewStage
      hasRoute
      canExplore
      aspect={9 / 16}
      compact={false}
      routePoints={[view.target]}
      loader={loader}
      guideDismissed={false}
      isFreeView={false}
      controlsHidden={false}
      onDismissGuide={vi.fn()}
      onCanvas={vi.fn()}
      onLayout={vi.fn()}
      onMoveView={onMoveView}
      onExitView={onExitView}
      {...props}
    />
  ))
  return {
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
  })

  it('masks everything outside the frame', () => {
    setup()

    const mask = screen.getByTestId('frame-mask')
    expect(mask.style.width).toBe('488px')
    expect(mask.className).toContain('pointer-events-none')
    expect(screen.queryByRole('button', { name: 'Back to video view' })).toBeNull()
    expect(screen.getByText(/Imagery © Esri/)).toBeTruthy()
  })

  it('has no mask or controls without a route', () => {
    setup({ hasRoute: false })

    expect(screen.queryByTestId('frame-mask')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Map controls' })).toBeNull()
    expect(screen.getByText('Drop a FIT or GPX file here')).toBeTruthy()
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
    expect(button('Point north up').disabled).toBe(true)
  })

  it('zooms and turns north from the buttons', () => {
    const { moved } = setup()

    fireEvent.click(button('Zoom in'))
    fireEvent.click(button('Zoom out'))
    fireEvent.click(button('Point north up'))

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
})
