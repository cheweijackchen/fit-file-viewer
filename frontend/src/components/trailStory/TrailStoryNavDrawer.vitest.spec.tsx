import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import type * as NextNavigation from 'next/navigation'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from './testUtils'
import { TrailStoryNavDrawer } from './TrailStoryNavDrawer'

vi.mock('next/navigation', async importOriginal => ({
  ...await importOriginal<typeof NextNavigation>(),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/en-US/trail-story',
}))

function renderDrawer(isDesktop: boolean) {
  renderWithProviders(
    <TrailStoryNavDrawer
      opened
      isDesktop={isDesktop}
      locked={false}
      onClose={() => {}}
      onNavigate={() => {}}
    />,
  )
}

describe('TrailStoryNavDrawer', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('links to home, every header tool and About, in order', () => {
    renderDrawer(true)
    const hrefs = screen.getAllByRole('link').map(link => link.getAttribute('href'))

    expect(hrefs).toEqual([
      '/en-US',
      '/en-US/hiking-trail-planner',
      '/en-US/map',
      '/en-US/fit-file-viewer',
      '/en-US/peaks',
      '/en-US/trail-story',
      '/en-US/trail-recap',
      '/en-US/about',
    ])
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })

  it.each([
    ['Plan', ['/en-US/hiking-trail-planner', '/en-US/map']],
    ['Track', ['/en-US/fit-file-viewer', '/en-US/peaks']],
    ['Share', ['/en-US/trail-story', '/en-US/trail-recap']],
  ])('shows the %s tools by default and lets the group collapse', (name, hrefs) => {
    renderDrawer(true)
    const toggle = screen.getByRole('button', { name })
    const panel = toggle.nextElementSibling as HTMLElement

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(within(panel).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(hrefs)

    fireEvent.click(toggle)

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it.each([
    [/^Trail Recap/, '/trail-recap'],
    [/^Home$/, '/'],
    [/^About$/, '/about'],
  ])('asks before leaving through %s', (name, href) => {
    const onClose = vi.fn()
    const onNavigate = vi.fn((event: React.MouseEvent) => event.preventDefault())
    renderWithProviders(
      <TrailStoryNavDrawer
        opened
        locked
        isDesktop
        onClose={onClose}
        onNavigate={onNavigate}
      />,
    )

    fireEvent.click(screen.getByRole('link', { name }))

    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(expect.anything(), href)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('marks the current page and only closes on it', () => {
    const onClose = vi.fn()
    const onNavigate = vi.fn()
    renderWithProviders(
      <TrailStoryNavDrawer
        opened
        locked
        isDesktop
        onClose={onClose}
        onNavigate={onNavigate}
      />,
    )
    const current = screen.getByRole('link', { name: /^Trail Story/ })

    expect(current.getAttribute('aria-current')).toBe('page')
    fireEvent.click(current)
    expect(onClose).toHaveBeenCalledOnce()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('adds language and appearance switches on narrow screens', () => {
    renderDrawer(false)

    expect(screen.getByRole('radio', { name: '中文' })).toBeDefined()
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeDefined()
  })
})
