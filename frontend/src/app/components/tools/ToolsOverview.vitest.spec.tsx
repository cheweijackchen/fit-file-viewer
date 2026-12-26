import { MantineProvider } from '@mantine/core'
import { cleanup, render, screen } from '@testing-library/react'
import type * as NextNavigation from 'next/navigation'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToolsOverview } from './ToolsOverview'
import messages from '../../../../messages/en-US.json'

vi.mock('next/navigation', async importOriginal => ({
  ...await importOriginal<typeof NextNavigation>(),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/en-US/tools',
}))

describe('ToolsOverview', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('links to the five finished tools and leaves Trail Recap out', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    render(
      <NextIntlClientProvider
        locale="en-US"
        messages={messages}
      >
        <MantineProvider>
          <ToolsOverview />
        </MantineProvider>
      </NextIntlClientProvider>,
    )

    const starts = screen.getAllByRole('link', { name: /^Get started with/ })

    expect(starts.map(link => link.getAttribute('href'))).toEqual([
      '/en-US/hiking-trail-planner',
      '/en-US/map',
      '/en-US/fit-file-viewer',
      '/en-US/peaks',
      '/en-US/trail-story',
    ])
    expect(screen.queryByText('Trail Recap')).toBeNull()
  })
})
