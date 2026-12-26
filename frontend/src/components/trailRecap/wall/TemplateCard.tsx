'use client'

import { Skeleton, UnstyledButton } from '@mantine/core'
import { IconCheck, IconPlayerPlayFilled } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type RefObject, useRef } from 'react'
import type { BackgroundPhoto } from '@/components/ActivityShareDialog/useBackgroundImage'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { getTemplateKind, getWallTemplateSize, isVideoTemplateId, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'
import { TemplateThumbnail } from './TemplateThumbnail'
import { useThumbnailTurn } from './useThumbnailTurn'
import { FOCUS_RING } from '../focusRing'
import { useTemplateName } from '../useTemplateName'

interface Props {
  templateId: TrailRecapTemplateId;
  data: ShareRenderData;
  labels: ShareLabels;
  settings: TrailRecapSettings;
  photo: BackgroundPhoto | null;
  title: string | null;
  /** Null until the canvas fonts are loaded. */
  fontsKey: string | null;
  /** The wall's scrolling element. */
  rootRef: RefObject<HTMLDivElement | null>;
  /** Undefined where picking a card opens it (phones), so there is no lasting selection. */
  selected?: boolean;
  onPick: (templateId: TrailRecapTemplateId) => void;
}

export function TemplateCard({ templateId, data, labels, settings, photo, title, fontsKey, rootRef, selected, onPick }: Props) {
  const t = useTranslations('trail-recap.wall')
  const templateName = useTemplateName()
  const frameRef = useRef<HTMLSpanElement>(null)
  const turn = useThumbnailTurn(frameRef, rootRef)
  const { width, height } = getWallTemplateSize(templateId)

  return (
    <UnstyledButton
      data-template-id={templateId}
      aria-pressed={selected}
      // The top margin clears the sticky bar. Scroll padding on the wall would make it jump when a filter gets the focus.
      className={clsx('flex! min-w-0 scroll-m-4 scroll-mt-20 flex-col gap-2 rounded-(--mantine-radius-md)', FOCUS_RING)}
      onClick={() => onPick(templateId)}
    >
      <span
        ref={frameRef}
        className={clsx(
          'relative block w-full overflow-hidden rounded-(--mantine-radius-md)',
          selected && 'ring-4 ring-(--mantine-color-yellow-5)',
        )}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {turn && fontsKey !== null
          ? (
            <TemplateThumbnail
              templateId={templateId}
              data={data}
              labels={labels}
              settings={settings}
              photo={photo}
              title={title}
              fontsKey={fontsKey}
            />
          )
          : <Skeleton className="size-full!" />}
        {selected && (
          <span className="absolute top-2 left-2 flex size-7 items-center justify-center rounded-full bg-(--mantine-color-yellow-5) text-white">
            <IconCheck
              aria-hidden
              size={18}
              stroke={3}
            />
          </span>
        )}
      </span>
      <span className="flex items-start justify-between gap-2 text-sm leading-snug font-semibold">
        <span className="min-w-0">
          {templateName(templateId)}
          {/* An image and a video share the name "Track only". */}
          <span className="sr-only">{` (${t(`groups.${getTemplateKind(templateId)}`)})`}</span>
        </span>
        {/* Below the picture, not on it: the templates have something in every corner. */}
        {isVideoTemplateId(templateId) && (
          <IconPlayerPlayFilled
            aria-hidden
            size={14}
            // As high as the first line of the name.
            className="h-[1lh] shrink-0 text-(--mantine-color-dimmed)"
          />
        )}
      </span>
    </UnstyledButton>
  )
}
