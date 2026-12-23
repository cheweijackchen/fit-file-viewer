import { cleanup, screen } from '@testing-library/react'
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

  it('links to home, the other tools and the project', () => {
    renderDrawer(true)
    const hrefs = screen.getAllByRole('link').map(link => link.getAttribute('href'))

    expect(hrefs).toEqual([
      '/en-US',
      '/en-US/fit-file-viewer',
      '/en-US/peaks',
      '/en-US/hiking-trail-planner',
      '/en-US/map',
      'https://github.com/cheweijackchen/trail-kit',
    ])
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })

  it('adds language and appearance switches on narrow screens', () => {
    renderDrawer(false)

    expect(screen.getByRole('radio', { name: '中文' })).toBeDefined()
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeDefined()
  })
})
