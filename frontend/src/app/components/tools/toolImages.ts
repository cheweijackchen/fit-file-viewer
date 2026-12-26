import type { StaticImageData } from 'next/image'
import fitFileViewer from '@/assets/tools/fit-file-viewer.webp'
import hikingTrailPlanner from '@/assets/tools/hiking-trail-planner.webp'
import peaksTracker from '@/assets/tools/peaks-tracker.webp'
import trailMap from '@/assets/tools/trail-map.webp'
import trailRecap from '@/assets/tools/trail-recap.webp'
import trailStory from '@/assets/tools/trail-story.webp'
import type { Tool } from '../toolGroups'

// A tool appears on /tools once it has an image here and copy under `tools.items`.
export const TOOL_IMAGES: Partial<Record<Tool['key'], StaticImageData>> = {
  hikingTrailPlanner,
  trailMap,
  fitFileViewer,
  peaksTracker,
  trailStory,
  trailRecap,
}
