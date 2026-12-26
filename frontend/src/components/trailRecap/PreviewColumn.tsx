'use client'

import { Title } from '@mantine/core'
import type { TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { useTemplateName } from './useTemplateName'

interface Props {
  templateId: TrailRecapTemplateId;
}

/** Stand-in for the desktop side column (preview and actions of the selected template). */
export function PreviewColumn({ templateId }: Props) {
  const templateName = useTemplateName()

  return (
    <aside className="min-h-0 overflow-y-auto border-l border-(--mantine-color-default-border) p-6 text-center">
      <Title
        order={2}
        aria-live="polite"
        className="text-base!"
      >
        {templateName(templateId)}
      </Title>
    </aside>
  )
}
