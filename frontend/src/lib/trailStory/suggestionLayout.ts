/** Where the chips of the suggested camera views sit on the timeline, so that crowded ones stay readable. */

/** A chip without its name: just the icon. */
export const ICON_CHIP_PX = 22
const CHIP_PADDING_PX = 26
const WIDE_CHAR_PX = 12
const NARROW_CHAR_PX = 7.5
const CHIP_GAP_PX = 2

export interface SuggestionMark {
  /** Where the suggested time is. */
  x: number;
  name: string;
}

export interface SuggestionChip {
  /** 0 = top of the track, 1 = below it. */
  lane: 0 | 1;
  /** False = there is no room for the name: only the icon shows until hovered or focused. */
  labelled: boolean;
  left: number;
  width: number;
}

function chipWidth(name: string): number {
  return Math.ceil([...name].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? WIDE_CHAR_PX : NARROW_CHAR_PX), CHIP_PADDING_PX))
}

/** `marks` in the order of `x`; chips stay inside `contentWidth`. */
export function layoutSuggestionChips(marks: readonly SuggestionMark[], contentWidth: number): SuggestionChip[] {
  const centered = (x: number, width: number) => Math.min(contentWidth - width, Math.max(0, x - (width / 2)))
  /** Right edge of the last chip of each lane. */
  const ends = [-Infinity, -Infinity]
  return marks.map(({ x, name }, i) => {
    // A name must not reach over the icon of the next mark, which has to show in either lane.
    const next = marks[i + 1]
    const limit = next && marks[i + 2] ? centered(marks[i + 2].x, ICON_CHIP_PX) : Infinity
    const full = chipWidth(name)
    const fits = (lane: number, width: number) => centered(x, width) >= ends[lane] + CHIP_GAP_PX && centered(x, width) + width <= limit
    const named = ([0, 1] as const).find(lane => fits(lane, full))
    const lane = named ?? ([0, 1] as const).find(l => fits(l, ICON_CHIP_PX)) ?? (ends[0] <= ends[1] ? 0 : 1)
    const width = named === undefined ? ICON_CHIP_PX : full
    const left = centered(x, width)
    ends[lane] = left + width
    return {
      lane,
      labelled: named !== undefined,
      left,
      width,
    }
  })
}
