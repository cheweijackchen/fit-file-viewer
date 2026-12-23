'use client'

import { Switch } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { FLYOVER_PART_STEP_SECONDS } from '@/lib/shareVideo/flyover/constants'
import { LevelSlider } from '../LevelSlider'

interface Props {
  label: string;
  /** The length in effect, shown opposite the switch. */
  valueText: string;
  range: { min: number; max: number; };
  enabled: boolean;
  /** The picked length (the slider's value). */
  seconds: number;
  onChange: (patch: { enabled?: boolean; seconds?: number; }) => void;
}

/** One part around the travel: a switch, and its length while it is on. */
export function TimelinePartRow({ label, valueText, range, enabled, seconds, onChange }: Props) {
  const t = useTranslations('trail-story')

  return (
    <li className="flex flex-col gap-1 bg-(--ts-inset) px-3 py-2 text-sm">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <Switch
          size="sm"
          label={label}
          checked={enabled}
          onChange={event => onChange({ enabled: event.currentTarget.checked })}
        />
        <span className="font-mono text-[13px]">{enabled ? valueText : t('time.off')}</span>
      </div>
      {enabled && (
        <LevelSlider
          className="py-1"
          thumbLabel={t('time.partLength', { part: label })}
          valueText={t('seconds', { value: seconds })}
          min={range.min}
          max={range.max}
          step={FLYOVER_PART_STEP_SECONDS}
          value={seconds}
          onChange={value => onChange({ seconds: value })}
        />
      )}
    </li>
  )
}
