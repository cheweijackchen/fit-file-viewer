import { describe, expect, it, vi } from 'vitest'
import { createPlayhead } from './playhead'

const DURATION = 1000

describe('createPlayhead', () => {
  it('rests on the cover until it is played or dragged', () => {
    const playhead = createPlayhead()
    expect([playhead.getTime(), playhead.isPlaying(), playhead.isCover()]).toEqual([0, false, true])
    playhead.pause()
    expect(playhead.isCover()).toBe(true)
    playhead.play(DURATION)
    expect([playhead.getTime(), playhead.isPlaying(), playhead.isCover()]).toEqual([0, true, false])
    const dragged = createPlayhead()
    dragged.seek(0, DURATION)
    expect([dragged.isPlaying(), dragged.isCover()]).toEqual([false, false])
  })

  it('plays from the start and stops at the end', () => {
    const playhead = createPlayhead()
    playhead.play(DURATION)
    playhead.advance(400, DURATION)
    expect([playhead.getTime(), playhead.isPlaying()]).toEqual([400, true])
    playhead.advance(700, DURATION)
    expect([playhead.getTime(), playhead.isPlaying()]).toEqual([DURATION, false])
  })

  it('starts over when played from the end, else goes on from where it is', () => {
    const playhead = createPlayhead()
    playhead.seek(DURATION, DURATION)
    playhead.play(DURATION)
    expect([playhead.getTime(), playhead.isPlaying()]).toEqual([0, true])
    playhead.advance(300, DURATION)
    playhead.pause()
    playhead.play(DURATION)
    expect(playhead.getTime()).toBe(300)
  })

  it('starts over when the video became shorter than the position', () => {
    const playhead = createPlayhead()
    playhead.seek(5000, 5000)
    playhead.play(DURATION)
    expect(playhead.getTime()).toBe(0)
  })

  it('pauses on a seek and stays within the video', () => {
    const playhead = createPlayhead()
    playhead.seek(600, DURATION)
    expect([playhead.getTime(), playhead.isPlaying()]).toEqual([600, false])
    playhead.seek(-5, DURATION)
    expect(playhead.getTime()).toBe(0)
    playhead.seek(9999, DURATION)
    expect(playhead.getTime()).toBe(DURATION)
  })

  it('tells listeners about changes only', () => {
    const playhead = createPlayhead()
    playhead.play(DURATION)
    const listener = vi.fn()
    const unsubscribe = playhead.subscribe(listener)
    playhead.pause()
    playhead.pause()
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    playhead.play(DURATION)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('plays by itself with autoPlay, still stopping at the end', () => {
    const playhead = createPlayhead({ autoPlay: true })
    expect([playhead.getTime(), playhead.isPlaying(), playhead.isCover()]).toEqual([0, true, false])
    playhead.advance(DURATION + 1, DURATION)
    expect([playhead.getTime(), playhead.isPlaying()]).toEqual([DURATION, false])
  })

  it('goes round with loop, but does not start by itself', () => {
    const playhead = createPlayhead({ loop: true })
    expect([playhead.isPlaying(), playhead.isCover()]).toEqual([false, true])
    playhead.play(DURATION)
    playhead.advance(DURATION + 300, DURATION)
    expect([playhead.getTime(), playhead.isPlaying()]).toEqual([300, true])
  })

  it('shows a held frame on the way only from the cover', () => {
    const playhead = createPlayhead()
    playhead.showOnTheWay(DURATION)
    expect([playhead.getTime(), playhead.isPlaying(), playhead.isCover()]).toEqual([500, false, false])
    playhead.seek(200, DURATION)
    playhead.showOnTheWay(DURATION)
    expect(playhead.getTime()).toBe(200)
    const started = createPlayhead({ autoPlay: true })
    started.showOnTheWay(DURATION)
    expect([started.getTime(), started.isPlaying()]).toEqual([0, true])
  })
})
