import type { ShareLabels } from '@/lib/shareImage/types'

// Copies of the en-US messages: what is drawn defaults to English whatever the interface language is, and the
// messages of another locale are not loaded on the page. `shareLabels.vitest.test.ts` keeps them in step.

/** `trail-story.labels` of en-US. */
export const TRAIL_STORY_ENGLISH_LABELS: Readonly<ShareLabels> = {
  distance: 'Distance',
  ascent: 'Ascent',
  time: 'Time',
  avgPace: 'Avg pace',
  avgSpeed: 'Avg speed',
  avgHeartRate: 'Avg HR',
  maxElevation: 'Max elevation',
  pace: 'Pace',
  speed: 'Speed',
  heartRate: 'Heart rate',
}

/** `fit-file-viewer.share.labels` of en-US. */
export const FIT_SHARE_ENGLISH_LABELS: Readonly<ShareLabels> = {
  distance: 'DISTANCE',
  ascent: 'ELEVATION GAIN',
  time: 'TIME',
  avgPace: 'AVG PACE',
  avgSpeed: 'AVG SPEED',
  avgHeartRate: 'AVG HEART RATE',
  maxElevation: 'MAX ELEVATION',
  pace: 'PACE',
  speed: 'SPEED',
  heartRate: 'HEART RATE',
}

interface Options {
  useInterfaceLanguage: boolean;
  interfaceLabels: Readonly<ShareLabels>;
  englishLabels: Readonly<ShareLabels>;
}

/** The words to draw on an image or video, in capitals: English unless the user asked for the interface language. */
export function resolveDrawnLabels({ useInterfaceLanguage, interfaceLabels, englishLabels }: Options): ShareLabels {
  const labels = useInterfaceLanguage ? interfaceLabels : englishLabels
  return Object.fromEntries(Object.entries(labels).map(([key, label]) => [key, label.toUpperCase()])) as Record<keyof ShareLabels, string>
}
