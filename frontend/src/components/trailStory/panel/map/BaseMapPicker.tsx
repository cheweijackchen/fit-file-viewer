'use client'

import { UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { FlyoverBaseMap } from '@/lib/shareVideo/types'
import { BaseMapGlyph } from './BaseMapGlyph'

const BASE_MAPS: FlyoverBaseMap[] = ['satellite', 'standard']

const SELECTED_COLORS = clsx(
  '[--glyph-halo:var(--mantine-color-white)] [--glyph-ink:var(--mantine-color-gray-7)] [--glyph-road:var(--mantine-color-gray-7)]',
  '[--glyph-sheet:var(--mantine-color-yellow-1)] [--glyph-block:var(--mantine-color-yellow-3)]',
  '[--glyph-accent:var(--mantine-color-yellow-5)] [--glyph-accent-shade:var(--mantine-color-yellow-7)]',
  '[--glyph-bold:var(--mantine-color-yellow-5)] [--glyph-night:var(--mantine-color-gray-7)] [--glyph-night-road:var(--mantine-color-yellow-5)]',
)

const IDLE_COLORS = clsx(
  '[--glyph-halo:var(--ts-surface)] [--glyph-ink:var(--mantine-color-gray-6)] [--glyph-road:var(--mantine-color-gray-5)]',
  '[--glyph-sheet:var(--mantine-color-gray-2)] [--glyph-block:var(--mantine-color-gray-3)]',
  '[--glyph-accent:var(--mantine-color-gray-5)] [--glyph-accent-shade:var(--mantine-color-gray-6)]',
  '[--glyph-bold:var(--mantine-color-gray-4)] [--glyph-night:var(--mantine-color-gray-6)] [--glyph-night-road:var(--mantine-color-gray-4)]',
  'dark:[--glyph-ink:var(--mantine-color-dark-1)] dark:[--glyph-road:var(--mantine-color-dark-5)]',
  'dark:[--glyph-sheet:var(--mantine-color-dark-3)] dark:[--glyph-block:var(--mantine-color-dark-4)]',
  'dark:[--glyph-accent:var(--mantine-color-dark-2)] dark:[--glyph-accent-shade:var(--mantine-color-dark-1)]',
  'dark:[--glyph-bold:var(--mantine-color-dark-4)] dark:[--glyph-night:var(--mantine-color-dark-5)] dark:[--glyph-night-road:var(--mantine-color-dark-3)]',
)

interface Props {
  value: FlyoverBaseMap;
  onChange: (value: FlyoverBaseMap) => void;
}

export function BaseMapPicker({ value, onChange }: Props) {
  const t = useTranslations('trail-story.map')

  return (
    <div
      role="group"
      aria-label={t('baseMap')}
      className="grid grid-cols-[repeat(3,minmax(0,6rem))] gap-3"
    >
      {BASE_MAPS.map(id => (
        <UnstyledButton
          key={id}
          aria-pressed={id === value}
          className="flex! flex-col items-center gap-1.5 text-xs! font-medium!"
          onClick={() => onChange(id)}
        >
          <span
            className={clsx(
              'block aspect-square w-full overflow-hidden rounded-md border border-solid border-(--ts-border) bg-(--ts-surface)',
              'outline-2 outline-offset-2 outline-solid',
              id === value ? 'outline-(--mantine-color-yellow-5)' : 'outline-transparent',
              id === value ? SELECTED_COLORS : IDLE_COLORS,
            )}
          >
            <BaseMapGlyph id={id} />
          </span>
          {t(`baseMaps.${id}`)}
        </UnstyledButton>
      ))}
    </div>
  )
}
