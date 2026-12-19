'use client'

import { notifications } from '@mantine/notifications'
import { useTranslations } from 'next-intl'
import { useCallback, useRef, useState } from 'react'
import { canShareFileType } from '@/lib/shareImage/canShareFileType'
import { sanitizeFileName } from '@/lib/shareImage/sanitizeFileName'

// Long enough for slow mobile browsers to finish handling the download.
const REVOKE_URL_DELAY_MS = 40_000

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('canvas.toBlob returned null'))),
      'image/png',
    )
  })
}

/**
 * The PNG is pre-generated after every draw (`prepare`) so the share click handler can call
 * `navigator.share` synchronously and keep the user activation (required by iOS Safari).
 * For `video/mp4` the caller commits the encoded file with `setFile` instead; copying is PNG-only.
 */
export function useShareExport(activityName: string, mimeType = 'image/png') {
  const t = useTranslations('fit-file-viewer.share')
  // The dialog body only mounts on the client after opening, so reading `navigator` here is safe.
  const [canShare] = useState(() => (
    typeof navigator !== 'undefined' && canShareFileType(navigator, mimeType)
  ))
  const fileRef = useRef<File | null>(null)
  const [canCopy] = useState(() => (
    mimeType === 'image/png' &&
    typeof navigator !== 'undefined' &&
    typeof ClipboardItem !== 'undefined' &&
    !!navigator.clipboard?.write
  ))
  const baseName = sanitizeFileName(activityName)

  /** Encodes the canvas to a PNG File. The caller commits it with `setFile` once it is still current. */
  const createFile = useCallback(async (canvas: HTMLCanvasElement) => {
    const blob = await toBlob(canvas)
    const suffix = canvas.width > canvas.height ? '-landscape' : ''
    return new File([blob], `${baseName}-share${suffix}.png`, { type: 'image/png' })
  }, [baseName])

  const setFile = useCallback((file: File | null) => {
    fileRef.current = file
  }, [])

  function showError(title: string, message: string, error: unknown) {
    console.error(error)
    notifications.show({
      title,
      message,
      color: 'red' 
    })
  }

  function handleDownload() {
    const file = fileRef.current
    if (!file) {
      return
    }
    try {
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.download = file.name
      link.href = url
      link.click()
      // Not revoked on unmount on purpose: the timer lets slow browsers finish the download.
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_DELAY_MS)
    } catch (error) {
      showError(t('errors.downloadFailed'), t('errors.exportFailed'), error)
    }
  }

  // Clipboard write is started synchronously inside the click (Safari requires user activation).
  function handleCopy() {
    const file = fileRef.current
    if (!file) {
      return
    }
    navigator.clipboard
      .write([new ClipboardItem({ 'image/png': file })])
      .then(() => {
        notifications.show({
          message: t('copied'),
          color: 'green' 
        })
      })
      .catch((error: unknown) => {
        showError(t('errors.copyFailed'), t('errors.copyFailedMessage'), error)
      })
  }

  // Deliberately not async before `navigator.share`: keeps the click's user activation.
  function handleShare() {
    const file = fileRef.current
    if (!file) {
      return
    }
    if (!navigator.canShare?.({ files: [file] })) {
      showError(t('errors.shareFailed'), t('errors.shareFailedMessage'), new Error('navigator.canShare rejected the file'))
      return
    }
    navigator.share({ files: [file] }).catch((error: unknown) => {
      // User dismissing the share sheet is not an error.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        showError(t('errors.shareFailed'), t('errors.shareFailedMessage'), error)
      }
    })
  }

  return {
    canShare,
    canCopy,
    createFile,
    setFile,
    handleDownload,
    handleShare,
    handleCopy 
  }
}
