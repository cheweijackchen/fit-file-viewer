'use client'

import { ColorPicker, ColorSwatch, Popover } from '@mantine/core'
import { IconColorPicker } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { parseOpaqueColor, toHex } from '@/lib/shareImage/color'
import { getShareColorVariable, resolveShareColor } from '@/lib/shareImage/resolveStyle'
import { SHARE_COLOR_IDS, type ShareColor } from '@/lib/shareImage/types'

interface Props {
  value: ShareColor;
  onChange: (value: ShareColor) => void;
}

const SELECTED_RING = 'outline-2 outline-(--mantine-color-yellow-5)'

/** Initial picker value: the custom value, else the currently selected color normalized to hex. */
function getPickerValue(value: ShareColor): string {
  const resolved = value.kind === 'custom' ? value.value : resolveShareColor(value)
  const rgb = parseOpaqueColor(resolved)
  return rgb ? toHex(rgb) : ''
}

export function ShareColorPicker({ value, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const isCustom = value.kind === 'custom'
  const [pickerOpened, setPickerOpened] = useState(false)

  // Escape closes only the popover. The portal'd dropdown bubbles to the Modal, so intercept in
  // the capture phase on window and stop the event before the Modal's own Escape handler sees it.
  useEffect(() => {
    if (!pickerOpened) {
      return
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setPickerOpened(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [pickerOpened])

  function handlePickerChange(next: string) {
    // System boundary: only opaque values that parse are applied.
    if (parseOpaqueColor(next)) {
      onChange({
        kind: 'custom',
        value: next 
      })
    }
  }

  return (
    <div className="flex gap-3">
      {SHARE_COLOR_IDS.map((id) => {
        const selected = value.kind === 'preset' && value.id === id
        return (
          <div
            key={id}
            className={clsx('rounded-full p-0.5', selected && SELECTED_RING)}
          >
            <ColorSwatch
              withShadow
              component="button"
              type="button"
              size={28}
              color={getShareColorVariable(id)}
              aria-label={t(`colors.${id}`)}
              aria-pressed={selected}
              title={t(`colors.${id}`)}
              onClick={() => onChange({
                kind: 'preset',
                id 
              })}
            />
          </div>
        )
      })}
      <Popover
        withArrow
        opened={pickerOpened}
        closeOnEscape={false}
        position="top"
        shadow="md"
        onChange={setPickerOpened}
      >
        <Popover.Target>
          <div className={clsx('rounded-full p-0.5', isCustom && SELECTED_RING)}>
            <ColorSwatch
              withShadow
              component="button"
              type="button"
              size={28}
              color={isCustom ? value.value : 'transparent'}
              className={clsx(!isCustom && 'border border-dashed border-(--mantine-color-dimmed)')}
              aria-label={t('colors.custom')}
              aria-pressed={isCustom}
              title={t('colors.custom')}
            >
              {!isCustom && <IconColorPicker size={16} />}
            </ColorSwatch>
          </div>
        </Popover.Target>
        <Popover.Dropdown>
          <ColorPicker
            format="hex"
            value={getPickerValue(value)}
            aria-label={t('customColor')}
            onChange={handlePickerChange}
          />
        </Popover.Dropdown>
      </Popover>
    </div>
  )
}
