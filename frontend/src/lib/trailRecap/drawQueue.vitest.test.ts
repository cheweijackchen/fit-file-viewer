import { describe, expect, it, vi } from 'vitest'
import { createDrawQueue } from './drawQueue'

function manualQueue() {
  const tasks: (() => void)[] = []
  const queue = createDrawQueue(run => tasks.push(run))
  return {
    queue,
    tick: () => tasks.shift()?.(),
  }
}

describe('createDrawQueue', () => {
  it('runs one job per task, in order', () => {
    const { queue, tick } = manualQueue()
    const ran: number[] = []
    queue.add(() => ran.push(1))
    queue.add(() => ran.push(2))
    expect(ran).toEqual([])
    tick()
    expect(ran).toEqual([1])
    tick()
    expect(ran).toEqual([1, 2])
  })

  it('skips a dropped job', () => {
    const { queue, tick } = manualQueue()
    const dropped = vi.fn()
    const kept = vi.fn()
    queue.add(dropped)()
    queue.add(kept)
    tick()
    tick()
    expect(dropped).not.toHaveBeenCalled()
    expect(kept).toHaveBeenCalledOnce()
  })
})
