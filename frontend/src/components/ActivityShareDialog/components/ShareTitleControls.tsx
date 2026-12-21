'use client'

import { Switch, TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'

interface Props {
  showTitle: boolean;
  titleText: string;
  onShowTitleChange: (value: boolean) => void;
  onTitleTextChange: (value: string) => void;
}

export function ShareTitleControls({ showTitle, titleText, onShowTitleChange, onTitleTextChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex flex-col gap-2">
      <Switch
        classNames={{
          track: '!cursor-pointer',
          label: '!cursor-pointer',
        }}
        label={t('showTitle')}
        checked={showTitle}
        onChange={event => onShowTitleChange(event.currentTarget.checked)}
      />
      <TextInput
        aria-label={t('titleInput')}
        placeholder={t('titlePlaceholder')}
        value={titleText}
        disabled={!showTitle}
        onChange={event => onTitleTextChange(event.currentTarget.value)}
      />
    </div>
  )
}
