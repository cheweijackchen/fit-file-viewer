import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocaleRestorer } from './LocaleRestorer'

const router = vi.hoisted(() => ({ replace: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => router }))

function renderAt(url: string) {
  window.history.replaceState(null, '', url)
  render(<LocaleRestorer />)
}

describe('LocaleRestorer', () => {
  beforeEach(() => {
    router.replace.mockClear()
    localStorage.clear()
    document.cookie = 'NEXT_LOCALE=; path=/; max-age=0'
  })

  afterEach(() => {
    cleanup()
  })

  it('swaps only the locale prefix, keeping path, query and hash', () => {
    localStorage.setItem('locale', 'zh-TW')
    renderAt('/en-US/fit-file-viewer?tab=map#lap-2')

    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/zh-TW/fit-file-viewer?tab=map#lap-2')
    expect(document.cookie).toContain('NEXT_LOCALE=zh-TW')
  })

  it('swaps the locale home page', () => {
    localStorage.setItem('locale', 'zh-TW')
    renderAt('/en-US')

    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/zh-TW')
  })

  it('sends the root path to the saved locale home page', () => {
    localStorage.setItem('locale', 'zh-TW')
    renderAt('/?from=pwa')

    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/zh-TW?from=pwa')
  })

  it('does not navigate when already on the saved locale, but restores the cookie', () => {
    localStorage.setItem('locale', 'zh-TW')
    renderAt('/zh-TW/peaks')

    expect(router.replace).not.toHaveBeenCalled()
    expect(document.cookie).toContain('NEXT_LOCALE=zh-TW')
  })

  it('leaves pages without a locale prefix alone', () => {
    localStorage.setItem('locale', 'zh-TW')
    renderAt('/demo/demo-vector-map')

    expect(router.replace).not.toHaveBeenCalled()
  })

  it('does nothing when the cookie still exists', () => {
    localStorage.setItem('locale', 'zh-TW')
    document.cookie = 'NEXT_LOCALE=en-US; path=/'
    renderAt('/en-US/peaks')

    expect(router.replace).not.toHaveBeenCalled()
  })

  it('ignores a missing or unsupported saved locale', () => {
    renderAt('/en-US/peaks')
    cleanup()
    localStorage.setItem('locale', 'ja-JP')
    renderAt('/en-US/peaks')

    expect(router.replace).not.toHaveBeenCalled()
  })
})
