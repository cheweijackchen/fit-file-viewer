'use client'

import { UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { TRAIL_STORY_TEMPLATE_IDS, type TrailStoryTemplateId } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { TemplateGlyph } from './TemplateGlyph'

export function TemplatePicker({ selected }: { selected: string; }) {
  const t = useTranslations('trail-story.style')
  const route = useTrailStoryStore.use.route()
  const { updateSettings } = useTrailStoryActions()
  const noElevation = !!route && route.data.elevationSamples.length < 2
  const isDisabled = (id: TrailStoryTemplateId) => id === 'flyoverElevation' && noElevation

  return (
    <div className="flex flex-col gap-2">
      <div className="text-[13px] font-semibold">{t('template')}</div>
      <div className="grid grid-cols-3 gap-3">
        {TRAIL_STORY_TEMPLATE_IDS.map(id => (
          <UnstyledButton
            key={id}
            aria-pressed={id === selected}
            disabled={isDisabled(id)}
            className="flex! flex-col items-center gap-1.5 text-xs! font-medium! disabled:opacity-40 disabled:cursor-not-allowed!"
            onClick={() => updateSettings({ templateId: id })}
          >
            <span
              className={clsx(
                'block h-20 w-full overflow-hidden rounded-md bg-(--mantine-color-dark-5) text-(--mantine-color-white)',
                'outline-2 outline-offset-2 outline-solid',
                id === selected ? 'outline-(--mantine-color-yellow-5)' : 'outline-transparent',
              )}
            >
              <TemplateGlyph id={id} />
            </span>
            {t(`templates.${id}`)}
          </UnstyledButton>
        ))}
      </div>
      {noElevation && <div className="text-xs text-(--ts-muted)">{t('noElevation')}</div>}
    </div>
  )
}
