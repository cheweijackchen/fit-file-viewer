import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type MapErrorEvent, watchMapErrors } from './mapErrors'

function fakeMap() {
  let listener: (event: MapErrorEvent) => void = () => undefined
  const map = {
    on: (_type: 'error', next: (event: MapErrorEvent) => void) => {
      listener = next
    },
  }
  return {
    map,
    fail: (event: MapErrorEvent) => listener(event) 
  }
}

const tileError = (status: number, sourceId = 'satellite'): MapErrorEvent => ({
  sourceId,
  error: Object.assign(new Error(`failed ${Math.random()}`), { status }),
})

describe('watchMapErrors', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reports each failure once to the caller', () => {
    const { map, fail } = fakeMap()
    const errors = watchMapErrors(map)
    expect(errors.takeFailure()).toBe(false)

    fail(tileError(500))

    expect(errors.takeFailure()).toBe(true)
    expect(errors.takeFailure()).toBe(false)
  })

  it('logs an error without a source but does not report it as a failed tile', () => {
    const { map, fail } = fakeMap()
    const errors = watchMapErrors(map)

    fail({ error: new Error('no such layer') })

    expect(errors.takeFailure()).toBe(false)
    expect(console.error).toHaveBeenCalledTimes(1)
  })

  it('logs one error per source and status instead of one per tile', () => {
    const { map, fail } = fakeMap()
    watchMapErrors(map)

    fail(tileError(500))
    fail(tileError(500))
    fail(tileError(503))
    fail(tileError(500, 'terrain'))

    expect(console.error).toHaveBeenCalledTimes(3)
  })

  it('keeps apart errors without a source by their message', () => {
    const { map, fail } = fakeMap()
    watchMapErrors(map)

    fail({ error: new Error('no such layer') })
    fail({ error: new Error('no such source') })

    expect(console.error).toHaveBeenCalledTimes(2)
  })
})
