import { describe, expect, it } from 'vitest'
import { buildStyle } from './flyoverMap'

describe('buildStyle', () => {
  it('has no paint transition, which every settle would have to wait for', () => {
    const style = buildStyle({
      route: [[121, 24], [121.1, 24.1]],
      colors: {
        track: 'track',
        base: 'base' 
      },
    })

    expect(style.transition).toEqual({
      duration: 0,
      delay: 0 
    })
  })
})
