'use client'

import { Button } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { filterTemplates, type TemplateFilter, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { FOCUS_RING } from '../focusRing'

const FILTERS: TemplateFilter[] = ['all', 'image', 'video']

interface Props {
  value: TemplateFilter;
  templateIds: TrailRecapTemplateId[];
  onChange: (filter: TemplateFilter) => void;
}

export function TemplateFilterBar({ value, templateIds, onChange }: Props) {
  const t = useTranslations('trail-recap.wall')

  return (
    <div
      role="group"
      aria-label={t('filterLabel')}
      className="flex gap-2"
    >
      {FILTERS.map(filter => (
        <Button
          key={filter}
          variant="default"
          radius="xl"
          aria-pressed={filter === value}
          className={clsx(
            // 36px to look at, 44px to tap (the inset starts inside the 1px border).
            'relative h-9! overflow-visible! px-3.5! after:absolute after:-inset-[5px] after:content-[""]',
            FOCUS_RING,
            filter === value && 'border-(--mantine-color-text)! bg-(--mantine-color-text)! text-(--mantine-color-body)!',
          )}
          onClick={() => onChange(filter)}
        >
          {t(`filters.${filter}`)}
          <span className="ml-1.5 font-normal tabular-nums">{filterTemplates(templateIds, filter).length}</span>
        </Button>
      ))}
    </div>
  )
}
