'use client'

import { ActionIcon, Text, Title, Tooltip } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconShare } from '@tabler/icons-react'
import dayjs from 'dayjs'
import { useLocale, useTranslations } from 'next-intl'
import { ActivityShareDialog } from '@/components/ActivityShareDialog'
import { getActivityName } from '@/lib/shareImage/extract'
import { useFitDataStore } from '@/store/app/useFitDataStore'

export function ActivityTitleBar() {
  const t = useTranslations('fit-file-viewer')
  const locale = useLocale()
  const fileName = useFitDataStore.use.fileName()
  const fitData = useFitDataStore.use.fitData()
  const [opened, { open, close }] = useDisclosure(false)

  const title = getActivityName(fileName, '')
  const startTime = fitData?.sessions?.[0]?.start_time
  const startText = startTime
    ? dayjs(startTime).format(locale === 'zh-TW' ? 'YYYY/MM/DD HH:mm' : 'MMM D, YYYY · HH:mm')
    : undefined

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <Title
          order={2}
          size="h3"
          lineClamp={1}
          title={title}
        >
          {title}
        </Title>
        {startText && (
          <Text
            size="sm"
            c="dimmed"
            lineClamp={1}
          >
            {startText}
          </Text>
        )}
      </div>
      <div className="shrink-0">
        <Tooltip label={t('share.button')}>
          <ActionIcon
            variant="default"
            size="lg"
            aria-label={t('share.button')}
            onClick={open}
          >
            <IconShare size={18} />
          </ActionIcon>
        </Tooltip>
      </div>
      <ActivityShareDialog
        opened={opened}
        onClose={close}
      />
    </div>
  )
}
