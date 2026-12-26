import { MantineProvider } from '@mantine/core'
import { act, cleanup, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ComponentProps, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { loadShareFonts } from '@/lib/shareImage/resolveStyle'
import type * as ResolveStyle from '@/lib/shareImage/resolveStyle'
import type { ShareLabels } from '@/lib/shareImage/types'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import { VideoShareEditor } from './VideoShareEditor'
import messages from '../../../../../messages/en-US.json'

// Only the export bar matters here.
vi.mock('../ShareEditorLayout', () => ({ ShareEditorLayout: ({ actions }: { actions: ReactNode; }) => actions }))
vi.mock('../../useVideoRenderers', () => {
  const renderers = { routeOnly: { durationMs: 1000 } }
  return {
    useVideoRenderers: ({ fontsKey }: { fontsKey: string | null; }) => ({
      renderers: fontsKey === null ? null : renderers,
      statsBounds: null,
    }),
  }
})
vi.mock('@/lib/shareImage/resolveStyle', async importOriginal => ({
  ...await importOriginal<typeof ResolveStyle>(),
  loadShareFonts: vi.fn(),
}))

type Props = ComponentProps<typeof VideoShareEditor>

const route = createDemoTrailRoute('demo')

function element(title: string | null, liveTitle: string | null) {
  const props = {
    data: route.data,
    labels: {} as ShareLabels,
    drawnLabels: {} as ShareLabels,
    settings: {
      title,
      liveTitle,
      color: {
        kind: 'preset',
        id: 'brand',
      },
      textColor: 'white',
      videoBackground: 'light',
    } as Props['settings'],
    modeToggle: null,
    backgroundImage: { photo: null } as Props['backgroundImage'],
    templateIds: ['routeOnly'],
    template: VIDEO_TEMPLATES.routeOnly,
    onTemplateChange: () => {},
  } satisfies Props
  return (
    <NextIntlClientProvider
      locale="en-US"
      messages={messages}
    >
      <MantineProvider>
        <VideoShareEditor {...props} />
      </MantineProvider>
    </NextIntlClientProvider>
  )
}

const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 0)))
const createButton = () => screen.getByRole<HTMLButtonElement>('button', { name: messages['fit-file-viewer'].share.video.create })

describe('VideoShareEditor', () => {
  beforeEach(() => {
    vi.mocked(loadShareFonts).mockResolvedValue(undefined)
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('does not start a video while the typed title or its fonts are on their way', async () => {
    const view = render(element(null, null))
    await settle()
    expect(createButton().disabled).toBe(false)

    view.rerender(element(null, '新標題'))
    expect(createButton().disabled).toBe(true)

    let finish = () => {}
    vi.mocked(loadShareFonts).mockImplementation(() => new Promise<void>((resolve) => {
      finish = resolve
    }))
    view.rerender(element('新標題', '新標題'))
    expect(createButton().disabled).toBe(true)

    finish()
    await settle()
    expect(createButton().disabled).toBe(false)
  })
})
