'use client'

import { Modal } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import classes from './ActivityShareDialog.module.scss'
import { ActivityShareBody } from './components/ActivityShareBody'

interface Props {
  opened: boolean;
  onClose: () => void;
}

export function ActivityShareDialog({ opened, onClose }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  // While the color popover is open, Escape closes it first instead of the Modal.
  const [pickerOpened, setPickerOpened] = useState(false)
  const isMobile = useMediaQuery('(max-width: 48em)')

  return (
    <Modal
      centered
      closeOnEscape={!pickerOpened}
      classNames={{
        content: classes.content,
        body: classes.body,
      }}
      size="xl"
      fullScreen={!!isMobile}
      opened={opened}
      title={t('title')}
      onClose={onClose}
    >
      <ActivityShareBody onColorPickerOpenChange={setPickerOpened} />
    </Modal>
  )
}
