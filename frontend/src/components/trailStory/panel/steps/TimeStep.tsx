'use client'

import { Slider } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { FLYOVER_DURATION_SECONDS } from '@/lib/shareVideo/flyover/constants'
import { computePlaybarSections } from '@/lib/trailStory/playbar'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'

export function TimeStep() {
  const t = useTranslations('trail-story')
  const durationMs = useTrailStoryStore.use.durationMs()
  const { updateSettings } = useTrailStoryActions()
  const seconds = (ms: number) => t('seconds', { value: Math.round(ms / 100) / 10 })

  return (
    <div className="flex flex-col gap-6">
      <Field
        label={t('time.total')}
        value={seconds(durationMs)}
      >
        <Slider
          thumbLabel={t('time.total')}
          min={FLYOVER_DURATION_SECONDS.min}
          max={FLYOVER_DURATION_SECONDS.max}
          step={FLYOVER_DURATION_SECONDS.step}
          label={null}
          value={Math.round(durationMs / 1000)}
          onChange={value => updateSettings({ durationMs: value * 1000 })}
        />
        <div className="text-xs leading-relaxed text-(--ts-muted)">{t('time.totalHint')}</div>
      </Field>

      <Field label={t('time.sections')}>
        <ul className="m-0 flex list-none flex-col gap-0.5 overflow-hidden rounded-md p-0">
          {computePlaybarSections(durationMs).map(section => (
            <li
              key={section.id}
              className={clsx(
                'flex min-h-9 items-center justify-between px-3 text-sm',
                section.id === 'travel' ? 'bg-(--ts-soft) font-bold' : 'bg-(--ts-inset)',
              )}
            >
              <span>{t(`sections.${section.id}`)}</span>
              <span className="font-mono text-[13px]">{seconds(section.endMs - section.startMs)}</span>
            </li>
          ))}
        </ul>
        <div className="text-xs leading-relaxed text-(--ts-muted)">{t('time.sectionsHint')}</div>
      </Field>
    </div>
  )
}
