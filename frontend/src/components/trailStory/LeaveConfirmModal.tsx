'use client'

import { Button, Modal } from '@mantine/core'
import { useTranslations } from 'next-intl'

interface Props {
  opened: boolean;
  onStay: () => void;
  onLeave: () => void;
}

export function LeaveConfirmModal({ opened, onStay, onLeave }: Props) {
  const t = useTranslations('trail-story.leave')

  return (
    <Modal
      centered
      opened={opened}
      title={<span className="font-bold">{t('title')}</span>}
      withCloseButton={false}
      onClose={onStay}
    >
      <div className="flex flex-col gap-4">
        <div className="text-sm">{t('text')}</div>
        <div className="flex justify-end gap-2">
          <Button
            data-autofocus
            variant="default"
            onClick={onStay}
          >
            {t('stay')}
          </Button>
          <Button
            color="red"
            onClick={onLeave}
          >
            {t('confirm')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
