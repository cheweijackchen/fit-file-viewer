import { describe, expect, it } from 'vitest'
import { ICON_CHIP_PX, layoutSuggestionChips } from './suggestionLayout'

const mark = (x: number, name = '玉山主峰') => ({
  x,
  name,
})

describe('layoutSuggestionChips', () => {
  it('names far apart marks on the top lane', () => {
    const chips = layoutSuggestionChips([mark(100), mark(400)], 800)

    expect(chips.map(c => [c.lane, c.labelled])).toEqual([[0, true], [0, true]])
  })

  it('moves a name that would overlap to the lower lane', () => {
    const chips = layoutSuggestionChips([mark(100), mark(140)], 800)

    expect(chips.map(c => [c.lane, c.labelled])).toEqual([[0, true], [1, true]])
  })

  it('leaves only the icon when neither lane has room for the name', () => {
    const chips = layoutSuggestionChips([mark(100), mark(110), mark(120)], 800)

    expect(chips[2].width === ICON_CHIP_PX || chips[1].width === ICON_CHIP_PX).toBe(true)
  })

  it('keeps every chip inside the timeline', () => {
    const [first, last] = layoutSuggestionChips([mark(0), mark(300)], 300)

    expect(first.left).toBe(0)
    expect(last.left + last.width).toBe(300)
  })
})
