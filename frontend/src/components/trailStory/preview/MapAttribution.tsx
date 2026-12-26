'use client'

import { UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

interface Props {
  className?: string;
  /** Measured, so the video frame keeps out of its way. */
  ref?: React.Ref<HTMLButtonElement>;
  /** The provider's name, shown while collapsed. */
  shortText: string;
  /** Every source of the map on screen. */
  text: string;
}

/** Collapsed to the provider's name, which Esri and OpenStreetMap require to stay on the map; a click shows every source. */
export function MapAttribution({ className, ref, shortText, text }: Props) {
  const t = useTranslations('trail-story.preview')
  const [expanded, setExpanded] = useState(false)

  return (
    <UnstyledButton
      ref={ref}
      aria-expanded={expanded}
      title={t('attributionToggle')}
      className={clsx(
        'flex! min-h-6 max-w-[calc(100%-1rem)] items-center text-right rounded-sm! px-1.5! text-[10px]! text-(--ts-muted)!',
        'bg-[color-mix(in_srgb,var(--ts-surface)_70%,transparent)]! hover:bg-(--ts-surface)!',
        className,
      )}
      onClick={() => setExpanded(value => !value)}
    >
      {expanded ? text : shortText}
    </UnstyledButton>
  )
}
