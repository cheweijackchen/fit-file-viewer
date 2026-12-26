import { afterEach, describe, expect, it, vi } from 'vitest'
import { drawCoverPhoto } from './background'
import { backgroundBlurRadius, boxBlurPixels, clampBlur, getBlurredImage, MAX_BLUR_RATIO, MAX_CACHED_BLURS, planBlur, releaseBlurredImages } from './backgroundBlur'

function stubCanvas() {
  const create = document.createElement.bind(document)
  return vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    const element = create(tag)
    if (tag === 'canvas') {
      Object.assign(element, {
        getContext: () => ({
          drawImage: () => undefined,
          getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData: () => undefined,
        }),
      })
    }
    return element
  })
}

afterEach(() => vi.restoreAllMocks())

describe('blur values', () => {
  it('stays in range', () => {
    expect([clampBlur(-1), clampBlur(0.5), clampBlur(2), clampBlur(Number.NaN)]).toEqual([0, 0.5, 1, 0])
  })

  it('is a share of the output short side, whatever the orientation', () => {
    expect(backgroundBlurRadius(1, 1080, 1920)).toBeCloseTo(1080 * MAX_BLUR_RATIO)
    expect(backgroundBlurRadius(1, 1920, 1080)).toBeCloseTo(1080 * MAX_BLUR_RATIO)
    expect(backgroundBlurRadius(1, 540, 960)).toBeCloseTo(540 * MAX_BLUR_RATIO)
  })

  it('shrinks the photo so large radii stay cheap', () => {
    const plan = planBlur(2160, 1440, 80)
    expect(plan.width).toBeLessThan(200)
    expect(plan.radius).toBe(4)
  })

  it('leaves a flat picture flat, edges included', () => {
    const pixels = new Uint8ClampedArray(6 * 4 * 4).fill(200)
    expect([...boxBlurPixels(pixels, 6, 4, 3)]).toEqual([...pixels])
  })

  it('mixes neighbouring pixels', () => {
    const pixels = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255])
    const result = boxBlurPixels(pixels, 2, 1, 1)
    expect(result[0]).toBeGreaterThan(0)
    expect(result[4]).toBeLessThan(255)
    expect([result[3], result[7]]).toEqual([255, 255])
  })
})

describe('drawCoverPhoto', () => {
  const photo = {
    image: {} as CanvasImageSource,
    imageWidth: 400,
    imageHeight: 300,
    transform: {
      zoom: 1,
      centerX: 0.5,
      centerY: 0.5,
    },
  }
  const frame = {
    width: 1080,
    height: 1920,
  }

  it('draws the photo itself at blur 0', () => {
    const spy = stubCanvas()
    const drawImage = vi.fn()
    drawCoverPhoto({ drawImage } as unknown as CanvasRenderingContext2D, {
      ...photo,
      blur: 0,
    }, frame)
    expect(drawImage.mock.calls[0][0]).toBe(photo.image)
    expect(spy).not.toHaveBeenCalled()
  })

  it('draws the same rectangle with the blurred copy', () => {
    stubCanvas()
    const drawImage = vi.fn()
    const ctx = { drawImage } as unknown as CanvasRenderingContext2D
    drawCoverPhoto(ctx, photo, frame)
    drawCoverPhoto(ctx, {
      ...photo,
      blur: 1,
    }, frame)
    const [sharp, blurred] = drawImage.mock.calls
    expect(blurred[0]).toBeInstanceOf(HTMLCanvasElement)
    expect(blurred.slice(1)).toEqual(sharp.slice(1))
  })
})

describe('blur cache', () => {
  it('reuses the copy for the same input and releases it', () => {
    const spy = stubCanvas()
    const image = {} as CanvasImageSource
    const first = getBlurredImage(image, 800, 600, 20)
    const created = spy.mock.calls.length
    expect(getBlurredImage(image, 800, 600, 20)).toBe(first)
    expect(spy.mock.calls.length).toBe(created)
    releaseBlurredImages(image)
    expect(first.width).toBe(0)
    expect(getBlurredImage(image, 800, 600, 20)).not.toBe(first)
  })

  it('keeps a limited number of copies', () => {
    stubCanvas()
    const image = {} as CanvasImageSource
    const first = getBlurredImage(image, 800, 600, 8)
    for (let i = 1; i <= MAX_CACHED_BLURS; i++) {
      getBlurredImage(image, 800, 600, 8 * (2 ** i))
    }
    expect(first.width).toBe(0)
  })
})
