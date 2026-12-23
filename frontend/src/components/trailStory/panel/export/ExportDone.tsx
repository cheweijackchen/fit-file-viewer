'use client'

import { Button } from '@mantine/core'
import { IconMovie } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { canShareFileType } from '@/lib/shareImage/canShareFileType'

const REVOKE_URL_DELAY_MS = 60_000

interface Props {
  file: File;
  durationMs: number;
  onAdjust: () => void;
}

export function ExportDone({ file, durationMs, onAdjust }: Props) {
  const t = useTranslations('trail-story.export')
  const units = useTranslations('trail-story')
  const [shareFailed, setShareFailed] = useState(false)
  const [canShare] = useState(() => canShareFileType(navigator, file.type))

  function handleDownload() {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.download = file.name
    link.href = url
    link.click()
    // Revoked late so slow browsers can finish reading it.
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_DELAY_MS)
  }

  async function handleShare() {
    setShareFailed(false)
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        console.error(error)
        setShareFailed(true)
      }
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3 rounded-md border border-solid border-(--ts-border) p-3">
        <IconMovie
          aria-hidden
          size={40}
          stroke={1.4}
          className="shrink-0"
        />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="font-bold break-words">{file.name}</span>
          <span className="font-mono text-xs text-(--ts-muted)">
            {`${units('seconds', { value: Math.round(durationMs / 1000) })} ・ ${t('megabytes', { value: (file.size / 1_000_000).toFixed(1) })}`}
          </span>
        </span>
      </div>
      <div className="flex gap-2">
        <Button
          data-export-focus
          autoContrast
          size="md"
          className="h-13! flex-1"
          onClick={handleDownload}
        >
          {t('download')}
        </Button>
        {canShare && (
          <Button
            variant="default"
            size="md"
            className="h-13! flex-1"
            onClick={handleShare}
          >
            {t('share')}
          </Button>
        )}
      </div>
      {shareFailed && <div className="text-[13px] text-(--mantine-color-error)">{t('shareFailed')}</div>}
      <Button
        variant="subtle"
        color="bright"
        onClick={onAdjust}
      >
        {t('again')}
      </Button>
    </div>
  )
}
