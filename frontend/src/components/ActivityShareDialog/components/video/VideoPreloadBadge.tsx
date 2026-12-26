'use client'

import { RingProgress, Text } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

/** A preload that is done within this time (everything cached) shows no indicator at all. */
const PRELOAD_INDICATOR_DELAY_MS = 250

interface Props {
  loading: boolean;
  /** 0..1 */
  progress: number;
}

/** Terrain loading progress at the top of a (positioned) preview, which plays meanwhile. */
export function VideoPreloadBadge({ loading, progress }: Props) {
  const t = useTranslations('fit-file-viewer.share.video')
  const percent = Math.round(progress * 100)
  const [indicatorDue, setIndicatorDue] = useState(false)
  const showLoading = loading && indicatorDue
  useEffect(() => {
    if (!loading) {
      return
    }
    const timer = setTimeout(() => setIndicatorDue(true), PRELOAD_INDICATOR_DELAY_MS)
    return () => {
      clearTimeout(timer)
      setIndicatorDue(false)
    }
  }, [loading])

  return (
    <div
      role="status"
      aria-hidden={!showLoading}
      className={clsx(
        'pointer-events-none absolute top-2 left-1/2 flex -translate-x-1/2 whitespace-nowrap items-center gap-2 rounded-full py-1 pr-3 pl-1 text-white ring-1 ring-white/30 backdrop-blur-sm transition-opacity duration-300',
        'bg-[color-mix(in_srgb,var(--mantine-color-gray-7)_60%,transparent)]',
        showLoading ? 'opacity-100' : 'opacity-0',
      )}
    >
      <RingProgress
        roundCaps
        size={28}
        thickness={4}
        sections={[{
          value: percent,
          color: 'yellow' 
        }]}
      />
      <Text
        size="xs"
        className="tabular-nums"
      >{t('preloading', { percent })}</Text>
    </div>
  )
}
