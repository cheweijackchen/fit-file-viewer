'use client'

import { IconAdjustmentsHorizontal, IconCopy, IconDownload, IconShare } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { ActionButton } from './ActionButton'
import type { ImageOutput } from './useImageOutput'

const ICON_SIZE = 18

interface Props {
  output: ImageOutput;
  /** Opens the settings; absent = the layout has its own button (desktop). */
  onAdjust?: () => void;
}

/** Download, share or copy the image. */
export function ImageActions({ output, onAdjust }: Props) {
  const t = useTranslations('trail-recap.preview')
  const tShare = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex w-full flex-wrap gap-2">
      {onAdjust && (
        <ActionButton
          opensAdjust
          icon={<IconAdjustmentsHorizontal size={ICON_SIZE} />}
          onClick={onAdjust}
        >
          {t('adjust')}
        </ActionButton>
      )}
      <ActionButton
        primary
        icon={<IconDownload size={ICON_SIZE} />}
        loading={output.preparing}
        onClick={output.download}
      >
        {tShare('download')}
      </ActionButton>
      {output.canShare && (
        <ActionButton
          icon={<IconShare size={ICON_SIZE} />}
          loading={output.preparing}
          onClick={output.share}
        >
          {tShare('systemShare')}
        </ActionButton>
      )}
      {output.canCopy && (
        <ActionButton
          icon={<IconCopy size={ICON_SIZE} />}
          loading={output.preparing}
          onClick={output.copy}
        >
          {tShare('copy')}
        </ActionButton>
      )}
    </div>
  )
}
