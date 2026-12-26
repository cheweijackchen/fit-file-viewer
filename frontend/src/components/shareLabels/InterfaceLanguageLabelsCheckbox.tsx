'use client'

import { Checkbox } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useIsEnglishInterface } from '@/hooks/useIsEnglishInterface'

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

/** Switches the labels drawn on an image or video from English to the interface language. */
export function InterfaceLanguageLabelsCheckbox({ checked, onChange, className }: Props) {
  const t = useTranslations('share-labels')
  const isEnglish = useIsEnglishInterface()

  if (isEnglish) {
    return null
  }

  return (
    <Checkbox
      className={className}
      label={t('useInterfaceLanguage')}
      checked={checked}
      onChange={event => onChange(event.currentTarget.checked)}
    />
  )
}
