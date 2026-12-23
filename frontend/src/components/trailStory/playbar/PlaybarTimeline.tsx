'use client'

import { useElementSize } from '@mantine/hooks'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { PlaybarSection, TrailElevationProfile } from '@/lib/trailStory/playbar'
import classes from './Playbar.module.scss'
import { ProfileChart } from './ProfileChart'

/** Rough widths (px) used to drop a section name that would not fit. */
const WIDE_CHAR_PX = 12
const NARROW_CHAR_PX = 7
const LABEL_PADDING_PX = 6

function labelWidth(label: string): number {
  return [...label].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? WIDE_CHAR_PX : NARROW_CHAR_PX), LABEL_PADDING_PX)
}

interface Props {
  sections: PlaybarSection[];
  /** Null = the route has no altitude: the travel part is a plain block too. */
  profile: TrailElevationProfile | null;
  subscribeTime: (listener: (tMs: number) => void) => () => void;
}

export function PlaybarTimeline({ sections, profile, subscribeTime }: Props) {
  const t = useTranslations('trail-story.sections')
  const tPlaybar = useTranslations('trail-story.playbar')
  const { ref, width } = useElementSize()
  const fillRefs = useRef(new Map<string, HTMLElement | SVGElement>())

  useEffect(() => subscribeTime((tMs) => {
    sections.forEach(({ id, startMs, endMs }) => {
      const share = Math.min(1, Math.max(0, (tMs - startMs) / (endMs - startMs)))
      fillRefs.current.get(id)?.style.setProperty('--fill', String(share))
    })
  }), [subscribeTime, sections, profile])

  const register = (id: string) => (element: HTMLElement | SVGElement | null) => {
    if (element) {
      fillRefs.current.set(id, element)
    } else {
      fillRefs.current.delete(id)
    }
  }

  return (
    // The padding is the slider thumb's radius, so a time sits at the same place in both.
    <div className="px-2.5">
      <div
        ref={ref}
        className="flex h-10 gap-0.5 max-lg:h-7"
      >
        {sections.map(section => (
          <div
            key={section.id}
            className="h-full min-w-0 shrink-0 grow-0"
            style={{ flexBasis: `calc(${section.ratio * 100}% - 2px)` }}
          >
            {section.id === 'travel' && profile
              ? (
                <ProfileChart
                  ref={register(section.id)}
                  profile={profile}
                  label={tPlaybar('profileLabel')}
                />
              )
              : (
                <span
                  ref={register(section.id)}
                  title={t(section.id)}
                  className={classes.block}
                >
                  {section.ratio * width >= labelWidth(t(section.id)) ? t(section.id) : ''}
                </span>
              )}
          </div>
        ))}
      </div>
    </div>
  )
}
