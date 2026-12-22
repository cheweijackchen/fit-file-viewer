import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useKeyboardInset } from './useKeyboardInset'

const DIALOG_HEIGHT = 700
const BROWSER_TOOLBAR = 56
const KEYBOARD = 370

class FakeViewport extends EventTarget {
  height = DIALOG_HEIGHT
  offsetTop = 0
  scale = 1
}

let viewport: FakeViewport

function renderInset() {
  const element = document.createElement('div')
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, DIALOG_HEIGHT))
  const ref = { current: element }
  return renderHook(() => useKeyboardInset(ref))
}

function changeViewport(change: Partial<Pick<FakeViewport, 'height' | 'offsetTop' | 'scale'>>) {
  act(() => {
    Object.assign(viewport, change)
    viewport.dispatchEvent(new Event('resize'))
  })
}

describe('useKeyboardInset', () => {
  beforeEach(() => {
    viewport = new FakeViewport()
    vi.stubGlobal('visualViewport', viewport)
    vi.stubGlobal('innerHeight', DIALOG_HEIGHT)
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('is 0 while the keyboard is closed', () => {
    expect(renderInset().result.current).toBe(0)
  })

  it('measures from the element bottom when innerHeight also counts the browser toolbar', () => {
    vi.stubGlobal('innerHeight', DIALOG_HEIGHT + BROWSER_TOOLBAR)
    const { result } = renderInset()
    changeViewport({ height: DIALOG_HEIGHT - KEYBOARD })
    expect(result.current).toBe(KEYBOARD)
  })

  it('subtracts the visual viewport scroll offset', () => {
    const { result } = renderInset()
    changeViewport({
      height: DIALOG_HEIGHT - KEYBOARD,
      offsetTop: 40 
    })
    expect(result.current).toBe(KEYBOARD - 40)
  })

  it('ignores pinch zoom and small browser chrome changes', () => {
    const { result } = renderInset()
    changeViewport({
      height: 350,
      scale: 2 
    })
    expect(result.current).toBe(0)
    changeViewport({
      height: DIALOG_HEIGHT - BROWSER_TOOLBAR,
      scale: 1 
    })
    expect(result.current).toBe(0)
  })
})
