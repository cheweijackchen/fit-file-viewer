'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useMemo, useRef } from 'react'
import { useShareFontsReady } from '@/components/ActivityShareDialog/useShareFontsReady'
import { useShareLabels } from '@/components/ActivityShareDialog/useShareLabels'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { buildFontSampleText } from '@/lib/shareImage/format'
import { resolveShareFonts } from '@/lib/shareImage/resolveStyle'
import { filterTemplates, type getWallTemplates, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { useTrailRecapActions, useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { HiddenTemplatesNotice } from './HiddenTemplatesNotice'
import { TemplateCard } from './TemplateCard'
import { TemplateFilterBar } from './TemplateFilterBar'
import { WallHeader } from './WallHeader'

const TITLE_DEBOUNCE_MS = 300

interface Props {
  route: TrailRoute;
  wall: ReturnType<typeof getWallTemplates>;
  /** The lasting selection of the side-by-side layout; null on phones. */
  selectedId: TrailRecapTemplateId | null;
  onPick: (templateId: TrailRecapTemplateId) => void;
}

/** Every template the route can use, each drawn with that route. */
export function TemplateWall({ route, wall, selectedId, onPick }: Props) {
  const filter = useTrailRecapStore.use.filter()
  const settings = useTrailRecapStore.use.settings()
  const { setFilter, removeRoute } = useTrailRecapActions()
  const scrollRef = useRef<HTMLDivElement>(null)
  const labels = useShareLabels()
  const [titleText] = useDebouncedValue(settings.titleText.trim(), TITLE_DEBOUNCE_MS)
  const title = settings.showTitle && titleText ? titleText : null
  const fonts = useMemo(() => resolveShareFonts(), [])
  const fontsKey = useShareFontsReady(fonts, buildFontSampleText([title, ...Object.values(labels)]))

  return (
    <div className="flex size-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-col gap-3 border-b border-(--mantine-color-default-border) px-4 py-3 lg:px-6">
        <WallHeader
          route={route}
          onChangeFile={removeRoute}
        />
        <TemplateFilterBar
          value={filter}
          templateIds={wall.templateIds}
          onChange={setFilter}
        />
      </div>
      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 lg:p-6"
      >
        <HiddenTemplatesNotice {...wall.hidden} />
        <div className="grid grid-cols-2 items-start gap-x-3.5 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] lg:gap-x-5">
          {filterTemplates(wall.templateIds, filter).map(id => (
            <TemplateCard
              key={id}
              templateId={id}
              data={route.data}
              labels={labels}
              settings={settings}
              title={title}
              fontsKey={fontsKey}
              rootRef={scrollRef}
              selected={selectedId === null ? undefined : selectedId === id}
              onPick={onPick}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
