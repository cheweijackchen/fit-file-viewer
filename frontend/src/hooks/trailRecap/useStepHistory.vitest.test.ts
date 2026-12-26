import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStepHistory } from './useStepHistory'

const onStep = () => window.history.state?.trailRecapStep === true

/** Lets jsdom deliver a queued history traversal. */
const traverse = async (run: () => void = () => undefined) => {
  await act(async () => {
    run()
    await new Promise(resolve => setTimeout(resolve, 30))
  })
}

describe('useStepHistory', () => {
  beforeEach(() => {
    window.history.pushState({ base: true }, '')
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  function setup(held: boolean, onBack = vi.fn(() => false)) {
    return {
      onBack,
      ...renderHook(props => useStepHistory({
        ...props,
        onBack,
      }), {
        initialProps: { held },
        wrapper: StrictMode,
      }),
    }
  }

  it('adds one entry while held and takes it out when closed in the page', async () => {
    const length = window.history.length
    const { rerender, onBack } = setup(false)
    expect(onStep()).toBe(false)
    rerender({ held: true })
    expect(onStep()).toBe(true)
    expect(window.history.length).toBe(length + 1)
    rerender({ held: false })
    await waitFor(() => expect(window.history.state).toEqual({ base: true }))
    expect(onBack).not.toHaveBeenCalled()
  })

  it('reports Back instead of leaving', async () => {
    const { onBack } = setup(true)
    await traverse(() => window.history.back())
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(window.history.state).toEqual({ base: true })
  })

  it('stays on the step when asked to', async () => {
    const { onBack } = setup(true, vi.fn(() => true))
    await traverse(() => window.history.back())
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onStep()).toBe(true)
  })

  it('survives closing and opening again at once', async () => {
    const { rerender, onBack } = setup(true)
    rerender({ held: false })
    rerender({ held: true })
    await traverse()
    expect(onBack).not.toHaveBeenCalled()
    expect(onStep()).toBe(true)
  })

  it('does not go back once another page is on its way', async () => {
    const { result, rerender } = setup(true)
    const back = vi.spyOn(window.history, 'back')
    act(() => result.current.suspend())
    // E.g. the video finished before the next page was loaded.
    rerender({ held: false })
    await traverse()
    expect(back).not.toHaveBeenCalled()
  })

  it('works again when the page stays after all', async () => {
    const { result, rerender, onBack } = setup(true)
    act(() => result.current.suspend())
    rerender({ held: false })
    rerender({ held: true })
    await traverse(() => window.history.back())
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('leaves an entry that no longer means anything, once', async () => {
    window.history.pushState({ trailRecapStep: true }, '')
    const back = vi.spyOn(window.history, 'back')
    setup(false)
    await waitFor(() => expect(window.history.state).toEqual({ base: true }))
    expect(back).toHaveBeenCalledTimes(1)
  })
})
