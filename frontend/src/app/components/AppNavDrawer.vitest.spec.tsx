import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type * as NextNavigation from 'next/navigation'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppNavDrawer } from './AppNavDrawer'
import messages from '../../../messages/en-US.json'

const push = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', async importOriginal => ({
  ...await importOriginal<typeof NextNavigation>(),
  useRouter: () => ({ push }),
  usePathname: () => window.location.pathname,
}))

describe('AppNavDrawer', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    })
    push.mockClear()
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  function renderDrawer(onClose = () => {}) {
    render(
      <NextIntlClientProvider
        locale="en-US"
        messages={messages}
      >
        <MantineProvider>
          <AppNavDrawer
            opened
            onClose={onClose}
          />
        </MantineProvider>
      </NextIntlClientProvider>,
    )
  }

  it('groups the tools by Plan, Track and Share, in that order before About', () => {
    renderDrawer()

    const groups = ['Plan', 'Track', 'Share'].map(name => screen.getByRole('button', { name }))
    const items = [...groups, screen.getByRole('link', { name: 'About' })]

    items.slice(1).forEach((item, index) => {
      expect(items[index].compareDocumentPosition(item)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })
  })

  it.each([
    ['Plan', ['/en-US/hiking-trail-planner', '/en-US/map']],
    ['Track', ['/en-US/fit-file-viewer', '/en-US/peaks']],
    ['Share', ['/en-US/trail-story', '/en-US/trail-recap']],
  ])('shows the %s tools by default and collapses only that group', (name, hrefs) => {
    window.history.replaceState(null, '', '/en-US')
    renderDrawer()
    const toggle = screen.getByRole('button', { name })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const panel = toggle.nextElementSibling as HTMLElement
    const links = within(panel).getAllByRole('link')
    expect(links.map(link => link.getAttribute('href'))).toEqual(hrefs)

    fireEvent.click(toggle)

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(2)
  })

  it('links About to the localized about page and closes the drawer', () => {
    const onClose = vi.fn()
    renderDrawer(onClose)
    const about = screen.getByRole('link', { name: 'About' })
    expect(about.getAttribute('href')).toBe('/en-US/about')

    fireEvent.click(about)

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('no longer offers Blog or Community', () => {
    renderDrawer()

    expect(screen.queryByText('Blog')).toBeNull()
    expect(screen.queryByText('Community')).toBeNull()
  })

  it('stays on the current page when switching language', () => {
    window.history.replaceState(null, '', '/en-US/fit-file-viewer')
    renderDrawer()

    fireEvent.click(screen.getByRole('radio', { name: '中文' }))

    expect(push).toHaveBeenCalledExactlyOnceWith('/zh-TW/fit-file-viewer')
  })
})
