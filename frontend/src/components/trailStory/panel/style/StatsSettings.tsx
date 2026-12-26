'use client'

import { Chip, SegmentedControl, Switch, TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { InterfaceLanguageLabelsCheckbox } from '@/components/shareLabels/InterfaceLanguageLabelsCheckbox'
import type { ShareLabels } from '@/lib/shareImage/types'
import { getAvailableStatKeys, limitStatKeys } from '@/lib/shareVideo/statSelection'
import { resolveStatsPlacement, STATS_ARRANGEMENTS } from '@/lib/shareVideo/statsPosition'
import type { ShareStatKey, StatsArrangement, StatsPosition, VideoTemplate } from '@/lib/shareVideo/types'
import { resolveTrailStatKeys } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'

const STAT_LABELS: Record<ShareStatKey, keyof ShareLabels> = {
  distance: 'distance',
  ascent: 'ascent',
  duration: 'time',
  pace: 'avgPace',
  speed: 'avgSpeed',
  avgHeartRate: 'avgHeartRate',
  maxElevation: 'maxElevation',
}

interface Props {
  template: VideoTemplate;
  /** The template draws stat labels in the video. */
  hasLabels: boolean;
}

export function StatsSettings({ template, hasLabels }: Props) {
  const t = useTranslations('trail-story.style')
  // The chips are part of the interface, so they keep its language whatever the video's labels use.
  const tLabels = useTranslations('trail-story.labels')
  const route = useTrailStoryStore.use.route()
  const showTitle = useTrailStoryStore.use.showTitle()
  const title = useTrailStoryStore.use.title()
  const statKeys = useTrailStoryStore.use.statKeys()
  const statsArrangement = useTrailStoryStore.use.statsArrangement()
  const statsPosition = useTrailStoryStore.use.statsPosition()
  const labelsInInterfaceLanguage = useTrailStoryStore.use.labelsInInterfaceLanguage()
  const { updateSettings } = useTrailStoryActions()

  const { maxStats, statsLayouts } = template
  const available = route ? getAvailableStatKeys(route.data.stats) : []
  const selected = route ? limitStatKeys(resolveTrailStatKeys(statKeys, route.data), maxStats) : []
  const placement = statsLayouts && resolveStatsPlacement(statsLayouts, statsArrangement, statsPosition)

  return (
    <>
      {template.showsText && (
        <>
          <Switch
            label={t('showTitle')}
            checked={showTitle}
            onChange={event => updateSettings({ showTitle: event.currentTarget.checked })}
          />
          <TextInput
            aria-label={t('titleText')}
            placeholder={t('titleText')}
            value={title}
            disabled={!showTitle}
            maxLength={80}
            onChange={event => updateSettings({ title: event.currentTarget.value })}
          />
        </>
      )}

      {maxStats !== undefined && (
        <Field label={t('shownStats', { max: maxStats })}>
          {route
            ? (
              <Chip.Group
                multiple
                value={selected}
                onChange={keys => updateSettings({
                  // Keep the display order, whatever order the chips were clicked in.
                  statKeys: available.filter(key => keys.includes(key)),
                })}
              >
                <div className="flex flex-wrap gap-2">
                  {available.map(key => (
                    <Chip
                      key={key}
                      autoContrast
                      value={key}
                      disabled={!selected.includes(key) && selected.length >= maxStats}
                    >
                      {tLabels(STAT_LABELS[key])}
                    </Chip>
                  ))}
                </div>
              </Chip.Group>
            )
            : <div className="text-xs text-(--ts-muted)">{t('statsNeedRoute')}</div>}
        </Field>
      )}

      {hasLabels && (
        <InterfaceLanguageLabelsCheckbox
          // Like the switches of this panel, which has its labels above or after the controls.
          labelPosition="right"
          checked={labelsInInterfaceLanguage}
          onChange={checked => updateSettings({ labelsInInterfaceLanguage: checked })}
        />
      )}

      {placement && statsLayouts && (
        <>
          <Field label={t('arrangement')}>
            <SegmentedControl
              fullWidth
              aria-label={t('arrangement')}
              value={placement.arrangement}
              data={STATS_ARRANGEMENTS.map(value => ({
                value,
                label: t(`arrangements.${value}`),
              }))}
              onChange={value => updateSettings({ statsArrangement: value as StatsArrangement })}
            />
          </Field>
          <Field label={t('position')}>
            <SegmentedControl
              fullWidth
              orientation={placement.arrangement === 'row' ? 'horizontal' : 'vertical'}
              aria-label={t('position')}
              value={placement.position}
              data={statsLayouts[placement.arrangement].map(value => ({
                value,
                label: t(`positions.${value}`),
              }))}
              onChange={value => updateSettings({ statsPosition: value as StatsPosition })}
            />
          </Field>
        </>
      )}
    </>
  )
}
