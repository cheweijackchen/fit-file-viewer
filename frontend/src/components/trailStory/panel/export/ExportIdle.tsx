'use client'

import { Button, NativeSelect } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { FLYOVER_VIDEO_SIZE } from '@/lib/shareVideo/templates/flyover'
import { Field } from '../Field'
import type { ExportStepProps } from './ExportStep'

export function ExportIdle({
  support, supports60, hasRoute, ready, durationMs, fps, onFpsChange, onStart, onGoToRoute,
}: ExportStepProps) {
  const t = useTranslations('trail-story.export')
  const units = useTranslations('trail-story')
  const size = `${FLYOVER_VIDEO_SIZE.width} × ${FLYOVER_VIDEO_SIZE.height}`

  return (
    <div className="flex flex-col gap-6">
      <Field label={t('ratio')}>
        <div className="flex items-center gap-3 rounded-md bg-(--ts-inset) p-3">
          <span
            aria-hidden
            className="h-10 w-6 rounded-xs border-2 border-solid border-current"
          />
          <span className="font-mono text-[13px] font-medium">9:16</span>
        </div>
      </Field>
      <Field label={t('quality')}>
        <div className="rounded-md bg-(--ts-inset) p-3 font-mono text-[13px] font-medium">1080p</div>
      </Field>
      <div className="flex flex-col gap-2">
        <NativeSelect
          label={t('fps')}
          value={String(fps)}
          data={[
            {
              value: '30',
              label: '30 fps',
            },
            {
              value: '60',
              label: '60 fps',
              disabled: supports60 === false,
            },
          ]}
          onChange={event => onFpsChange(event.currentTarget.value === '60' ? 60 : 30)}
        />
        {supports60 === false && <div className="text-xs text-(--ts-muted)">{t('only30')}</div>}
      </div>
      <div className="font-mono text-[13px] text-(--ts-muted)">
        {`MP4 ・ ${units('seconds', { value: Math.round(durationMs / 1000) })} ・ ${size}`}
      </div>

      <div className="flex flex-col gap-2">
        <Button
          data-export-focus
          autoContrast
          size="md"
          className="h-13! shrink-0"
          loading={hasRoute && (!ready || support === 'checking')}
          disabled={!hasRoute || support === 'fps-unsupported'}
          onClick={onStart}
        >
          {t('start')}
        </Button>
        {!hasRoute && (
          <>
            <div className="text-[13px] text-(--ts-muted)">{t('noRoute')}</div>
            <Button
              variant="default"
              size="md"
              className="h-13! shrink-0"
              onClick={onGoToRoute}
            >
              {t('goToRoute')}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
