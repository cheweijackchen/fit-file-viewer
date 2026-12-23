import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

  it('stays on the current page when switching language', () => {
    window.history.replaceState(null, '', '/en-US/fit-file-viewer')
    render(
      <NextIntlClientProvider
        locale="en-US"
        messages={messages}
      >
        <MantineProvider>
          <AppNavDrawer
            opened
            toolLinks={null}
            onClose={() => {}}
          />
        </MantineProvider>
      </NextIntlClientProvider>,
    )

    fireEvent.click(screen.getByRole('radio', { name: '中文' }))

    expect(push).toHaveBeenCalledExactlyOnceWith('/zh-TW/fit-file-viewer')
  })
})
