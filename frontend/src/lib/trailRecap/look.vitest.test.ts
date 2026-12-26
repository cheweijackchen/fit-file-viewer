import { describe, expect, it } from 'vitest'
import { resolveTitle, resolveVideoBackground, withAvailableBackgrounds } from './look'
import type { ShareBackgroundPhoto } from '../shareImage/types'

const PHOTO_CHOSEN = {
  imageBackground: 'photo',
  videoBackground: 'image',
} as const

const photo: ShareBackgroundPhoto = {
  image: {} as ImageBitmap,
  imageWidth: 10,
  imageHeight: 10,
  blur: 0.4,
  transform: {
    zoom: 1,
    centerX: 0.5,
    centerY: 0.5,
  },
}

describe('withAvailableBackgrounds', () => {
  it('keeps the choice while the photo is there', () => {
    expect(withAvailableBackgrounds(PHOTO_CHOSEN, true)).toBe(PHOTO_CHOSEN)
  })

  it('falls back when the photo is gone, keeping other choices', () => {
    expect(withAvailableBackgrounds(PHOTO_CHOSEN, false)).toEqual({
      imageBackground: 'transparent',
      videoBackground: 'light',
    })
    expect(withAvailableBackgrounds({
      imageBackground: 'photo',
      videoBackground: 'dark',
    }, false).videoBackground).toBe('dark')
  })

  it('returns the same settings when no photo is chosen', () => {
    const settings = {
      imageBackground: 'transparent',
      videoBackground: 'dark',
    } as const
    expect(withAvailableBackgrounds(settings, false)).toBe(settings)
  })
})

describe('resolveVideoBackground', () => {
  it('carries the photo with its placement and blur', () => {
    expect(resolveVideoBackground('image', photo)).toEqual({
      kind: 'image',
      ...photo,
    })
    expect(resolveVideoBackground('image', null)).toEqual({ kind: 'light' })
    expect(resolveVideoBackground('dark', photo)).toEqual({ kind: 'dark' })
  })
})

describe('resolveTitle', () => {
  it('is null when hidden or blank', () => {
    expect(resolveTitle({
      showTitle: true,
      titleText: '  Peak ',
    })).toBe('Peak')
    expect(resolveTitle({
      showTitle: true,
      titleText: '  ',
    })).toBeNull()
    expect(resolveTitle({
      showTitle: false,
      titleText: 'Peak',
    })).toBeNull()
  })
})
