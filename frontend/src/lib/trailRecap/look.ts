import type { ShareBackgroundPhoto } from '../shareImage/types'
import type { VideoBackground, VideoBackgroundKind } from '../shareVideo/types'

interface Backgrounds {
  imageBackground: 'transparent' | 'photo';
  videoBackground: VideoBackgroundKind;
}

/**
 * The settings as they can be drawn. The photo lives only as long as the page, the choice of it longer (in the store),
 * so without a photo the backgrounds fall back to the first option.
 */
export function withAvailableBackgrounds<T extends Backgrounds>(settings: T, hasPhoto: boolean): T {
  if (hasPhoto || (settings.imageBackground !== 'photo' && settings.videoBackground !== 'image')) {
    return settings
  }
  return {
    ...settings,
    imageBackground: 'transparent',
    videoBackground: settings.videoBackground === 'image' ? 'light' : settings.videoBackground,
  }
}

export function resolveVideoBackground(kind: VideoBackgroundKind, photo: ShareBackgroundPhoto | null): VideoBackground {
  if (kind !== 'image') {
    return { kind }
  }
  return photo
    ? {
      kind,
      ...photo,
    }
    : { kind: 'light' }
}

/** The title to draw; null = none. */
export function resolveTitle({ showTitle, titleText }: { showTitle: boolean; titleText: string; }): string | null {
  return (showTitle && titleText.trim()) || null
}
