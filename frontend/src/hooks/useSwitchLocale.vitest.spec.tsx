import { act, cleanup, renderHook } from '@testing-library/react'
import type * as NextNavigation from 'next/navigation'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSwitchLocale } from './useSwitchLocale'

const push = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', async importOriginal => ({
  ...await importOriginal<typeof NextNavigation>(),
  useRouter: () => ({ push }),
  usePathname: () => window.location.pathname,
}))

function renderSwitchLocale() {
  return renderHook(() => useSwitchLocale(), {
    wrapper: ({ children }) => (
      <NextIntlClientProvider
        locale="en-US"
        messages={{}}
      >
        {children}
      </NextIntlClientProvider>
    ),
  })
}

describe('useSwitchLocale', () => {
  beforeEach(() => {
    push.mockClear()
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('keeps the current path, query and hash', () => {
    window.history.replaceState(null, '', '/en-US/fit-file-viewer?tab=map#lap-2')
    const { result } = renderSwitchLocale()

    act(() => result.current('zh-TW'))

    expect(push).toHaveBeenCalledExactlyOnceWith('/zh-TW/fit-file-viewer?tab=map#lap-2')
  })

  it('switches the home page to the other home page', () => {
    window.history.replaceState(null, '', '/en-US')
    const { result } = renderSwitchLocale()

    act(() => result.current('zh-TW'))

    expect(push).toHaveBeenCalledExactlyOnceWith('/zh-TW')
  })

  it('saves the locale, with the 7 day cookie written last', () => {
    window.history.replaceState(null, '', '/en-US/peaks')
    const setCookie = vi.spyOn(document, 'cookie', 'set')
    const { result } = renderSwitchLocale()

    act(() => result.current('zh-TW'))

    expect(localStorage.getItem('locale')).toBe('zh-TW')
    // next-intl writes a session cookie while navigating; ours must override it
    expect(setCookie).toHaveBeenLastCalledWith('NEXT_LOCALE=zh-TW; path=/; max-age=604800')
  })
})
