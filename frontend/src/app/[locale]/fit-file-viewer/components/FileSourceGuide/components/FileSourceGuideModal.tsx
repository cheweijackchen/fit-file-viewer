'use client'

import { Alert, Modal } from '@mantine/core'
import { IconInfoCircle } from '@tabler/icons-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import type { FileSource } from '../sources'

interface Props {
  source: FileSource | undefined;
  opened: boolean;
  onClose: () => void;
}

export function FileSourceGuideModal({ source, opened, onClose }: Props) {
  const t = useTranslations('fit-file-viewer.sourceGuide')

  return (
    <Modal
      centered
      opened={opened}
      size="xl"
      title={source ? t(`${source.id}.title`) : undefined}
      onClose={onClose}
    >
      {source && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col gap-4">
            <ol className="list-decimal pl-5 flex flex-col gap-3">
              {Array.from({ length: source.stepCount }, (_, i) => (
                <li key={i}>{t(`${source.id}.steps.${i + 1}`)}</li>
              ))}
            </ol>
            <Alert
              variant="light"
              color="gray"
              icon={<IconInfoCircle size={18} />}
            >
              {t(`${source.id}.tip`)}
            </Alert>
          </div>
          <div className="flex justify-center items-start">
            <Image
              src={source.image}
              alt={t(`${source.id}.imageAlt`)}
              className="max-h-[70vh] w-auto object-contain rounded-md border border-(--mantine-color-default-border)"
            />
          </div>
        </div>
      )}
    </Modal>
  )
}
