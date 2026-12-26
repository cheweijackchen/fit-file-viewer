import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { type ColumnMode, DEFAULT_COLUMN_WIDTHS, MIN_WALL_WIDTH } from '@/lib/trailRecap/columnWidth'
import { COLUMN_WIDTH_STORAGE_KEYS, useColumnWidth } from './useColumnWidth'

function resizeWindow(width: number) {
  act(() => {
    window.innerWidth = width
    window.dispatchEvent(new Event('resize'))
  })
}

describe('useColumnWidth', () => {
  beforeEach(() => {
    localStorage.clear()
    window.innerWidth = 1440
  })

  it('restores a stored width and ignores a broken one', () => {
    localStorage.setItem(COLUMN_WIDTH_STORAGE_KEYS.preview, '520')
    expect(renderHook(() => useColumnWidth('preview')).result.current.width).toBe(520)
    localStorage.setItem(COLUMN_WIDTH_STORAGE_KEYS.preview, 'wide')
    expect(renderHook(() => useColumnWidth('preview')).result.current.width).toBe(DEFAULT_COLUMN_WIDTHS.preview)
  })

  it('stores the end of a drag, not every step', () => {
    const { result } = renderHook(() => useColumnWidth('preview'))
    act(() => result.current.resize(500))
    expect(result.current.width).toBe(500)
    expect(localStorage.getItem(COLUMN_WIDTH_STORAGE_KEYS.preview)).toBeNull()
    act(() => result.current.commit(510))
    expect(localStorage.getItem(COLUMN_WIDTH_STORAGE_KEYS.preview)).toBe('510')
  })

  it('narrows with the window and comes back with it', () => {
    const { result } = renderHook(() => useColumnWidth('preview'))
    act(() => result.current.commit(700))
    resizeWindow(1024)
    expect(result.current.width).toBe(1024 - MIN_WALL_WIDTH)
    resizeWindow(1440)
    expect(result.current.width).toBe(700)
  })

  it('goes back to the default and forgets the stored width', () => {
    const { result } = renderHook(() => useColumnWidth('preview'))
    act(() => result.current.commit(600))
    act(() => result.current.reset())
    expect(result.current.width).toBe(DEFAULT_COLUMN_WIDTHS.preview)
    expect(localStorage.getItem(COLUMN_WIDTH_STORAGE_KEYS.preview)).toBeNull()
  })

  it('keeps a width of its own for adjusting', () => {
    const { result, rerender } = renderHook(props => useColumnWidth(props.mode), { initialProps: { mode: 'preview' as ColumnMode } })
    act(() => result.current.commit(500))
    rerender({ mode: 'adjust' })
    expect(result.current.width).toBe(DEFAULT_COLUMN_WIDTHS.adjust)
    act(() => result.current.commit(800))
    act(() => result.current.reset())
    rerender({ mode: 'preview' })
    expect(result.current.width).toBe(500)
    expect(localStorage.getItem(COLUMN_WIDTH_STORAGE_KEYS.adjust)).toBeNull()
  })
})
