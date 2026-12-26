'use client'

import { notifications } from '@mantine/notifications'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { isPhotoTooLarge, MAX_PHOTO_BYTES } from '@/lib/shareImage/imageSize'
import type { ShareBackgroundPhoto } from '@/lib/shareImage/types'
import { clampBackgroundTransform, DEFAULT_BACKGROUND_TRANSFORM } from '@/lib/shareVideo/background'
import { clampBlur, releaseBlurredImages } from '@/lib/shareVideo/backgroundBlur'
import { panBackgroundTransform, previewDeltaToFrame, zoomBackgroundTransformAt } from '@/lib/shareVideo/backgroundPan'
import type { PreviewPoint, PreviewSize } from '@/lib/shareVideo/types'

/** Long side of the stored bitmap; larger photos are downscaled to save memory. */
export const MAX_BACKGROUND_IMAGE_SIDE = 2160

/** Size (template units) of the frame the user is adjusting the photo in. */
export interface PhotoFrame {
  width: number;
  height: number;
}

export interface BackgroundPhoto extends ShareBackgroundPhoto {
  image: ImageBitmap;
  blur: number;
  /** File name of the photo. */
  name: string;
}

/** Refuses, before decoding, a photo that would take too much memory. */
async function checkPhotoLimits(file: File): Promise<void> {
  if (file.size > MAX_PHOTO_BYTES || isPhotoTooLarge(new Uint8Array(await file.arrayBuffer()))) {
    throw new Error('Background photo is too large')
  }
}

async function decodeImage(file: File): Promise<ImageBitmap> {
  await checkPhotoLimits(file)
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

/** The stored placement as it looks in `frame`: a frame of another shape may allow less panning. */
function clampTo(photo: BackgroundPhoto, frame: PhotoFrame, transform = photo.transform) {
  return clampBackgroundTransform(photo.imageWidth, photo.imageHeight, frame.width, frame.height, transform)
}

/**
 * The user's background photo with its pan / zoom / blur. One photo can be shown in frames of different shapes:
 * drawing clamps the placement to each frame, and every adjustment starts from what the given frame shows.
 */
export function useBackgroundImage() {
  const t = useTranslations('fit-file-viewer.share')
  const [photo, setPhoto] = useState<BackgroundPhoto | null>(null)
  const [loading, setLoading] = useState(false)
  const requestRef = useRef(0)
  const errorMessage = t('video.errors.imageFailed')
  const bitmap = photo?.image

  useEffect(() => () => {
    requestRef.current++
  }, [])

  // Runs after the renderers using the old bitmap are cleaned up, both on replace and on unmount.
  useEffect(() => () => {
    if (bitmap) {
      releaseBlurredImages(bitmap)
      bitmap.close()
    }
  }, [bitmap])

  /** Resolves true once the file is the current photo. */
  const loadFile = useCallback(async (file: File): Promise<boolean> => {
    const request = ++requestRef.current
    setLoading(true)
    try {
      const image = await decodeImage(file)
      if (request !== requestRef.current) {
        image.close()
        return false
      }
      setPhoto(previous => ({
        image,
        imageWidth: image.width,
        imageHeight: image.height,
        name: file.name,
        transform: DEFAULT_BACKGROUND_TRANSFORM,
        blur: previous?.blur ?? 0,
      }))
      return true
    } catch (error) {
      if (request === requestRef.current) {
        console.error(error)
        notifications.show({
          message: errorMessage,
          color: 'red'
        })
      }
      return false
    } finally {
      if (request === requestRef.current) {
        setLoading(false)
      }
    }
  }, [errorMessage])

  const setZoom = useCallback((zoom: number, frame: PhotoFrame) => {
    setPhoto(current => current && {
      ...current,
      transform: clampTo(current, frame, {
        ...current.transform,
        zoom
      }),
    })
  }, [])

  const setBlur = useCallback((blur: number) => {
    setPhoto(current => current && {
      ...current,
      blur: clampBlur(blur)
    })
  }, [])

  /** Pans by a pointer delta measured in preview pixels. */
  const pan = useCallback((deltaX: number, deltaY: number, previewSize: PreviewSize, frame: PhotoFrame) => {
    const dx = previewDeltaToFrame(deltaX, previewSize.width, frame.width)
    const dy = previewDeltaToFrame(deltaY, previewSize.height, frame.height)
    setPhoto(current => current && {
      ...current,
      transform: panBackgroundTransform(current.imageWidth, current.imageHeight, frame.width, frame.height, clampTo(current, frame), dx, dy),
    })
  }, [])

  /** Zooms by `scale` around an anchor measured in preview pixels (relative to the preview's top-left). */
  const zoomAt = useCallback((scale: number, anchor: PreviewPoint, previewSize: PreviewSize, frame: PhotoFrame) => {
    const ax = previewDeltaToFrame(anchor.x, previewSize.width, frame.width)
    const ay = previewDeltaToFrame(anchor.y, previewSize.height, frame.height)
    setPhoto(current => current && {
      ...current,
      transform: zoomBackgroundTransformAt(current.imageWidth, current.imageHeight, frame.width, frame.height, clampTo(current, frame), current.transform.zoom * scale, ax, ay),
    })
  }, [])

  /** Back to the initial placement, sharp. */
  const reset = useCallback(() => {
    setPhoto(current => current && {
      ...current,
      transform: DEFAULT_BACKGROUND_TRANSFORM,
      blur: 0,
    })
  }, [])

  return {
    photo,
    loading,
    loadFile,
    setZoom,
    setBlur,
    pan,
    zoomAt,
    reset
  }
}

export type BackgroundImageState = ReturnType<typeof useBackgroundImage>
