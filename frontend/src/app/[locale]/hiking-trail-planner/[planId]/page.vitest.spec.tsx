import { MantineProvider } from '@mantine/core'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { get, set } from 'idb-keyval'
import { NextIntlClientProvider } from 'next-intl'
import { Suspense } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HikingPlan } from '@/model/hikingTrail'
import { useHikingTrailStore } from '@/store/hikingTrail/useHikingTrailStore'
import PlanDetailPage from './page'
import messages from '../../../../../messages/en-US.json'

// The store starts reading as soon as it is imported; that first read never settles
vi.mock('idb-keyval', () => ({
  get: vi.fn(() => new Promise(() => {})),
  set: vi.fn(async () => {}),
  del: vi.fn(async () => {}),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string; }) => <a href={href}>{children}</a>,
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn()
  }),
}))

vi.mock('@/components/TrailGraph', () => ({ TrailGraph: () => null }))

const PLAN: HikingPlan = {
  id: 'plan-1',
  name: 'Saved trip',
  trailIds: [],
  paceMultiplier: 1.25,
  days: [
    {
      id: 'day-1',
      badges: [],
      stops: []
    },
    {
      id: 'day-2',
      badges: [],
      stops: []
    },
  ],
  createdAt: 1,
  updatedAt: 1,
}

const FINISH = messages['hiking-trail-planner'].planDetail.editToolbar.finishEditing

let resolveRead: (value: string) => void
let rejectRead: (error: Error) => void

async function renderPage(planId: string) {
  // Reads storage again, as a full page load would, and leaves the read pending
  vi.mocked(get).mockImplementationOnce(() => new Promise((resolve, reject) => {
    resolveRead = resolve
    rejectRead = reject
  }))
  void useHikingTrailStore.persist.rehydrate()

  const params = Promise.resolve({ planId })
  const searchParams = Promise.resolve({ edit: 'true' })
  await act(async () => {
    render(
      <NextIntlClientProvider
        locale="en-US"
        messages={messages}
      >
        <MantineProvider>
          <Suspense>
            <PlanDetailPage
              params={params}
              searchParams={searchParams}
            />
          </Suspense>
        </MantineProvider>
      </NextIntlClientProvider>,
    )
  })
}

async function finishReading(plans: HikingPlan[]) {
  await act(async () => resolveRead(JSON.stringify({
    state: { plans },
    version: 0
  })))
}

describe('PlanDetailPage opened with ?edit=true', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    })
    useHikingTrailStore.setState({ plans: [] })
    vi.mocked(set).mockClear()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows only a loading state while storage is still being read', async () => {
    await renderPage(PLAN.id)

    expect(screen.queryByRole('status', { name: messages['hiking-trail-planner'].planDetail.loading })).not.toBeNull()
    expect(screen.queryByRole('button', { name: FINISH })).toBeNull()
    expect(screen.queryByText('計畫不存在')).toBeNull()
  })

  it('fills the editor with the saved plan and keeps it unchanged on finish', async () => {
    await renderPage(PLAN.id)
    await finishReading([PLAN])

    expect(screen.queryByDisplayValue(PLAN.name)).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: FINISH }))

    expect(useHikingTrailStore.getState().plans).toEqual([{
      ...PLAN,
      updatedAt: expect.any(Number)
    }])
  })

  it('shows not found once reading ends without that plan', async () => {
    await renderPage('missing')
    await finishReading([PLAN])

    expect(screen.queryByText('計畫不存在')).not.toBeNull()
  })

  it('shows an error and writes nothing when storage cannot be read', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    await renderPage(PLAN.id)
    await act(async () => rejectRead(new Error('read failed')))

    expect(screen.queryByRole('alert')?.textContent).toContain(messages['hiking-trail-planner'].planDetail.loadError.title)
    expect(screen.queryByRole('button', { name: FINISH })).toBeNull()
    expect(consoleError).toHaveBeenCalled()
    expect(set).not.toHaveBeenCalled()
  })
})
