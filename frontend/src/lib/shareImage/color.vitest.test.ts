import { describe, expect, it } from 'vitest'
import {
  getBackdropForText,
  normalizeHexInput,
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

describe('normalizeHexInput', () => {
  it('normalizes 6-digit and 3-digit hex to uppercase #RRGGBB', () => {
    expect(normalizeHexInput('#fab005')).toBe('#FAB005')
    expect(normalizeHexInput('#0af')).toBe('#00AAFF')
  })

  it('accepts a missing # and mixed case', () => {
    expect(normalizeHexInput('e03131')).toBe('#E03131')
    expect(normalizeHexInput('FaB')).toBe('#FFAABB')
    expect(normalizeHexInput('#FaB005')).toBe('#FAB005')
  })

  it('trims surrounding whitespace', () => {
    expect(normalizeHexInput('  #fab005\n')).toBe('#FAB005')
  })

  it('rejects invalid characters, wrong lengths, alpha and empty input', () => {
    expect(normalizeHexInput('#zzz')).toBeNull()
    expect(normalizeHexInput('#fab00g')).toBeNull()
    expect(normalizeHexInput('#fa')).toBeNull()
    expect(normalizeHexInput('#fab0')).toBeNull()
    expect(normalizeHexInput('#fab00')).toBeNull()
    expect(normalizeHexInput('#fab00512')).toBeNull()
    expect(normalizeHexInput('##fab005')).toBeNull()
    expect(normalizeHexInput('#')).toBeNull()
    expect(normalizeHexInput('')).toBeNull()
    expect(normalizeHexInput('fa b005')).toBeNull()
  })
})
