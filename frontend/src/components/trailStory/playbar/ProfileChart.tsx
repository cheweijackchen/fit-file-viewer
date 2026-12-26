import { useId } from 'react'
import type { TrailElevationProfile } from '@/lib/trailStory/playbar'
import classes from './Playbar.module.scss'

interface Props {
  /** Receives `--fill` (0..1): how much of the travel has been played. */
  ref: (element: SVGSVGElement | null) => void;
  profile: TrailElevationProfile;
  label: string;
}

export function ProfileChart({ ref, profile, label }: Props) {
  const clipId = useId()
  const line = profile.points.map(p => `${(p.ratio * 100).toFixed(2)},${(44 - (p.level * 38)).toFixed(2)}`).join(' ')
  const area = `0,48 ${line} 100,48`

  return (
    <svg
      ref={ref}
      viewBox="0 0 100 48"
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      className="block h-full w-full"
    >
      <clipPath id={clipId}>
        <rect
          className={classes.played}
          width="100"
          height="48"
        />
      </clipPath>
      <polygon
        points={area}
        fill="var(--ts-unplayed)"
      />
      <polygon
        points={area}
        fill="var(--mantine-color-yellow-5)"
        clipPath={`url(#${clipId})`}
      />
      <polyline
        points={line}
        fill="none"
        stroke="var(--ts-ridge)"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
