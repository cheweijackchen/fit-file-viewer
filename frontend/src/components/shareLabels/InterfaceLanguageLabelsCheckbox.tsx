'use client'

import { Checkbox } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useIsEnglishInterface } from '@/hooks/useIsEnglishInterface'

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** `left` looks like a `ShareOptionRow`: the label at the start of the row, the box at its end. */
  labelPosition?: 'left' | 'right';
  className?: string;
}

/** Switches the labels drawn on an image or video from English to the interface language. */
export function InterfaceLanguageLabelsCheckbox({ checked, onChange, labelPosition = 'left', className }: Props) {
  const t = useTranslations('share-labels')
  const isEnglish = useIsEnglishInterface()

  if (isEnglish) {
    return null
  }

  return (
    <Checkbox
      className={className}
      labelPosition={labelPosition}
      classNames={labelPosition === 'left'
        ? {
          body: 'justify-between',
          // Fills the row, so all of it can be clicked.
          labelWrapper: 'flex-1',
          label: 'font-medium',
        }
        : undefined}
      label={t('useInterfaceLanguage')}
      checked={checked}
      onChange={event => onChange(event.currentTarget.checked)}
    />
  )
}
