'use client'

import { Center, Loader } from '@mantine/core'
import dynamic from 'next/dynamic'

/** The whole page needs the browser (canvas, WebGL, WebCodecs), so it is never rendered on the server. */
const TrailStoryApp = dynamic(
  () => import('./TrailStoryApp').then(mod => mod.TrailStoryApp),
  {
    ssr: false,
    loading: () => (
      <Center h="100dvh">
        <Loader />
      </Center>
    ),
  },
)

export function TrailStoryLoader() {
  return <TrailStoryApp />
}
