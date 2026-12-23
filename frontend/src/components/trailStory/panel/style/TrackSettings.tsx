'use client'

import { ColorInput, ColorSwatch, Switch, UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { getShareColorVariable, resolvePresetColor } from '@/lib/shareImage/resolveStyle'
import type { ShareColorId } from '@/lib/shareImage/types'
import { clampLevel } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { LevelSlider } from '../LevelSlider'

const PRESETS: ShareColorId[] = ['brand', 'white', 'black']
const HEX_PATTERN = /^#[0-9a-f]{6}$/i

export function TrackSettings() {
  const t = useTranslations('trail-story.style')
  const trackColor = useTrailStoryStore.use.trackColor()
  const trackWidthLevel = useTrailStoryStore.use.trackWidthLevel()
  const showRemainingRoute = useTrailStoryStore.use.showRemainingRoute()
  const { updateSettings } = useTrailStoryActions()

  const color = trackColor.kind === 'custom' ? trackColor.value : resolvePresetColor(trackColor.id)
  // The field holds its own text while being typed in, and follows the store when the color changes elsewhere.
  const [draft, setDraft] = useState(color)
  const [syncedColor, setSyncedColor] = useState(color)
  if (color !== syncedColor) {
    setSyncedColor(color)
    setDraft(color)
  }

  function handleCustomColor(value: string) {
    if (HEX_PATTERN.test(value)) {
      // Marked as synced, so a short form such as #abc is not expanded under the cursor.
      setSyncedColor(value)
      updateSettings({
        trackColor: {
          kind: 'custom',
          value,
        },
      })
    }
  }

  return (
    <>
      <Field label={t('color')}>
        <div className="flex gap-2">
          {PRESETS.map((id) => {
            const active = trackColor.kind === 'preset' && trackColor.id === id
            return (
              <UnstyledButton
                key={id}
                aria-label={t(`colors.${id}`)}
                aria-pressed={active}
                className={clsx(
                  'flex! size-11 items-center justify-center rounded-full! border-2! border-solid!',
                  active ? 'border-(--mantine-color-text)!' : 'border-transparent!',
                )}
                onClick={() => updateSettings({
                  trackColor: {
                    kind: 'preset',
                    id,
                  },
                })}
              >
                <ColorSwatch
                  withShadow
                  color={getShareColorVariable(id)}
                  size={30}
                />
              </UnstyledButton>
            )
          })}
        </div>
        <ColorInput
          aria-label={t('colors.custom')}
          placeholder={t('colors.custom')}
          format="hex"
          withEyeDropper={false}
          popoverProps={{ withinPortal: true }}
          value={draft}
          onChange={setDraft}
          onChangeEnd={handleCustomColor}
        />
      </Field>
      <Field
        label={t('width')}
        value={t(`widthLevels.${trackWidthLevel}`)}
      >
        <LevelSlider
          thumbLabel={t('width')}
          min={1}
          max={5}
          valueText={t(`widthLevels.${trackWidthLevel}`)}
          value={trackWidthLevel}
          onChange={value => updateSettings({ trackWidthLevel: clampLevel(value) })}
        />
      </Field>
      <Switch
        label={t('showRemaining')}
        checked={showRemainingRoute}
        onChange={event => updateSettings({ showRemainingRoute: event.currentTarget.checked })}
      />
    </>
  )
}
