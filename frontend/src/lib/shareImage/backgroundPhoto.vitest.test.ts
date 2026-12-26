import { describe, expect, it, vi } from 'vitest'
import { clampBackgroundTransform } from '@/lib/shareVideo/background'
import { renderShareImage } from './renderers'
import { getTemplateSize } from './templates'
import type { ShareBackgroundPhoto, ShareDrawOptions, ShareRenderData, ShareTemplateId } from './types'

const PHOTO: ShareBackgroundPhoto = {
  image: {} as CanvasImageSource,
  imageWidth: 2000,
  imageHeight: 1500,
  // Far left: possible in a portrait frame, not in a landscape one of this photo.
  transform: {
    zoom: 1,
    centerX: 0.25,
    centerY: 0.5,
  },
}

const DATA: ShareRenderData = {
  stats: {
    distanceKm: 1,
    ascentM: null,
    durationSec: 0,
    maxElevationM: null,
    avgHeartRate: null,
    avgPaceSecPerKm: null,
    avgSpeedKmh: null,
    activityName: 'x',
  },
  trackPoints: [],
  elevationSamples: [],
}

function render(templateId: ShareTemplateId, backgroundPhoto: ShareBackgroundPhoto | null) {
  const drawImage = vi.fn()
  const calls: string[] = []
  const methods: Record<string, unknown> = {
    drawImage: (...args: unknown[]) => {
      calls.push('photo')
      drawImage(...args)
    },
    fillText: () => calls.push('text'),
    measureText: () => ({ width: 10 }),
  }
  const ctx = new Proxy(methods, {
    get: (target, key: string) => target[key] ?? (() => undefined),
    set: () => true,
  })
  renderShareImage({ getContext: () => ctx } as unknown as HTMLCanvasElement, templateId, DATA, {
    fonts: {
      text: 'a',
      numeric: 'a',
    },
    labels: { distance: 'D' },
    title: null,
    backgroundPhoto,
  } as unknown as ShareDrawOptions)
  return {
    drawImage,
    calls,
  }
}

describe('renderShareImage background photo', () => {
  it.each(['bottomBar', 'bottomBarLandscape'] as const)('%s: covers the canvas, under the template', (id) => {
    const { width, height } = getTemplateSize(id)
    const { drawImage, calls } = render(id, PHOTO)
    expect(calls[0]).toBe('photo')
    const [image, x, y, w, h] = drawImage.mock.calls[0]
    expect(image).toBe(PHOTO.image)
    expect(w / h).toBeCloseTo(2000 / 1500)
    expect(x).toBeLessThanOrEqual(1e-6)
    expect(y).toBeLessThanOrEqual(1e-6)
    expect(x + w).toBeGreaterThanOrEqual(width - 1e-6)
    expect(y + h).toBeGreaterThanOrEqual(height - 1e-6)
  })

  it('draws no photo without one', () => {
    expect(render('bottomBar', null).drawImage).not.toHaveBeenCalled()
  })

  it('clamps one placement again for each frame shape', () => {
    const portrait = clampBackgroundTransform(2000, 1500, 1080, 1920, PHOTO.transform)
    const landscape = clampBackgroundTransform(2000, 1500, 1920, 1080, PHOTO.transform)
    expect(portrait.centerX).toBeCloseTo(0.25)
    expect(landscape.centerX).toBeCloseTo(0.5)
  })
})
