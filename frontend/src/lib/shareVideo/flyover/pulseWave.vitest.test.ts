import { describe, expect, it } from 'vitest'
import { BEAT_PEAK, beatShape, createBeatClock, traceAt } from './pulseWave'

describe('beatShape', () => {
  it('is flat at the start of a beat and repeats every beat', () => {
    expect(beatShape(0)).toBe(0)
    expect(beatShape(3.1)).toBeCloseTo(beatShape(0.1), 6)
    expect(beatShape(-0.4)).toBeCloseTo(beatShape(0.6), 6)
  })

  it('peaks at the R spike', () => {
    const values = Array.from({ length: 200 }, (_, i) => beatShape(i / 200))
    expect(Math.max(...values)).toBeGreaterThan(BEAT_PEAK - 3)
    expect(Math.min(...values)).toBeLessThan(-20)
  })
})

describe('createBeatClock', () => {
  it('counts beats at a constant rate', () => {
    const clock = createBeatClock(10000, () => 120)
    expect(clock.beatsAt(5000)).toBeCloseTo(10, 6)
    expect(clock.bpmAt(3333)).toBeCloseTo(120, 6)
  })

  it('stays continuous when the rate changes (denser at higher rates)', () => {
    const clock = createBeatClock(10000, t => (t < 5000 ? 60 : 180))
    const slow = clock.beatsAt(4000) - clock.beatsAt(3000)
    const fast = clock.beatsAt(8000) - clock.beatsAt(7000)
    expect(slow).toBeCloseTo(1, 1)
    expect(fast).toBeCloseTo(3, 1)
    expect(Math.abs(clock.beatsAt(5001) - clock.beatsAt(4999))).toBeLessThan(0.05)
  })

  it('extrapolates before and after the video at the nearest rate', () => {
    const clock = createBeatClock(1000, () => 60)
    expect(clock.beatsAt(-2000)).toBeCloseTo(-2, 6)
    expect(clock.beatsAt(3000)).toBeCloseTo(3, 6)
  })

  it('is a pure function of the time', () => {
    const clock = createBeatClock(5000, t => 70 + (t / 100))
    expect(clock.beatsAt(2345)).toBe(clock.beatsAt(2345))
  })
})

describe('traceAt', () => {
  const clock = createBeatClock(20000, () => 60)

  it('spans the strip, with the right end showing the current instant', () => {
    const points = traceAt(clock, 7000, 100, 50, 2)
    expect(points[0].x).toBe(0)
    expect(points.at(-1)?.x).toBe(100)
    expect(points.at(-1)?.y).toBeCloseTo(beatShape(clock.beatsAt(7000)), 6)
  })

  it('scrolls left: a later time shows the earlier trace shifted by the elapsed distance', () => {
    const a = traceAt(clock, 5000, 100, 50, 2)
    const b = traceAt(clock, 5200, 100, 50, 2)
    // 0.2 s at 50 units/s = 10 units = 5 samples
    expect(b[0].y).toBeCloseTo(a[5].y, 6)
    expect(b[40].y).toBeCloseTo(a[45].y, 6)
  })

  it('has more beats in the strip at a higher heart rate', () => {
    const countSpikes = (bpm: number) => {
      const points = traceAt(createBeatClock(20000, () => bpm), 10000, 376, 190, 1)
      return points.filter((p, i) => p.y > 25 && (points[i - 1]?.y ?? 0) <= 25).length
    }
    expect(countSpikes(160)).toBeGreaterThan(countSpikes(80))
  })
})
