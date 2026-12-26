'use client'

import { Button, Slider } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { FLYOVER_DURATION_SECONDS, FLYOVER_PART_RANGES } from '@/lib/shareVideo/flyover/constants'
import { computeFlyoverSegments } from '@/lib/shareVideo/flyover/flyoverTimeline'
import type { FlyoverPartId } from '@/lib/shareVideo/types'
import { DEFAULT_TIMELINE_PARTS, resolvePartSeconds } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { SettingsAccordion } from '../SettingsAccordion'
import { PacingSettings } from '../time/PacingSettings'
import { TimelinePartRow } from '../time/TimelinePartRow'

const BEFORE_TRAVEL = ['intro'] as const
const AFTER_TRAVEL = ['outro', 'flat', 'hold'] as const

export function TimeStep() {
  const t = useTranslations('trail-story')
  const durationMs = useTrailStoryStore.use.durationMs()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const { updateSettings } = useTrailStoryActions()
  const seconds = (ms: number) => t('seconds', { value: Math.round(ms / 100) / 10 })

  const parts = resolvePartSeconds(timelineParts)
  const segments = computeFlyoverSegments(durationMs, parts)
  // The lengths the video really uses: a short video shortens what was picked.
  const effectiveMs = {
    intro: segments.introEnd,
    outro: segments.outroEnd - segments.travelEnd,
    flat: segments.flatTransitionEnd - segments.outroEnd,
    hold: segments.holdEnd - segments.flatTransitionEnd,
  }
  const shortened = Object.entries(effectiveMs).some(([id, ms]) => (parts[id as FlyoverPartId] * 1000) - ms > 1)
  const isDefault = Object.entries(DEFAULT_TIMELINE_PARTS).every(([id, part]) => {
    const current = timelineParts[id as FlyoverPartId]
    return current.enabled === part.enabled && current.seconds === part.seconds
  })

  function renderPart(id: FlyoverPartId) {
    return (
      <TimelinePartRow
        key={id}
        label={t(`sections.${id}`)}
        valueText={seconds(effectiveMs[id])}
        range={FLYOVER_PART_RANGES[id]}
        enabled={timelineParts[id].enabled}
        seconds={timelineParts[id].seconds}
        onChange={patch => updateSettings({
          timelineParts: {
            ...timelineParts,
            [id]: {
              ...timelineParts[id],
              ...patch,
            },
          },
        })}
      />
    )
  }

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
          {BEFORE_TRAVEL.map(renderPart)}
          <li className="flex min-h-10 items-center justify-between gap-2 bg-(--ts-soft) px-3 text-sm font-bold">
            <span>
              {t('sections.travel')}
              <span className="ml-2 text-xs font-normal text-(--ts-muted)">{t('time.travelRest')}</span>
            </span>
            <span className="font-mono text-[13px]">{seconds(segments.travelEnd - segments.introEnd)}</span>
          </li>
          {AFTER_TRAVEL.map(renderPart)}
        </ul>
        {shortened && <div className="text-xs leading-relaxed text-(--ts-muted)">{t('time.shortened')}</div>}
        <div className="text-xs leading-relaxed text-(--ts-muted)">{t('time.sectionsHint')}</div>
        <Button
          variant="default"
          size="xs"
          className="self-start"
          disabled={isDefault}
          onClick={() => updateSettings({ timelineParts: DEFAULT_TIMELINE_PARTS })}
        >
          {t('time.reset')}
        </Button>
      </Field>

      <SettingsAccordion>
        <PacingSettings />
      </SettingsAccordion>
    </div>
  )
}
