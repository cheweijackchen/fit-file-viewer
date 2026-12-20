'use client'

import { notifications } from '@mantine/notifications'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { clampBackgroundTransform, DEFAULT_BACKGROUND_TRANSFORM } from '@/lib/shareVideo/background'
import { panBackgroundTransform, previewDeltaToFrame, zoomBackgroundTransformAt } from '@/lib/shareVideo/backgroundPan'
import type { BackgroundTransform, PreviewPoint, PreviewSize } from '@/lib/shareVideo/types'

/** Long side of the stored bitmap; larger photos are downscaled to save memory. */
export const MAX_BACKGROUND_IMAGE_SIDE = 2160

interface Loaded {
  bitmap: ImageBitmap;
  width: number;
  height: number;
  transform: BackgroundTransform;
}

async function decodeImage(file: File): Promise<ImageBitmap> {
  const original = await createImageBitmap(file)
  const longSide = Math.max(original.width, original.height)
  if (longSide <= MAX_BACKGROUND_IMAGE_SIDE) {
    return original
  }
  const ratio = MAX_BACKGROUND_IMAGE_SIDE / longSide
  try {
    return await createImageBitmap(original, {
      resizeWidth: Math.round(original.width * ratio),
      resizeHeight: Math.round(original.height * ratio),
      resizeQuality: 'high',
    })
  } finally {
    original.close()
  }
}

/** The user's background photo as an ImageBitmap plus its pan/zoom transform (always clamped to cover the frame). */
export function useBackgroundImage(frame: { width: number; height: number; }) {
  const t = useTranslations('fit-file-viewer.share')
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loading, setLoading] = useState(false)
  const bitmapRef = useRef<ImageBitmap | null>(null)
  const requestRef = useRef(0)
  const errorMessage = t('video.errors.imageFailed')

  useEffect(() => () => {
    requestRef.current++
    bitmapRef.current?.close()
    bitmapRef.current = null
  }, [])

  const loadFile = useCallback(async (file: File) => {
    const request = ++requestRef.current
    setLoading(true)
    try {
      const bitmap = await decodeImage(file)
      if (request !== requestRef.current) {
        bitmap.close()
        return
      }
      bitmapRef.current?.close()
      bitmapRef.current = bitmap
      setLoaded({
        bitmap,
        width: bitmap.width,
        height: bitmap.height,
        transform: clampBackgroundTransform(bitmap.width, bitmap.height, frame.width, frame.height, DEFAULT_BACKGROUND_TRANSFORM),
      })
    } catch (error) {
      if (request === requestRef.current) {
        console.error(error)
        notifications.show({
          message: errorMessage,
          color: 'red' 
        })
      }
    } finally {
      if (request === requestRef.current) {
        setLoading(false)
      }
    }
  }, [frame.width, frame.height, errorMessage])

  const setZoom = useCallback((zoom: number) => {
    setLoaded(current => current && {
      ...current,
      transform: clampBackgroundTransform(current.width, current.height, frame.width, frame.height, {
        ...current.transform,
        zoom 
      }),
    })
  }, [frame.width, frame.height])

  /** Pans by a pointer delta measured in preview pixels. */
  const pan = useCallback((deltaX: number, deltaY: number, previewSize: PreviewSize) => {
    const dx = previewDeltaToFrame(deltaX, previewSize.width, frame.width)
    const dy = previewDeltaToFrame(deltaY, previewSize.height, frame.height)
    setLoaded(current => current && {
      ...current,
      transform: panBackgroundTransform(current.width, current.height, frame.width, frame.height, current.transform, dx, dy),
    })
  }, [frame.width, frame.height])

  /** Zooms by `scale` around an anchor measured in preview pixels (relative to the preview's top-left). */
  const zoomAt = useCallback((scale: number, anchor: PreviewPoint, previewSize: PreviewSize) => {
    const ax = previewDeltaToFrame(anchor.x, previewSize.width, frame.width)
    const ay = previewDeltaToFrame(anchor.y, previewSize.height, frame.height)
    setLoaded(current => current && {
      ...current,
      transform: zoomBackgroundTransformAt(current.width, current.height, frame.width, frame.height, current.transform, current.transform.zoom * scale, ax, ay),
    })
  }, [frame.width, frame.height])

  const resetTransform = useCallback(() => {
    setLoaded(current => current && {
      ...current,
      transform: clampBackgroundTransform(current.width, current.height, frame.width, frame.height, DEFAULT_BACKGROUND_TRANSFORM),
    })
  }, [frame.width, frame.height])

  return {
    image: loaded,
    loading,
    loadFile,
    setZoom,
    pan,
    zoomAt,
    resetTransform 
  }
}
