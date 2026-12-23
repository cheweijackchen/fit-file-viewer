import { MantineProvider } from '@mantine/core'
import { render } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { vi } from 'vitest'
import messages from '../../../messages/en-US.json'

/** Renders with the providers the Trail Story components need, plus the browser APIs jsdom lacks. */
export function renderWithProviders(ui: React.ReactNode, { wide = false } = {}) {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  return render(ui, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider
        locale="en-US"
        messages={messages}
      >
        <MantineProvider env="test">{children}</MantineProvider>
      </NextIntlClientProvider>
    ),
  })
}
