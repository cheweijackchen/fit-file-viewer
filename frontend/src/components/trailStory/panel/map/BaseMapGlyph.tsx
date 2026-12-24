import type { FlyoverBaseMap } from '@/lib/shareVideo/types'

/** The last four are drawn ahead of their basemaps, which the flyover does not offer yet. */
export type BaseMapGlyphId = FlyoverBaseMap | 'topographic' | 'relief' | 'hybrid' | 'dark'

interface Props {
  id: BaseMapGlyphId;
}

const SHEET = 'M58 50H255Q270 50 274 64L311 196Q317 221 292 221H20Q-5 221 1 196L38 64Q42 50 58 50Z'
const MAIN_ROADS = 'M1 196L295 138L300 154L1.2 213Q-1.4 206 1 196ZM108 50H124L149 221H132Z'
const ROADS = `${MAIN_ROADS}M222 81L277 74L281 89L242 94L256 146L240 149Z`
const BLOCKS = 'M68 75L97 71L104 116L73 121ZM40 138L107 130L110 160L31 176ZM149 130L222 117L229 139L154 154Z'
  + 'M159 196L196 188L204 221H164ZM212 185L243 178L256 221H221Z'
const SATELLITE = 'M-88-16H-34V16H-88ZM34-16H88V16H34ZM-20-20H20V20H-20ZM-34-4H34V4H-34Z'
const ARROW = 'M156 20L208 115L156 88L104 115Z'
const CONTOUR_BANDS = 'M40 79C60 62 120 58 165 62C210 68 250 64 275 67L298 150C250 150 222 158 205 180C190 200 170 216 130 217C80 216 30 210 4 185'
  + 'C6 172 30 160 50 145C66 130 64 112 50 100C42 92 36 86 40 79ZM229 221C240 196 265 180 306 179L311 196Q317 221 292 221Z'
const CONTOUR_INNER = 'M74 96C100 90 170 94 205 100C235 104 232 120 215 135C185 160 160 180 120 184C80 186 52 178 60 160C68 146 84 138 82 122C80 110 66 102 74 96Z'
const CONTOUR_TOP = 'M108 103C130 100 160 102 176 108C188 112 178 124 160 134C140 146 122 154 104 150C92 146 104 132 108 122C110 112 102 108 108 103Z'
// Roads over imagery sit on a wider strip in the halo color, cut to the edges of the sheet.
const HYBRID_ROADS_CASING = 'M3.3 187.5L292.5 130L301.5 162L8 219Q-5 214 1 196ZM101 50H131L156 221H125Z'
const MOON = 'M149 8C112 14 96 48 108 78C122 112 172 122 208 78C176 84 150 62 148 40C147 26 150 16 149 8Z'

const SATELLITE_SYMBOL = (
  <g transform="translate(165 87) rotate(50)">
    <path
      d={SATELLITE}
      strokeWidth={20}
      strokeLinejoin="round"
      className="fill-(--glyph-halo) stroke-(--glyph-halo)"
    />
    <path
      d={SATELLITE}
      className="fill-(--glyph-ink)"
    />
    <path
      d="M-88-5H-34V5H-88ZM34-5H88V5H34Z"
      className="fill-(--glyph-accent)"
    />
  </g>
)

/** The drawing of each basemap. The colors come from the --glyph-* variables around it. */
const GLYPHS: Record<BaseMapGlyphId, React.ReactNode> = {
  satellite: (
    <>
      <path
        d={SHEET}
        className="fill-(--glyph-sheet)"
      />
      <path
        d={ROADS}
        className="fill-(--glyph-block)"
      />
      {SATELLITE_SYMBOL}
    </>
  ),
  standard: (
    <>
      <path
        d={SHEET}
        className="fill-(--glyph-sheet)"
      />
      <path
        d={BLOCKS}
        className="fill-(--glyph-block)"
      />
      <path
        d={ROADS}
        className="fill-(--glyph-road)"
      />
      <path
        d={ARROW}
        strokeWidth={20}
        strokeLinejoin="round"
        className="fill-(--glyph-halo) stroke-(--glyph-halo)"
      />
      <path
        d={ARROW}
        className="fill-(--glyph-accent)"
      />
      <path
        d="M156 20L208 115L156 88Z"
        className="fill-(--glyph-accent-shade)"
      />
    </>
  ),
  topographic: (
    <>
      <path
        d={SHEET}
        className="fill-(--glyph-bold)"
      />
      <path
        d={CONTOUR_BANDS}
        className="fill-(--glyph-ink)"
      />
      <path
        d={CONTOUR_INNER}
        className="fill-(--glyph-bold)"
      />
      <path
        d={CONTOUR_TOP}
        className="fill-(--glyph-sheet)"
      />
    </>
  ),
  relief: (
    <>
      <path
        d="M148 10Q155 3 162 10L202 50H108Z"
        className="fill-(--glyph-halo)"
      />
      <path
        d={SHEET}
        className="fill-(--glyph-sheet)"
      />
      <path
        d="M206 78L289 118L303 168L253 197H157Z"
        className="fill-(--glyph-block)"
      />
      <path
        d="M155 18L49 128L157 196L175 170Z"
        className="fill-(--glyph-accent)"
      />
      <path
        d="M123 85L118 120L108 140L106 164L80 147L90 128L106 110Z"
        className="fill-(--glyph-accent-shade)"
      />
      <path
        d="M155 18L262 128L157 196L163 170L150 140L156 118L140 80L150 60Z"
        className="fill-(--glyph-ink)"
      />
    </>
  ),
  hybrid: (
    <>
      <path
        d={SHEET}
        className="fill-(--glyph-night)"
      />
      <path
        d="M29 97Q66 114 80 110L158 87L202 115L192 158L148 182V221H115L94 168Q90 154 78 151L18 137Z"
        className="fill-(--glyph-night-road)"
      />
      <path
        d="M178 50H255Q270 50 274 64L289 118L202 115L158 87ZM148 182L214 172Q230 172 235 187L244 221H148Z"
        className="fill-(--glyph-block)"
      />
      <path
        d={HYBRID_ROADS_CASING}
        className="fill-(--glyph-halo)"
      />
      <path
        d={MAIN_ROADS}
        className="fill-(--glyph-accent)"
      />
      {SATELLITE_SYMBOL}
    </>
  ),
  dark: (
    <>
      <path
        d={SHEET}
        className="fill-(--glyph-night)"
      />
      <path
        d={BLOCKS}
        fillOpacity={0.35}
        className="fill-(--glyph-night-road)"
      />
      <path
        d={ROADS}
        className="fill-(--glyph-night-road)"
      />
      <path
        d={MOON}
        strokeWidth={20}
        strokeLinejoin="round"
        className="fill-(--glyph-halo) stroke-(--glyph-halo)"
      />
      <path
        d={MOON}
        className="fill-(--glyph-accent)"
      />
    </>
  ),
}

/** An icon of a map sheet with a symbol for the kind of basemap. */
export function BaseMapGlyph({ id }: Props) {
  return (
    <svg
      aria-hidden
      viewBox="-34 -78 380 380"
      className="block size-full"
    >
      {GLYPHS[id]}
    </svg>
  )
}
