import { IconFileAnalytics, IconMap, IconMountain, IconPhotoShare, IconRoute, IconVideo } from '@tabler/icons-react'

// Shared by the desktop header and the mobile drawer; array order is display order.
export const TOOL_GROUPS = [
  {
    key: 'plan',
    tools: [
      {
        key: 'hikingTrailPlanner',
        href: '/hiking-trail-planner',
        icon: IconRoute,
      },
      {
        key: 'trailMap',
        href: '/map',
        icon: IconMap,
      },
    ],
  },
  {
    key: 'track',
    tools: [
      {
        key: 'fitFileViewer',
        href: '/fit-file-viewer',
        icon: IconFileAnalytics,
      },
      {
        key: 'peaksTracker',
        href: '/peaks',
        icon: IconMountain,
      },
    ],
  },
  {
    key: 'share',
    tools: [
      {
        key: 'trailStory',
        href: '/trail-story',
        icon: IconVideo,
      },
      {
        key: 'trailRecap',
        href: '/trail-recap',
        icon: IconPhotoShare,
      },
    ],
  },
] as const

export type ToolGroup = typeof TOOL_GROUPS[number]
export type Tool = ToolGroup['tools'][number]
