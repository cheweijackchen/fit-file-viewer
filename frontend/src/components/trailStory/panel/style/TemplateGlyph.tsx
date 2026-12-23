import type { TrailStoryTemplateId } from '@/lib/trailStory/settings'

/** A sketch of what each template draws over the map. */
const GLYPHS: Record<TrailStoryTemplateId, React.ReactNode> = {
  flyover: <path d="M10 58C30 58 22 40 42 38S58 16 74 14" />,
  flyoverStats: <path d="M10 60h16M34 60h16M58 60h16M10 12h34" />,
  flyoverElevation: (
    <path
      d="M8 64V54L22 50L34 56L50 40L62 46L76 34V64Z"
      fill="currentColor"
    />
  ),
  flyoverHud: (
    <>
      <path d="M42 26v-8M42 54v-8M28 36h-8M64 36h-8M8 12v48M12 20h-4M12 36h-4M12 52h-4" />
      <circle
        cx="42"
        cy="36"
        r="9"
      />
    </>
  ),
  flyoverPulse: <path d="M6 54h18l5-16l7 26l6-18l4 8h32" />,
  flyoverBroadcast: <path d="M8 48h44l-5 9H8zM8 63h62" />,
}

export function TemplateGlyph({ id }: { id: TrailStoryTemplateId; }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 84 72"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className="h-full w-full"
    >
      {GLYPHS[id]}
    </svg>
  )
}
