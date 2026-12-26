'use client'

import { Skeleton, UnstyledButton } from '@mantine/core'
import { IconCheck, IconPlayerPlayFilled } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type RefObject, useRef } from 'react'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { getTemplateKind, getWallTemplateSize, isVideoTemplateId, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'
import { ImageThumbnail } from './ImageThumbnail'
import { useThumbnailTurn } from './useThumbnailTurn'
import { VideoThumbnail } from './VideoThumbnail'
import { FOCUS_RING } from '../focusRing'
import { useTemplateName } from '../useTemplateName'

interface Props {
  templateId: TrailRecapTemplateId;
  data: ShareRenderData;
  labels: ShareLabels;
  settings: TrailRecapSettings;
  title: string | null;
  /** Null until the canvas fonts are loaded. */
  fontsKey: string | null;
  /** The wall's scrolling element. */
  rootRef: RefObject<HTMLDivElement | null>;
  /** Undefined where picking a card opens it (phones), so there is no lasting selection. */
  selected?: boolean;
  onPick: (templateId: TrailRecapTemplateId) => void;
}

export function TemplateCard({ templateId, data, labels, settings, title, fontsKey, rootRef, selected, onPick }: Props) {
  const t = useTranslations('trail-recap.wall')
  const templateName = useTemplateName()
  const frameRef = useRef<HTMLSpanElement>(null)
  const turn = useThumbnailTurn(frameRef, rootRef)
  const { width, height } = getWallTemplateSize(templateId)
  const video = isVideoTemplateId(templateId)

  return (
    <UnstyledButton
      data-template-id={templateId}
      aria-pressed={selected}
      className={clsx('flex! min-w-0 flex-col gap-2 rounded-(--mantine-radius-md)', FOCUS_RING)}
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
          ? (video
            ? (
              <VideoThumbnail
                templateId={templateId}
                data={data}
                labels={labels}
                settings={settings}
                title={title}
                fontsKey={fontsKey}
              />
            )
            : (
              <ImageThumbnail
                templateId={templateId}
                data={data}
                labels={labels}
                color={settings.color}
                textColor={settings.textColor}
                title={title}
              />
            ))
          : <Skeleton className="size-full!" />}
        {video && (
          <span className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-black/70 text-white">
            <IconPlayerPlayFilled
              aria-hidden
              size={14}
            />
          </span>
        )}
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
      <span className="flex flex-col">
        <span className="text-sm leading-snug font-semibold">
          {templateName(templateId)}
        </span>
        <span className="text-xs text-(--mantine-color-dimmed)">{t(`kinds.${getTemplateKind(templateId)}`)}</span>
      </span>
    </UnstyledButton>
  )
}
