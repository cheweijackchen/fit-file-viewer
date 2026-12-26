'use client'

import { Switch } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { SingleLineTextarea } from '@/components/SingleLineTextarea'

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
        // Looks like a `ShareOptionRow`; the label fills the row, so all of it can be clicked.
        labelPosition="left"
        classNames={{
          body: 'justify-between',
          labelWrapper: 'flex-1',
          track: '!cursor-pointer',
          label: '!cursor-pointer font-medium',
        }}
        label={t('showTitle')}
        checked={showTitle}
        onChange={event => onShowTitleChange(event.currentTarget.checked)}
      />
      <SingleLineTextarea
        aria-label={t('titleInput')}
        placeholder={t('titlePlaceholder')}
        value={titleText}
        disabled={!showTitle}
        onValueChange={onTitleTextChange}
      />
    </div>
  )
}
