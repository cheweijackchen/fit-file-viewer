import { act, renderHook } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadTrailRoute } from '@/lib/trailStory/loadRoute'
import { TrailRouteError, type TrailRouteErrorCode } from '@/lib/trailStory/routeError'
import { useTrailStoryRouteLoader } from './useTrailStoryRouteLoader'
import enUS from '../../../messages/en-US.json'
import zhTW from '../../../messages/zh-TW.json'

vi.mock('@/lib/trailStory/loadRoute', () => ({ loadTrailRoute: vi.fn() }))

const MESSAGES = {
  'en-US': enUS,
  'zh-TW': zhTW
}

async function errorMessage(locale: keyof typeof MESSAGES, code: TrailRouteErrorCode) {
  vi.mocked(loadTrailRoute).mockRejectedValue(new TrailRouteError(code))
  const wrapper = ({ children }: { children: ReactNode; }) => (
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
    >{children}</NextIntlClientProvider>
  )
  const { result } = renderHook(() => useTrailStoryRouteLoader(), { wrapper })
  await act(async () => {
    await result.current.loadFile(new File([], 'a.gpx'))
  })
  return result.current.errorMessage
}

describe('useTrailStoryRouteLoader error messages', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it.each(['en-US', 'zh-TW'] as const)('names the size limit in %s', async (locale) => {
    expect(await errorMessage(locale, 'too-large')).toContain('20MB')
  })

  it.each(['en-US', 'zh-TW'] as const)('names the point limit, not the file size, in %s', async (locale) => {
    const message = await errorMessage(locale, 'too-many-points')
    expect(message).toContain('150,000')
    expect(message).not.toContain('MB')
  })
})
