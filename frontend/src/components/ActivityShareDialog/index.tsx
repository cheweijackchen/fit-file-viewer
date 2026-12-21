'use client'

import { Modal } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import classes from './ActivityShareDialog.module.scss'
import { ActivityShareBody } from './components/ActivityShareBody'
import { useIsShareMobile } from './useIsShareMobile'

interface Props {
  opened: boolean;
  onClose: () => void;
}

export function ActivityShareDialog({ opened, onClose }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  // While the color popover is open, Escape closes it first instead of the Modal.
  const [pickerOpened, setPickerOpened] = useState(false)
  const isMobile = useIsShareMobile()

  return (
    <Modal
      centered
      closeOnEscape={!pickerOpened}
      classNames={{
        content: classes.content,
        body: classes.body,
        // Phone: the floating close button replaces the header; the title stays for screen readers.
        header: isMobile ? classes.visuallyHiddenHeader : undefined,
      }}
      size="xl"
      fullScreen={isMobile}
      withCloseButton={!isMobile}
      opened={opened}
      title={t('title')}
      onClose={onClose}
    >
      {isMobile && (
        // Mantine's unlayered `position: relative` on CloseButton beats Tailwind's
        // `absolute`, so a wrapper takes the floating position instead.
        <div className="absolute top-3 right-3 z-10">
          <Modal.CloseButton aria-label={t('close')} />
        </div>
      )}
      <ActivityShareBody onColorPickerOpenChange={setPickerOpened} />
    </Modal>
  )
}
