'use client'

import { Button, Title } from '@mantine/core'
import { IconChevronLeft } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { FOCUS_RING } from './focusRing'
import { useTemplateName } from './useTemplateName'

interface Props {
  templateId: TrailRecapTemplateId;
  onBack: () => void;
}

/** Stand-in for the phone preview of one template. It covers the wall, which keeps its scroll position. */
export function PreviewStage({ templateId, onBack }: Props) {
  const t = useTranslations('trail-recap.preview')
  const templateName = useTemplateName()
  const backRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    backRef.current?.focus()
  }, [])

  return (
    <section className="absolute inset-0 z-10 flex flex-col items-center gap-4 overflow-y-auto bg-(--mantine-color-body) p-4">
      <Button
        ref={backRef}
        variant="default"
        className={`h-11! self-start ${FOCUS_RING}`}
        leftSection={(
          <IconChevronLeft
            aria-hidden
            size={18}
          />
        )}
        onClick={onBack}
      >
        {t('back')}
      </Button>
      <Title
        order={2}
        className="text-lg!"
      >
        {templateName(templateId)}
      </Title>
    </section>
  )
}
