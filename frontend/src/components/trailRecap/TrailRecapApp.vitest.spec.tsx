import { MantineProvider } from '@mantine/core'
import type * as MantineHooks from '@mantine/hooks'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { type ReactNode, useMemo } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { loadShareFonts } from '@/lib/shareImage/resolveStyle'
import type * as ResolveStyle from '@/lib/shareImage/resolveStyle'
import type * as Encode from '@/lib/shareVideo/encode'
import { useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { TrailRecapApp } from './TrailRecapApp'
import enUS from '../../../messages/en-US.json'
import zhTW from '../../../messages/zh-TW.json'

const view = vi.hoisted(() => ({ sideBySide: false }))
const TRAIL_STORY_LINK = 'to Trail Story'

vi.mock('@mantine/hooks', async importOriginal => ({
  ...await importOriginal<typeof MantineHooks>(),
  useMediaQuery: () => view.sideBySide,
}))
vi.mock('@/i18n/navigation', () => ({
  Link: () => null,
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/trail-recap',
}))
vi.mock('@/app/components/AppHeader', () => ({ AppHeader: () => null }))
vi.mock('@/components/trailStory/LeaveConfirmModal', () => ({ LeaveConfirmModal: () => null }))
vi.mock('./wall/TemplateWall', () => ({
  TemplateWall: ({ onPick }: { onPick: (id: 'routeOnly') => void; }) => (
    <button
      type="button"
      data-template-id="routeOnly"
      onClick={() => onPick('routeOnly')}
    >pick</button>
  ),
}))
vi.mock('./editor/LiveVideo', () => ({ LiveVideo: () => null }))
vi.mock('./editor/TemplatePager', () => ({ TemplatePager: () => null }))
vi.mock('./editor/Playbar', () => ({ Playbar: () => null }))
vi.mock('./editor/VideoSettings', () => ({ VideoSettings: ({ cameraFooter }: { cameraFooter?: ReactNode; }) => <>{cameraFooter}</> }))
vi.mock('./editor/TrailStoryLink', () => ({ TrailStoryLink: () => <button type="button">{TRAIL_STORY_LINK}</button> }))
vi.mock('./useTemplateRenderer', () => ({
  useTemplateRenderer: ({ templateId, title, fontsKey, labels }: Record<string, unknown>) => {
    // A new object for whatever would rebuild the real renderer.
    const inputs = JSON.stringify([templateId, title, fontsKey, labels])
    const renderer = useMemo(
      () => (templateId && fontsKey !== null
        ? {
          durationMs: 1000,
          inputs,
        }
        : null),
      [templateId, fontsKey, inputs],
    )
    return {
      renderer,
      statsBounds: null,
      durationMs: 1000,
    }
  },
}))
vi.mock('@/lib/shareImage/resolveStyle', async importOriginal => ({
  ...await importOriginal<typeof ResolveStyle>(),
  loadShareFonts: vi.fn(),
}))
vi.mock('@/lib/shareVideo/encode', async importOriginal => ({
  ...await importOriginal<typeof Encode>(),
  checkShareVideoCapability: () => Promise.resolve('supported'),
  encodeShareVideo: () => Promise.resolve(new Blob(['video'])),
}))

let locale: 'en-US' | 'zh-TW'
let preview: typeof enUS['trail-recap']['preview']

/** Lets jsdom deliver queued history traversals and lets promises settle. */
async function settle(run: () => void = () => undefined, ms = 40) {
  await act(async () => {
    run()
    await new Promise(resolve => setTimeout(resolve, ms))
  })
}

const click = (element: HTMLElement) => settle(() => {
  element.focus()
  fireEvent.click(element)
})
const back = () => settle(() => window.history.back())
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const queryButton = (name: string) => screen.queryByRole('button', { name })
const onStep = () => window.history.state?.trailRecapStep === true

async function renderApp() {
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === 'en-US' ? enUS : zhTW}
    >
      <MantineProvider>
        <TrailRecapApp />
      </MantineProvider>
    </NextIntlClientProvider>,
  )
  await settle()
}

async function openPreview() {
  await renderApp()
  await click(button('pick'))
}

describe('TrailRecapApp', () => {
  beforeEach(() => {
    view.sideBySide = false
    locale = 'en-US'
    preview = enUS['trail-recap'].preview
    vi.mocked(loadShareFonts).mockResolvedValue(undefined)
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    })
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }))
    Element.prototype.scrollIntoView = vi.fn()
    window.history.pushState({ base: true }, '')
    useTrailRecapStore.getState().actions.setRoute(createDemoTrailRoute('demo'))
    useTrailRecapStore.getState().actions.selectTemplate('routeOnly')
  })

  afterEach(async () => {
    cleanup()
    await settle()
    useTrailRecapStore.getState().actions.removeRoute()
    vi.unstubAllGlobals()
  })

  describe('the browser Back on phones', () => {
    it('goes from the settings to the preview, then to the wall', async () => {
      await openPreview()
      const length = window.history.length
      await click(button(preview.adjust))
      await back()
      expect(queryButton(preview.done)).toBeNull()
      expect(useTrailRecapStore.getState().stage).toBe('preview')
      expect(onStep()).toBe(true)
      expect(window.history.length).toBe(length)
      await back()
      expect(useTrailRecapStore.getState().stage).toBe('gallery')
      expect(window.history.state).toEqual({ base: true })
    })

    it('goes from the finished video to the preview, as the button on the page does', async () => {
      await openPreview()
      await click(button(preview.make))
      expect(queryButton(preview.backToPreview)).not.toBeNull()
      await back()
      expect(useTrailRecapStore.getState().stage).toBe('preview')
      expect(queryButton(preview.make)).not.toBeNull()
      expect(queryButton(preview.backToPreview)).toBeNull()
      expect(onStep()).toBe(true)
      await back()
      expect(useTrailRecapStore.getState().stage).toBe('gallery')
      expect(window.history.state).toEqual({ base: true })
    })
  })

  describe('the focus after the settings', () => {
    it.each([['phones', false], ['desktops', true]])('returns to "Adjust" on %s', async (_, sideBySide) => {
      view.sideBySide = sideBySide
      await renderApp()
      if (!sideBySide) {
        await click(button('pick'))
      }
      await click(button(preview.adjust))
      await click(button(preview.done))
      expect(document.activeElement).toBe(button(preview.adjust))
    })

    it('returns there too when the browser Back closed them', async () => {
      await openPreview()
      await click(button(preview.adjust))
      await back()
      expect(document.activeElement).toBe(button(preview.adjust))
    })
  })

  describe('the settings button on desktops', () => {
    it('stays once the video is made, with no other way back', async () => {
      view.sideBySide = true
      await renderApp()
      await click(button(preview.make))
      expect(queryButton(enUS['fit-file-viewer'].share.video.download)).not.toBeNull()
      expect(screen.getAllByRole('button', { name: preview.adjust })).toHaveLength(1)
      expect(queryButton('Adjust again')).toBeNull()
      expect(queryButton(preview.finish)).toBeNull()
      await click(button(preview.adjust))
      await click(button(preview.done))
      expect(document.activeElement).toBe(button(preview.adjust))
    })
  })

  describe('the way to Trail Story', () => {
    it.each([['phones', false], ['desktops', true]])('shows only among the settings on %s', async (_, sideBySide) => {
      view.sideBySide = sideBySide
      useTrailRecapStore.getState().actions.selectTemplate('flyover')
      await renderApp()
      if (!sideBySide) {
        await click(button('pick'))
        useTrailRecapStore.getState().actions.selectTemplate('flyover')
        await settle()
      }
      expect(queryButton(TRAIL_STORY_LINK)).toBeNull()
      await click(button(preview.adjust))
      expect(queryButton(TRAIL_STORY_LINK)).not.toBeNull()
      await click(button(preview.done))
      expect(queryButton(TRAIL_STORY_LINK)).toBeNull()
    })
  })

  describe('making a video', () => {
    function holdFonts() {
      let resolveLoad = () => {}
      let rejectLoad = () => {}
      vi.mocked(loadShareFonts).mockImplementation(() => new Promise<void>((resolve, reject) => {
        resolveLoad = resolve
        rejectLoad = () => reject(new Error('no font'))
      }))
      return {
        resolve: () => settle(() => resolveLoad()),
        reject: () => settle(() => rejectLoad()),
      }
    }

    async function expectWaitFor(change: () => void) {
      await openPreview()
      expect(button(preview.make).disabled).toBe(false)
      const fonts = holdFonts()
      await settle(change, 350)
      expect(button(preview.make).disabled).toBe(true)
      await fonts.resolve()
      expect(button(preview.make).disabled).toBe(false)
    }

    const { updateSettings } = useTrailRecapStore.getState().actions

    it('waits for the fonts of a new title', async () => {
      await expectWaitFor(() => updateSettings({
        showTitle: true,
        titleText: '新標題',
      }))
    })

    it('waits for the fonts of labels in another language', async () => {
      locale = 'zh-TW'
      preview = zhTW['trail-recap'].preview
      await expectWaitFor(() => updateSettings({ labelsInInterfaceLanguage: true }))
    })

    it('is not locked for good by a font that fails to load', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      await openPreview()
      const fonts = holdFonts()
      await settle(() => useTrailRecapStore.getState().actions.updateSettings({ showTitle: true }), 350)
      await fonts.reject()
      expect(button(preview.make).disabled).toBe(false)
    })
  })
})
