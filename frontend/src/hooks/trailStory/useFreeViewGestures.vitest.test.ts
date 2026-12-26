import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFreeViewGestures } from './useFreeViewGestures'

const LIMITS = {
  minDistanceM: 10,
  maxDistanceM: 10_000,
} as never

describe('useFreeViewGestures', () => {
  const element = document.createElement('div')
  const onMove = vi.fn()

  const setup = () => renderHook(props => useFreeViewGestures({
    element,
    frameHeight: 600,
    limits: LIMITS,
    onMove,
    orbitOnly: props.orbitOnly,
  }), { initialProps: { orbitOnly: true } })

  const pointer = (type: string, x: number) => element.dispatchEvent(Object.assign(new MouseEvent(type, {
    clientX: x,
    button: 0,
  }), { pointerId: 1 }))
  const wheel = (timeStamp: number) => {
    const event = new WheelEvent('wheel', {
      deltaY: 10,
      cancelable: true,
    })
    Object.defineProperty(event, 'timeStamp', { value: timeStamp })
    element.dispatchEvent(event)
  }

  beforeEach(() => vi.clearAllMocks())
  afterEach(cleanup)

  it('ignores the rest of a drag when the mode changes under it, until the next press', () => {
    const { rerender } = setup()
    pointer('pointerdown', 0)
    pointer('pointermove', 20)
    expect(onMove).toHaveBeenCalledTimes(1)

    rerender({ orbitOnly: false })
    pointer('pointermove', 40)
    expect(onMove).toHaveBeenCalledTimes(1)

    pointer('pointerup', 40)
    pointer('pointerdown', 0)
    pointer('pointermove', 20)
    expect(onMove).toHaveBeenCalledTimes(2)
  })

  it('ignores the momentum of a wheel after the mode changes', () => {
    const { rerender } = setup()
    wheel(1000)
    rerender({ orbitOnly: false })
    wheel(1050)
    wheel(1100)
    expect(onMove).toHaveBeenCalledTimes(1)

    wheel(2000)
    expect(onMove).toHaveBeenCalledTimes(2)
  })
})
