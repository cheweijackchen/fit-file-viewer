import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { SHARE_VIDEO_BITRATE } from '@/lib/shareVideo/encode'
import { FLYOVER_VIDEO_SIZE } from '@/lib/shareVideo/templates/flyover'

interface Props {
  durationMs: number;
  fps: number;
}

export function ExportSummary({ durationMs, fps }: Props) {
  const t = useTranslations('trail-story.export')
  const units = useTranslations('trail-story')
  const titleId = useId()
  const estimatedMegabytes = (SHARE_VIDEO_BITRATE * (durationMs / 1000)) / 8 / 1_000_000

  const items = [
    {
      label: t('summary.length'),
      value: units('seconds', { value: Math.round(durationMs / 1000) }),
    },
    {
      label: t('summary.size'),
      value: `${FLYOVER_VIDEO_SIZE.width} × ${FLYOVER_VIDEO_SIZE.height}`,
    },
    {
      label: t('summary.format'),
      value: `MP4 ・ ${fps} fps`,
    },
    {
      label: t('summary.estimate'),
      value: t('megabytes', { value: Math.round(estimatedMegabytes) }),
    },
  ]

  return (
    <div className="rounded-md border border-solid border-(--ts-border) bg-(--ts-inset) p-3">
      <div
        id={titleId}
        className="mb-2 text-[13px] font-semibold"
      >
        {t('summary.title')}
      </div>
      <dl
        aria-labelledby={titleId}
        className="m-0 grid grid-cols-2 gap-3"
      >
        {items.map(item => (
          <div
            key={item.label}
            className="flex min-w-0 flex-col gap-0.5"
          >
            <dt className="text-xs text-(--ts-muted)">{item.label}</dt>
            <dd className="m-0 font-mono text-base font-semibold">{item.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
