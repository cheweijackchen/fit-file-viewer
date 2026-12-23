'use client'

import { CloseButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { formatShareDistanceKm, formatShareMeters } from '@/lib/shareImage/format'
import type { TrailRoute } from '@/lib/trailStory/buildRoute'
import type { TrailStoryStep } from '@/store/trailStory/trailStorySlice'
import { InfoSection } from './InfoSection'

interface Props {
  className?: string;
  step: TrailStoryStep | null;
  route: TrailRoute | null;
  onClose: () => void;
}

export function InfoPanel({ className, step, route, onClose }: Props) {
  const t = useTranslations('trail-story.info')
  const steps = useTranslations('trail-story.steps')
  const stats = route?.data.stats

  return (
    <aside
      aria-label={t('title')}
      className={clsx('flex min-h-0 flex-col bg-(--ts-surface) border-0 border-solid border-(--ts-border)', className)}
    >
      <div className="flex min-h-14 shrink-0 items-center gap-2 border-0 border-b border-solid border-(--ts-border) pr-2 pl-4">
        <h2 className="m-0 flex-1 text-xl font-bold">{t('title')}</h2>
        <CloseButton
          size={44}
          aria-label={t('close')}
          onClick={onClose}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <InfoSection title={step ? t('howTo', { step: steps(`${step}.name`) }) : t('startTitle')}>
          {step ? steps(`${step}.tip`) : t('startTip')}
        </InfoSection>
        <InfoSection title={t('previewTitle')}>{t('previewText')}</InfoSection>
        {stats && (
          <InfoSection title={t('routeTitle')}>
            {t('routeDistance', { distance: formatShareDistanceKm(stats.distanceKm) })}
            {stats.maxElevationM !== null && `${t('routeSeparator')}${t('routeElevation', { elevation: formatShareMeters(stats.maxElevationM) })}`}
          </InfoSection>
        )}
        <InfoSection title={t('formatsTitle')}>{t('formatsText')}</InfoSection>
        <InfoSection title={t('attributionTitle')}>{t('attributionText')}</InfoSection>
      </div>
    </aside>
  )
}
