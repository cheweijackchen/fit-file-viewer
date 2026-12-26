import type { VideoContext2D } from '../types'

/** Width of a character as a share of the font size: full-width for CJK, narrower for the rest. */
const WIDE_CHAR = 1
const NARROW_CHAR = 0.6

/**
 * A 2D context that writes every method call and property change into `log`. `measureText` follows the current font
 * size, so fitting and truncation behave like they do on a real canvas.
 */
export function createDrawLog(canvasWidth = 1080) {
  const log: string[] = []
  const state: Record<string, unknown> = {
    canvas: { width: canvasWidth },
    globalAlpha: 1,
    font: '10px sans-serif',
  }
  const fontSize = () => Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? 10)
  const round = (value: unknown) => (typeof value === 'number' ? Math.round(value * 1000) / 1000 : value)
  const note = (name: string, args: unknown[]) => log.push(`${name} ${JSON.stringify(args, (_, value) => round(value))}`)
  const gradient = (name: string, args: unknown[]) => {
    note(name, args)
    return { addColorStop: (...stop: unknown[]) => note('addColorStop', stop) }
  }
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop === 'measureText') {
        return (text: string) => ({ width: [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 0x2e80 ? WIDE_CHAR : NARROW_CHAR), 0) * fontSize() })
      }
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return (...args: unknown[]) => gradient(prop, args)
      }
      return prop in target ? target[prop] : (...args: unknown[]) => note(prop, args)
    },
    set(target, prop: string, value) {
      note(`=${prop}`, [typeof value === 'object' ? 'object' : value])
      target[prop] = value
      return true
    },
  }) as unknown as VideoContext2D
  return {
    ctx,
    log,
  }
}
