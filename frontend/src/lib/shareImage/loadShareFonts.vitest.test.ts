import { afterEach, describe, expect, it, vi } from 'vitest'

function stubFonts(load: ReturnType<typeof vi.fn>) {
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
      load,
      ready: Promise.resolve() 
    },
  })
}

// The warning flag is module-level, so each test loads a fresh copy of the module.
async function importFresh() {
  vi.resetModules()
  return (await import('./resolveStyle')).loadShareFonts
}

describe('loadShareFonts', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'fonts')
  })

  it('still resolves when one font face fails to load', async () => {
    const load = vi.fn()
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error('NetworkError'))
      .mockResolvedValueOnce([])
    stubFonts(load)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const loadShareFonts = await importFresh()

    await expect(loadShareFonts({
      text: 'A',
      numeric: 'B' 
    }, 'abc')).resolves.toBeUndefined()
    expect(load).toHaveBeenCalledTimes(3)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('warns only once across repeated failing loads', async () => {
    stubFonts(vi.fn().mockRejectedValue(new Error('NetworkError')))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const loadShareFonts = await importFresh()
    const fonts = {
      text: 'A',
      numeric: 'B' 
    }

    await loadShareFonts(fonts, 'abc')
    await loadShareFonts(fonts, 'abc')
    await loadShareFonts(fonts, 'abc')
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
