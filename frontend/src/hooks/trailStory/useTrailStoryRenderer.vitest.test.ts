import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadShareFonts } from '@/lib/shareImage/resolveStyle'
import type * as ResolveStyle from '@/lib/shareImage/resolveStyle'
import type { ShareLabels } from '@/lib/shareImage/types'
import { createDemoTrailRoute } from '@/lib/trailStory/demoRoute'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { useTrailStoryRenderer } from './useTrailStoryRenderer'

const created = vi.hoisted(() => ({ options: [] as { onBaseMapError?: () => void; onOverlayError?: () => void; }[] }))

vi.mock('@/lib/trailStory/idleStageRenderer', () => ({
  createIdleStageRenderer: (options: typeof created.options[number]) => {
    created.options.push(options)
    return { dispose: () => {} }
  },
}))
vi.mock('@/lib/shareImage/resolveStyle', async importOriginal => ({
  ...await importOriginal<typeof ResolveStyle>(),
  loadShareFonts: vi.fn(),
}))
vi.mock('@/lib/shareVideo/resolveVideoStyle', () => ({
  resolveVideoStyle: () => ({
    fonts: {
      text: 'sans-serif',
      numeric: 'monospace',
    },
  }),
}))
vi.mock('@/lib/shareVideo/templates', async () => {
  const createRenderer = (_: unknown, options: typeof created.options[number]) => {
    created.options.push(options)
    return {}
  }
  return {
    VIDEO_TEMPLATES: new Proxy({}, {
      get: (_, id) => ({
        id,
        maxStats: 3,
        createRenderer,
      }),
    }),
  }
})

const LABELS = { distance: 'Distance' } as ShareLabels

describe('useTrailStoryRenderer pending state', () => {
  let finishFonts: () => void
  let failFonts: (error: Error) => void

  beforeEach(() => {
    vi.mocked(loadShareFonts).mockImplementation(() => new Promise<void>((resolve, reject) => {
      finishFonts = resolve
      failFonts = reject
    }))
    const { actions } = useTrailStoryStore.getState()
    actions.reset()
    actions.setRoute(createDemoTrailRoute('Demo'))
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('stays pending until the fonts for the current text are loaded', async () => {
    const { result, rerender } = renderHook(({ labels }) => useTrailStoryRenderer(labels), { initialProps: { labels: LABELS } })

    expect(result.current.isPending).toBe(true)
    await act(async () => finishFonts())
    expect(result.current.isPending).toBe(false)

    rerender({ labels: { distance: '距離' } as ShareLabels })
    expect(result.current.isPending).toBe(true)
    await act(async () => finishFonts())
    expect(result.current.isPending).toBe(false)
  })

  it('does not stay locked when the fonts fail to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderHook(() => useTrailStoryRenderer(LABELS))

    await act(async () => failFonts(new Error('offline')))

    expect(result.current.isPending).toBe(false)
    expect(result.current.renderer).not.toBeNull()
  })
})

describe('useTrailStoryRenderer load failures', () => {
  beforeEach(() => {
    vi.mocked(loadShareFonts).mockResolvedValue(undefined)
    useTrailStoryStore.getState().actions.reset()
    created.options.length = 0
  })

  afterEach(() => {
    cleanup()
  })

  const fail = () => act(async () => {
    created.options.at(-1)?.onBaseMapError?.()
    created.options.at(-1)?.onOverlayError?.()
  })

  it('forgets them when a route is added or removed, and reports them again', async () => {
    const { actions } = useTrailStoryStore.getState()
    const { result } = renderHook(() => useTrailStoryRenderer(LABELS))
    const failures = () => [result.current.baseMapFailed, result.current.overlayFailed]

    await fail()
    expect(failures()).toEqual([true, true])

    await act(async () => actions.setRoute(createDemoTrailRoute('Demo')))
    expect(failures()).toEqual([false, false])
    await fail()
    expect(failures()).toEqual([true, true])

    await act(async () => actions.removeRoute())
    expect(failures()).toEqual([false, false])
  })
})
