import { notifications } from '@mantine/notifications'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import type * as NextNavigation from 'next/navigation'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TrailStoryExportState } from '@/hooks/trailStory/useTrailStoryExport'
import { createDemoTrailRoute } from '@/lib/trailStory/demoRoute'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { renderWithProviders } from './testUtils'
import { TrailStoryApp } from './TrailStoryApp'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  exitView: vi.fn(),
  video: {
    state: { status: 'idle' } as TrailStoryExportState,
    start: vi.fn(),
    cancel: vi.fn(),
    reset: vi.fn(),
  },
  loader: {
    loading: false,
    errorMessage: null as string | null,
    loadFile: vi.fn(),
    loadDemo: vi.fn(),
  },
}))

vi.mock('@/components/trailStory/preview/IdleMap', () => ({ IdleMap: () => null }))
vi.mock('next/navigation', async importOriginal => ({
  ...await importOriginal<typeof NextNavigation>(),
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => '/en-US/trail-story',
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/hooks/trailStory/useTrailStoryExport', () => ({
  useTrailStoryExport: () => mocks.video,
}))
vi.mock('@/hooks/trailStory/useTrailStoryRouteLoader', () => ({
  useTrailStoryRouteLoader: () => mocks.loader,
}))
vi.mock('@/hooks/trailStory/useTrailStoryRenderer', () => ({
  useTrailStoryRenderer: () => ({
    data: null,
    template: null,
    renderer: {},
    shownBaseMap: 'satellite',
    isPending: false,
  }),
}))
vi.mock('@/hooks/trailStory/useTrailStoryCapability', () => ({
  useTrailStoryCapability: () => ({
    support: 'supported',
    reason: null,
    supports: () => true,
  }),
}))
vi.mock('@/hooks/trailStory/useTrailStoryPlayer', () => ({
  useTrailStoryPlayer: () => ({
    exitView: mocks.exitView,
    subscribeOrientation: () => () => {},
  }),
}))

const MAKING: TrailStoryExportState = {
  status: 'making',
  progress: 0.5,
  doneFrames: 5,
  totalFrames: 10,
}

describe('TrailStoryApp', () => {
  beforeEach(() => {
    mocks.loader.loading = false
    mocks.loader.errorMessage = null
    mocks.video.state = { status: 'idle' }
    vi.clearAllMocks()
    const { actions } = useTrailStoryStore.getState()
    actions.reset()
    actions.setRoute(createDemoTrailRoute('Demo'))
    actions.setActiveStep('export')
  })

  afterEach(() => {
    act(() => cleanup())
    vi.unstubAllGlobals()
  })

  const makeButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Make video' })
  const announcer = () => screen.getByTestId('export-announcer')

  it('closes the sheet from its title bar on narrow screens and returns the focus to the step', () => {
    useTrailStoryStore.getState().actions.setActiveStep('time')
    renderWithProviders(<TrailStoryApp />)
    // Narrow screens with a route keep the panel as it is.
    expect(screen.getByRole('heading', { name: '2/7 Timeline' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }))

    expect(useTrailStoryStore.getState().activeStep).toBeNull()
    expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull()
    expect(document.activeElement?.getAttribute('data-step')).toBe('time')
  })

  it('can close the sheet while a video is being made', () => {
    mocks.video.state = MAKING
    renderWithProviders(<TrailStoryApp />)

    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }))

    expect(useTrailStoryStore.getState().activeStep).toBeNull()
    expect(document.activeElement?.getAttribute('data-step')).toBe('export')
  })

  it('has no close button on the desktop panel', () => {
    renderApp()

    expect(screen.queryByRole('button', { name: 'Close settings' })).toBeNull()
  })

  it.each([['desktop', true], ['narrow', false]])('scrolls back to the top on another step (%s)', (_, wide) => {
    useTrailStoryStore.getState().actions.setActiveStep('time')
    renderWithProviders(<TrailStoryApp />, { wide })
    const scroller = screen.getByTestId('panel-scroll')
    const next = screen.getByRole('button', { name: 'Next' })
    scroller.scrollTop = 120
    next.focus()

    fireEvent.click(next)

    expect(useTrailStoryStore.getState().activeStep).toBe('style')
    expect(scroller.scrollTop).toBe(0)
    expect(document.activeElement).toBe(next)
  })

  it('allows making a video once the route is ready', () => {
    renderApp()

    expect(makeButton().disabled).toBe(false)
  })

  it('leaves the free view before making starts', () => {
    renderApp()

    fireEvent.click(makeButton())

    expect(mocks.exitView).toHaveBeenCalledBefore(mocks.video.start)
  })

  it('locks the make button while another file is being read', () => {
    mocks.loader.loading = true
    renderApp()

    expect(makeButton().disabled).toBe(true)
  })

  it('notifies a rejected file when the route step is not showing', () => {
    mocks.loader.errorMessage = 'Bad file'
    renderApp()

    expect(notifications.show).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: 'Bad file' }))
  })

  it('does not repeat an error the route step already shows', () => {
    useTrailStoryStore.getState().actions.setActiveStep('route')
    mocks.loader.errorMessage = 'Bad file'
    renderApp()

    expect(screen.getByRole('alert').textContent).toContain('Bad file')
    expect(notifications.show).not.toHaveBeenCalled()
  })

  it('has no demo button on the upload guide, and lets it be closed', () => {
    useTrailStoryStore.getState().actions.removeRoute()
    renderApp()

    expect(screen.getByRole('button', { name: 'Choose file' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Use the demo route' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('button', { name: 'Choose file' })).toBeNull()
    expect(document.activeElement?.getAttribute('data-step')).toBe('route')
  })

  it('still notifies a rejected file after the upload guide is closed', () => {
    useTrailStoryStore.getState().actions.removeRoute()
    const { rerender } = renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    mocks.loader.errorMessage = 'Bad file'
    rerender()

    expect(notifications.show).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: 'Bad file' }))
  })

  it('lists the loaded route and brings the closed guide back once it is removed', () => {
    const { actions } = useTrailStoryStore.getState()
    actions.removeRoute()
    actions.setActiveStep('route')
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    act(() => actions.setRoute(createDemoTrailRoute('Demo')))

    expect(screen.getByRole('list', { name: 'Loaded routes' }).querySelectorAll('li')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Remove route Demo' }))

    expect(useTrailStoryStore.getState().route).toBeNull()
    expect(mocks.video.reset).toHaveBeenCalledOnce()
    expect(screen.queryByRole('list', { name: 'Loaded routes' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Choose file' })).toBeTruthy()
    expect(document.activeElement?.textContent).toContain('Upload a route file')
  })

  it.each(['loading', 'making'] as const)('does not remove the route while %s', (busy) => {
    useTrailStoryStore.getState().actions.setActiveStep('route')
    mocks.loader.loading = busy === 'loading'
    mocks.video.state = busy === 'making' ? MAKING : { status: 'idle' }
    renderApp()

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Remove route Demo' }).disabled).toBe(true)
  })

  it('asks before the logo link leaves a video being made', async () => {
    mocks.video.state = MAKING
    renderApp()

    const followed = fireEvent.click(screen.getByRole('link', { name: 'TrailKit' }))

    expect(followed).toBe(false)
    expect(mocks.push).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Leave' }))
    expect(mocks.push).toHaveBeenCalledOnce()
    expect(mocks.push.mock.calls[0][0]).toBe('/en-US')
  })

  it('asks before a drawer link leaves a video being made, and can stay', async () => {
    mocks.video.state = MAKING
    renderApp()

    fireEvent.click(screen.getByRole('button', { name: 'Main menu' }))
    fireEvent.click(await screen.findByRole('link', { name: 'Home' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Keep making' }))

    expect(mocks.push).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Leave' })).toBeNull()
  })

  it('warns before closing or reloading only while making', () => {
    mocks.video.state = MAKING
    renderApp()
    const whileMaking = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(whileMaking)

    act(() => cleanup())
    mocks.video.state = { status: 'idle' }
    renderApp()
    const afterwards = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(afterwards)

    expect(whileMaking.defaultPrevented).toBe(true)
    expect(afterwards.defaultPrevented).toBe(false)
  })

  it('switches the preview and playbar to fullscreen and back, also on Esc', async () => {
    let element: Element | null = null
    const change = (next: Element | null, target: Element) => {
      element = next
      act(() => {
        target.dispatchEvent(new Event('fullscreenchange', { bubbles: true }))
      })
    }
    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      value: true,
    })
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => element,
    })
    renderApp()
    const main = screen.getByRole('main')
    main.requestFullscreen = vi.fn(async () => change(main, main))
    useTrailStoryStore.getState().actions.setActiveStep(null)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
    })
    expect(main.requestFullscreen).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Exit full screen' })).toBeTruthy()

    // The browser leaving by itself.
    change(null, main)
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeTruthy()

    Reflect.deleteProperty(document, 'fullscreenEnabled')
    Reflect.deleteProperty(document, 'fullscreenElement')
  })

  it('announces the start without the per-frame progress', () => {
    mocks.video.state = MAKING
    renderApp()

    expect(announcer().textContent).toBe('Drawing the video frame by frame')
    expect(notifications.show).not.toHaveBeenCalled()
  })

  it.each([
    ['done', 'Your video is ready'],
    ['failed', 'Video making was interrupted'],
  ] as const)('announces and notifies "%s" while the panel is collapsed', (status, message) => {
    useTrailStoryStore.getState().actions.setActiveStep(null)
    mocks.video.state = status === 'done'
      ? {
        status,
        file: new File([], 'a.mp4'),
      }
      : {
        status,
        progress: 0.5,
      }
    renderApp()

    expect(announcer().textContent).toBe(message)
    expect(notifications.show).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message }))
  })
})

function renderApp() {
  // The header logo is desktop only.
  const view = renderWithProviders(<TrailStoryApp />, { wide: true })
  return { rerender: () => view.rerender(<TrailStoryApp />) }
}
