import { describe, expect, it } from 'vitest'
import { getMapSources } from './mapSources'

const OFF = {
  baseMap: 'satellite' as const,
  hasRoute: true,
  terrainEnabled: false,
  peakLabels: false,
  placeNames: false,
  contourLines: false,
}

describe('getMapSources', () => {
  it('adds what the switches bring in', () => {
    expect(getMapSources(OFF)).toEqual(['satellite'])
    expect(getMapSources({
      ...OFF,
      placeNames: true,
      contourLines: true,
    })).toEqual(['satellite', 'names', 'terrain'])
  })

  it('does not credit OpenStreetMap twice on the standard map', () => {
    expect(getMapSources({
      ...OFF,
      baseMap: 'standard',
      peakLabels: true,
    })).toEqual(['standard'])
  })

  it('is plain imagery without a route', () => {
    expect(getMapSources({
      ...OFF,
      hasRoute: false,
      terrainEnabled: true,
    })).toEqual(['satellite'])
  })
})
