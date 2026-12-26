'use client'

import { Title } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { memo, useMemo, useRef } from 'react'
import type { BackgroundPhoto } from '@/components/ActivityShareDialog/useBackgroundImage'
import { useShareFontsReady } from '@/components/ActivityShareDialog/useShareFontsReady'
import { useDrawnShareLabels } from '@/components/ActivityShareDialog/useShareLabels'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { buildFontSampleText } from '@/lib/shareImage/format'
import { resolveShareFonts } from '@/lib/shareImage/resolveStyle'
import { resolveTitle } from '@/lib/trailRecap/look'
import { filterTemplates, groupTemplates, type getWallTemplates, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'
import { useTrailRecapActions, useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { HiddenTemplatesNotice } from './HiddenTemplatesNotice'
import { TemplateCard } from './TemplateCard'
import { TemplateFilterBar } from './TemplateFilterBar'
import { WallHeader } from './WallHeader'

interface Props {
  route: TrailRoute;
  wall: ReturnType<typeof getWallTemplates>;
  /** The settings and the photo once they settled: every change redraws all the thumbnails. */
  settings: TrailRecapSettings;
  photo: BackgroundPhoto | null;
  /** The lasting selection of the side-by-side layout; null on phones. */
  selectedId: TrailRecapTemplateId | null;
  onPick: (templateId: TrailRecapTemplateId) => void;
}

/** Every template the route can use, each drawn with that route. */
export const TemplateWall = memo(function TemplateWall({ route, wall, settings, photo, selectedId, onPick }: Props) {
  const t = useTranslations('trail-recap.wall.groups')
  const filter = useTrailRecapStore.use.filter()
  const { setFilter, removeRoute } = useTrailRecapActions()
  const scrollRef = useRef<HTMLDivElement>(null)
  const labels = useDrawnShareLabels(settings.labelsInInterfaceLanguage)
  const title = resolveTitle(settings)
  const fonts = useMemo(() => resolveShareFonts(), [])
  const fontsKey = useShareFontsReady(fonts, buildFontSampleText([title, ...Object.values(labels)]))

  const groups = groupTemplates(filterTemplates(wall.templateIds, filter))

  return (
    <div className="@container size-full min-h-0">
      <div
        ref={scrollRef}
        // Positioned: the hidden texts for screen readers would else stretch the page around the wall.
        className="relative size-full overflow-y-auto"
      >
        {/* Wide: one sticky row. Narrow: the route scrolls away and only the filter stays. */}
        <div className="contents @2xl:sticky @2xl:top-0 @2xl:z-10 @2xl:flex @2xl:items-center @2xl:justify-between @2xl:gap-4 @2xl:border-b @2xl:border-(--mantine-color-default-border) @2xl:bg-(--mantine-color-body) @2xl:px-4 @2xl:py-2 lg:@2xl:px-6">
          <div className="min-w-0 px-4 pt-2 lg:px-6 @2xl:p-0!">
            <WallHeader
              route={route}
              onChangeFile={removeRoute}
            />
          </div>
          <div className="sticky top-0 z-10 border-b border-(--mantine-color-default-border) bg-(--mantine-color-body) px-4 py-2 lg:px-6 @2xl:static @2xl:shrink-0 @2xl:border-0 @2xl:p-0!">
            <TemplateFilterBar
              value={filter}
              templateIds={wall.templateIds}
              onChange={setFilter}
            />
          </div>
        </div>
        <div className="flex flex-col gap-4 p-4 lg:p-6">
          <HiddenTemplatesNotice {...wall.hidden} />
          {groups.map(({ kind, ids }) => (
            <section
              key={kind}
              aria-labelledby={`template-group-${kind}`}
              className="flex flex-col gap-3 not-last:mb-4"
            >
              {/* A single group is already named by the filter above. */}
              <Title
                id={`template-group-${kind}`}
                order={2}
                className={groups.length > 1 ? 'text-base!' : 'sr-only'}
              >
                {t(kind)}
              </Title>
              <div className="grid grid-cols-2 items-start gap-x-3.5 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] lg:gap-x-5">
                {ids.map(id => (
                  <TemplateCard
                    key={id}
                    templateId={id}
                    data={route.data}
                    labels={labels}
                    settings={settings}
                    photo={photo}
                    title={title}
                    fontsKey={fontsKey}
                    rootRef={scrollRef}
                    selected={selectedId === null ? undefined : selectedId === id}
                    onPick={onPick}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
})
