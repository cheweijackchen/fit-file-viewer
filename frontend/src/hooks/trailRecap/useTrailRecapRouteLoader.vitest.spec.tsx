import { act, renderHook } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { loadTrailRoute } from '@/lib/routeFile/loadRoute'
import { TrailRouteError } from '@/lib/routeFile/routeError'
import { useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { useTrailRecapRouteLoader } from './useTrailRecapRouteLoader'
import enUS from '../../../messages/en-US.json'
import zhTW from '../../../messages/zh-TW.json'

vi.mock('@/lib/routeFile/loadRoute', () => ({ loadTrailRoute: vi.fn() }))

const MESSAGES = {
  'en-US': enUS,
  'zh-TW': zhTW
}

function renderLoader(locale: keyof typeof MESSAGES = 'zh-TW') {
  const wrapper = ({ children }: { children: ReactNode; }) => (
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
    >{children}</NextIntlClientProvider>
  )
  return renderHook(() => useTrailRecapRouteLoader(), { wrapper }).result
}

describe('useTrailRecapRouteLoader', () => {
  afterEach(() => {
    vi.clearAllMocks()
    useTrailRecapStore.getState().actions.removeRoute()
  })

  it.each(['en-US', 'zh-TW'] as const)('explains a file without a GPS track in %s and stays on upload', async (locale) => {
    vi.mocked(loadTrailRoute).mockRejectedValue(new TrailRouteError('no-track'))
    const result = renderLoader(locale)
    await act(() => result.current.loadFile(new File([], 'a.gpx')))
    expect(result.current.errorMessage).toContain('GPS')
    expect(useTrailRecapStore.getState().stage).toBe('upload')
  })

  it('loads the demo route under its translated name', async () => {
    const result = renderLoader()
    await act(() => result.current.loadDemo())
    expect(useTrailRecapStore.getState().route?.name).toBe(zhTW['trail-recap'].upload.demoName)
    expect(useTrailRecapStore.getState().stage).toBe('gallery')
  })

  it('keeps only the last pick when an earlier file is read more slowly', async () => {
    let finishSlow = () => {}
    vi.mocked(loadTrailRoute)
      .mockImplementationOnce(() => new Promise((resolve) => {
        finishSlow = () => resolve(createDemoTrailRoute('slow'))
      }))
      .mockResolvedValueOnce(createDemoTrailRoute('fast'))
    const result = renderLoader()
    await act(async () => {
      const slow = result.current.loadFile(new File([], 'slow.gpx'))
      await result.current.loadFile(new File([], 'fast.gpx'))
      finishSlow()
      await slow
    })
    expect(useTrailRecapStore.getState().route?.name).toBe('fast')
  })
})
