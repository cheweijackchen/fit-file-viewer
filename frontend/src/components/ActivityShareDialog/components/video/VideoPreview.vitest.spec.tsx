import { MantineProvider } from '@mantine/core'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPlayhead, type Playhead } from '@/lib/shareVideo/playhead'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { VideoPreview } from './VideoPreview'
import messages from '../../../../../messages/en-US.json'

const DURATION = 1000
const COVER = -1

let frames: Map<number, FrameRequestCallback>
let now: number

function runFrames(count: number) {
  act(() => {
    for (let i = 0; i < count; i++) {
      now += 100
      const due = [...frames.values()]
      frames.clear()
      due.forEach(callback => callback(now))
    }
  })
}

function setup(playhead?: Playhead) {
  const drawn: number[] = []
  const preload = vi.fn(() => Promise.resolve())
  const makeRenderer = (): VideoFrameRenderer => ({
    durationMs: DURATION,
    drawFrame: (_, tMs) => drawn.push(tMs),
    drawThumbnail: () => drawn.push(COVER),
    preload,
  })
  const element = () => (
    <NextIntlClientProvider
      locale="en-US"
      messages={messages}
    >
      <MantineProvider>
        <VideoPreview
          template={VIDEO_TEMPLATES.routeReveal}
          renderer={makeRenderer()}
          paused={false}
          playhead={playhead}
        />
      </MantineProvider>
    </NextIntlClientProvider>
  )
  const view = render(element())
  return {
    drawn,
    preload,
    rebuild: () => view.rerender(element()),
  }
}

describe('VideoPreview', () => {
  beforeEach(() => {
    let id = 0
    now = 0
    frames = new Map()
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++id, callback)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (frame: number) => frames.delete(frame))
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      save: vi.fn(),
      scale: vi.fn(),
      restore: vi.fn(),
    } as unknown as RenderingContext)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('plays by itself and loops without a playhead; a rebuild resumes it', () => {
    const { drawn, preload, rebuild } = setup()
    expect(preload).toHaveBeenCalled()
    runFrames(14)
    expect(drawn.at(-1)).toBe(300)
    fireEvent.click(screen.getByRole('button', { name: 'Pause preview' }))
    expect(screen.getByRole('button', { name: 'Play preview' })).toBeTruthy()
    rebuild()
    expect(screen.getByRole('button', { name: 'Pause preview' })).toBeTruthy()
  })

  it('rests on the cover with a playhead and loops once played', () => {
    const { drawn, preload, rebuild } = setup(createPlayhead({ loop: true }))
    runFrames(5)
    rebuild()
    runFrames(5)
    expect(new Set(drawn)).toEqual(new Set([COVER]))
    expect(preload).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Play preview' }))
    expect(preload).toHaveBeenCalled()
    runFrames(14)
    expect(drawn).toContain(900)
    expect(drawn.at(-1)).toBeLessThan(500)
    fireEvent.click(screen.getByRole('button', { name: 'Pause preview' }))
    rebuild()
    expect(screen.getByRole('button', { name: 'Play preview' })).toBeTruthy()
  })
})
