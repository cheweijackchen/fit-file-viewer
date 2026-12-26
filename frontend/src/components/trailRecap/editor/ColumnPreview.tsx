import type { ReactNode } from 'react'
import { getWallTemplateSize, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { PreviewBox } from './PreviewBox'

interface Props {
  templateId: TrailRecapTemplateId;
  children: ReactNode;
}

/**
 * The picture in the desktop column: as wide as its container (or `--preview-max`), smaller when the height does not
 * allow it. Its parent is an inline-size container and a flex column.
 */
export function ColumnPreview({ templateId, children }: Props) {
  const size = getWallTemplateSize(templateId)

  return (
    <div
      className="min-h-40 w-full"
      style={{ flex: `0 1 calc(min(100cqw, var(--preview-max)) * ${size.height / size.width})` }}
    >
      <PreviewBox
        size={size}
        maxWidth="var(--preview-max)"
      >
        {children}
      </PreviewBox>
    </div>
  )
}
