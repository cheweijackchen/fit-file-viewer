'use client'

import { CloseButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { formatShareDistanceKm, formatShareMeters } from '@/lib/shareImage/format'
import type { FlyoverBaseMap } from '@/lib/shareVideo/types'
import type { TrailRoute } from '@/lib/trailStory/buildRoute'
import { getMapSources } from '@/lib/trailStory/mapSources'
import type { TrailStoryStep } from '@/store/trailStory/trailStorySlice'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { InfoSection } from './InfoSection'

interface Props {
  className?: string;
  step: TrailStoryStep | null;
  route: TrailRoute | null;
  /** Narrow screens: a low title bar. */
  compact: boolean;
  /** The basemap on screen with a route. */
  shownBaseMap: FlyoverBaseMap;
  onClose: () => void;
}

export function InfoPanel({ className, step, route, compact, shownBaseMap, onClose }: Props) {
  const t = useTranslations('trail-story.info')
  const steps = useTranslations('trail-story.steps')
  const stats = route?.data.stats
  const terrainEnabled = useTrailStoryStore.use.terrainEnabled()
  const peakLabels = useTrailStoryStore.use.peakLabels()
  const placeNames = useTrailStoryStore.use.placeNames()
  const contourLines = useTrailStoryStore.use.contourLines()
  const sources = getMapSources({
    baseMap: shownBaseMap,
    hasRoute: route !== null,
    terrainEnabled,
    peakLabels,
    placeNames,
    contourLines,
  }).map(id => t(`attribution.${id}`))

  return (
    <aside
      aria-label={t('title')}
      className={clsx('flex min-h-0 flex-col bg-(--ts-surface) border-0 border-solid border-(--ts-border)', className)}
    >
      <div className={clsx('flex shrink-0 items-center gap-2 border-0 border-b border-solid border-(--ts-border) pl-4', compact ? 'h-10 pr-1' : 'min-h-14 pr-2')}>
        <h2 className={clsx('m-0 flex-1 font-bold', compact ? 'text-sm' : 'text-xl')}>{t('title')}</h2>
        <CloseButton
          size={compact ? 36 : 44}
          iconSize={compact ? 18 : undefined}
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
        <InfoSection title={t('attributionTitle')}>{sources.join(t('sourceSeparator'))}</InfoSection>
      </div>
    </aside>
  )
}
