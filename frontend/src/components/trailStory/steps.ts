import {
  IconClock,
  IconDownload,
  IconLayoutBottombar,
  IconMap,
  IconPhoto,
  IconRoute,
  IconVideo,
  type Icon,
} from '@tabler/icons-react'
import type { TrailStoryStep } from '@/store/trailStory/trailStorySlice'

export const STEP_ICONS: Record<TrailStoryStep, Icon> = {
  route: IconRoute,
  time: IconClock,
  style: IconLayoutBottombar,
  map: IconMap,
  camera: IconVideo,
  media: IconPhoto,
  export: IconDownload,
}
