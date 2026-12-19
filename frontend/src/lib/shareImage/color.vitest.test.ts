import { describe, expect, it } from 'vitest'
import {
  getBackdropForColor,
  getBackdropForRgb,
  getBackdropForText,
  getRelativeLuminance,
  parseOpaqueColor,
  toHex,
  withAlpha,
} from './color'

describe('parseOpaqueColor', () => {
  it('parses hex and rgb', () => {
    expect(parseOpaqueColor('#ffffff')).toEqual({
      r: 255,
      g: 255,
      b: 255 
    })
    expect(parseOpaqueColor('#0af')).toEqual({
      r: 0,
      g: 170,
      b: 255 
    })
    expect(parseOpaqueColor('rgb(10, 20, 30)')).toEqual({
      r: 10,
      g: 20,
      b: 30 
    })
  })

  it('rejects alpha, names and out-of-range values', () => {
    expect(parseOpaqueColor('#ffffff80')).toBeNull()
    expect(parseOpaqueColor('rgba(0, 0, 0, 0.5)')).toBeNull()
    expect(parseOpaqueColor('rgb(300, 0, 0)')).toBeNull()
    expect(parseOpaqueColor('red')).toBeNull()
    expect(parseOpaqueColor('')).toBeNull()
  })

  it('round-trips through toHex', () => {
    expect(toHex({
      r: 252,
      g: 196,
      b: 25 
    })).toBe('#fcc419')
  })
})

describe('luminance and backdrop pairing', () => {
  it('computes extremes', () => {
    expect(getRelativeLuminance({
      r: 255,
      g: 255,
      b: 255 
    })).toBeCloseTo(1)
    expect(getRelativeLuminance({
      r: 0,
      g: 0,
      b: 0 
    })).toBe(0)
  })

  it.each([
    ['white', {
      r: 255,
      g: 255,
      b: 255 
    }, 'dark'],
    ['black', {
      r: 0,
      g: 0,
      b: 0 
    }, 'light'],
    ['brand yellow', {
      r: 252,
      g: 196,
      b: 25 
    }, 'dark'],
    ['mid gray', {
      r: 128,
      g: 128,
      b: 128 
    }, 'dark'],
    ['pure blue', {
      r: 0,
      g: 0,
      b: 255 
    }, 'light'],
  ] as const)('%s', (_name, rgb, expected) => {
    expect(getBackdropForRgb(rgb)).toBe(expected)
  })

  it('keeps preset pairing and handles custom values', () => {
    expect(getBackdropForColor({
      kind: 'preset',
      id: 'white' 
    })).toBe('dark')
    expect(getBackdropForColor({
      kind: 'preset',
      id: 'brand' 
    })).toBe('dark')
    expect(getBackdropForColor({
      kind: 'preset',
      id: 'black' 
    })).toBe('light')
    expect(getBackdropForColor({
      kind: 'custom',
      value: '#000080' 
    })).toBe('light')
    expect(getBackdropForColor({
      kind: 'custom',
      value: 'garbage' 
    })).toBe('dark')
  })
})

describe('text backdrop and alpha', () => {
  it('pairs white text with a dark backdrop and black text with a light one', () => {
    expect(getBackdropForText('white')).toBe('dark')
    expect(getBackdropForText('black')).toBe('light')
  })

  it('adds alpha to an opaque color and leaves unparsable input alone', () => {
    expect(withAlpha('#000000', 0.5)).toBe('rgba(0, 0, 0, 0.5)')
    expect(withAlpha('nonsense', 0.5)).toBe('nonsense')
  })
})
