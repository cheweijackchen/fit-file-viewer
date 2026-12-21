'use client'

import { ColorPicker, ColorSwatch, Popover, TextInput } from '@mantine/core'
import { IconColorPicker } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent, useEffect, useState } from 'react'
import { normalizeHexInput, parseOpaqueColor, toHex } from '@/lib/shareImage/color'
import { getShareColorVariable, resolveShareColor } from '@/lib/shareImage/resolveStyle'
import { SHARE_COLOR_IDS, type ShareColor } from '@/lib/shareImage/types'

interface Props {
  value: ShareColor;
  onChange: (value: ShareColor) => void;
  /** Reports whether the custom-color popover is open. */
  onOpenChange?: (opened: boolean) => void;
}

const SWATCH_WRAPPER = 'rounded-full border border-transparent p-0.5'
const SELECTED_RING = 'outline-2 outline-(--mantine-color-yellow-5)'

/** Initial picker value: the custom value, else the currently selected color normalized to hex. */
function getPickerValue(value: ShareColor): string {
  const resolved = value.kind === 'custom' ? value.value : resolveShareColor(value)
  const rgb = parseOpaqueColor(resolved)
  return rgb ? toHex(rgb) : ''
}

export function ShareColorPicker({ value, onChange, onOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const isCustom = value.kind === 'custom'
  const [pickerOpened, setPickerOpened] = useState(false)
  const currentHex = getPickerValue(value).toUpperCase()
  // `draft` is the text being typed; null means "not editing", so the field mirrors the current color.
  const [draft, setDraft] = useState<string | null>(null)
  const invalid = draft !== null && normalizeHexInput(draft) === null

  function updateOpened(next: boolean) {
    setPickerOpened(next)
    onOpenChange?.(next)
  }

  // Escape closes only the popover. The Modal is told to ignore Escape while this is open
  // (`closeOnEscape` on the Modal), so the first Escape lands here and the second closes the Modal.
  useEffect(() => {
    if (!pickerOpened) {
      return
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPickerOpened(false)
        onOpenChange?.(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pickerOpened, onOpenChange])

  // The parent must not keep believing the popover is open after this component unmounts.
  useEffect(() => () => onOpenChange?.(false), [onOpenChange])

  function handlePickerChange(next: string) {
    // System boundary: only opaque values that parse are applied.
    if (parseOpaqueColor(next)) {
      onChange({
        kind: 'custom',
        value: next 
      })
    }
  }

  function handleHexChange(event: ChangeEvent<HTMLInputElement>) {
    const text = event.currentTarget.value
    setDraft(text)
    const normalized = normalizeHexInput(text)
    if (normalized) {
      handlePickerChange(normalized)
    }
  }

  function commitHex() {
    // Valid input is already applied while typing; invalid input is dropped, restoring the current color.
    setDraft(null)
  }

  function handleHexKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      commitHex()
    }
  }

  return (
    <div className="flex gap-3">
      <Popover
        withArrow
        opened={pickerOpened}
        closeOnEscape={false}
        position="top"
        shadow="md"
        onChange={updateOpened}
      >
        <Popover.Target>
          <div className={clsx(SWATCH_WRAPPER, isCustom ? SELECTED_RING : 'border-dashed border-(--mantine-color-dimmed)')}>
            <ColorSwatch
              withShadow
              component="button"
              className="cursor-pointer"
              type="button"
              size={28}
              color={isCustom ? value.value : 'transparent'}
              aria-label={t('colors.custom')}
              aria-pressed={isCustom}
              title={t('colors.custom')}
              onClick={() => updateOpened(!pickerOpened)}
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
          <TextInput
            className="mt-2"
            size="xs"
            classNames={{ input: 'font-mono uppercase' }}
            aria-label={t('hexInput')}
            value={draft ?? currentHex}
            error={invalid ? t('hexInputError') : undefined}
            maxLength={9}
            spellCheck={false}
            autoComplete="off"
            leftSection={(
              <ColorSwatch
                size={14}
                color={currentHex || 'transparent'}
              />
            )}
            onChange={handleHexChange}
            onBlur={commitHex}
            onKeyDown={handleHexKeyDown}
          />
        </Popover.Dropdown>
      </Popover>
      {SHARE_COLOR_IDS.map((id) => {
        const selected = value.kind === 'preset' && value.id === id
        return (
          <div
            key={id}
            className={clsx(SWATCH_WRAPPER, selected && SELECTED_RING)}
          >
            <ColorSwatch
              withShadow
              component="button"
              className="cursor-pointer"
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
    </div>
  )
}
