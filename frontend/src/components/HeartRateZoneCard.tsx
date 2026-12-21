import { Card, Stack, Text, Title } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { DEFAULT_RESTING_HEART_RATE } from '@/constants/heartRate'
import { resolveHeartRateSettings } from '@/lib/resolveHeartRateSettings'
import { type ParsedFit } from '@/model/fitParser'
import { HeartRateDonutChart } from './HeartRateDonutChart'
import { HeartRateTrendGraph } from './HeartRateTrendGraph'

interface Props {
  fitData: ParsedFit;
}

export function HeartRateZoneCard({ fitData }: Props) {
  const { restingHeartRate, maxHeartRate, isDefaultRestingHeartRate } = resolveHeartRateSettings(fitData)
  const t = useTranslations('fit-file-viewer')

  // e.g. GPX files without heart rate data: nothing meaningful to show
  const hasHeartRate = fitData.records?.some(record => !!record.heart_rate) ?? false
  if (!hasHeartRate) {
    return null
  }

  const hasTimedHeartRate = fitData.records?.some(record => !!record.heart_rate && !!record.timestamp) ?? false

  return (
    <Card>
      <Stack
        gap="md"
      >
        <Title
          size="h5"
          order={3}
          c="bright"
        >{t('heartRate.title')}</Title>
        <div className="flex flex-wrap gap-x-4 gap-y-6 align-center justify-center md:justify-left">
          <HeartRateDonutChart
            records={fitData.records ?? []}
            restingHeartRate={restingHeartRate}
            maxHeartRate={maxHeartRate}
            zoneLabels={{
              zone1: t('heartRate.zone1'),
              zone2: t('heartRate.zone2'),
              zone3: t('heartRate.zone3'),
              zone4: t('heartRate.zone4'),
              zone5: t('heartRate.zone5'),
            }}
            emptyMessage={t('emptyState.noDataFound')}
          />
          {hasTimedHeartRate && (
            <div className="w-full sm:flex-1">
              <HeartRateTrendGraph
                records={fitData.records ?? []}
                restingHeartRate={restingHeartRate}
                maxHeartRate={maxHeartRate}
              />
            </div>
          )}
        </div>
        {isDefaultRestingHeartRate && (
          <Text
            size="xs"
            c="dimmed"
          >
            {t('heartRate.defaultRestingHeartRateNote', { restingHeartRate: DEFAULT_RESTING_HEART_RATE })}
          </Text>
        )}
      </Stack>
    </Card>
  )
}
