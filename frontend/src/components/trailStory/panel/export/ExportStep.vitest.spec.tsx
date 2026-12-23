import { cleanup, fireEvent, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExportStep, type ExportStepProps } from './ExportStep'
import { renderWithProviders } from '../../testUtils'

function renderStep(overrides: Partial<ExportStepProps> = {}) {
  const props: ExportStepProps = {
    state: { status: 'idle' },
    support: 'supported',
    unsupportedReason: null,
    supports: () => true,
    hasRoute: true,
    ready: true,
    durationMs: 16_000,
    aspect: '9:16',
    quality: '1080p',
    fps: 30,
    onOutputChange: vi.fn(),
    onStart: vi.fn(),
    onCancel: vi.fn(),
    onAdjust: vi.fn(),
    onGoToRoute: vi.fn(),
    ...overrides,
  }
  renderWithProviders(<ExportStep {...props} />)
  return props
}

/** Drives the state from outside, the way the export hook does. */
function Harness() {
  const [state, setState] = useState<ExportStepProps['state']>({ status: 'idle' })
  return (
    <>
      <button onClick={() => setState({
        status: 'done',
        file: new File([], 'a.mp4'),
      })}
      >
        finish
      </button>
      <button onClick={() => setState({
        status: 'failed',
        progress: 0.5,
      })}
      >
        break
      </button>
      <ExportStep
        hasRoute
        ready
        supports={() => true}
        state={state}
        support="supported"
        unsupportedReason={null}
        durationMs={16_000}
        aspect="9:16"
        quality="1080p"
        fps={30}
        onOutputChange={() => {}}
        onStart={() => setState({
          status: 'making',
          progress: 0,
          doneFrames: 0,
          totalFrames: 10,
        })}
        onCancel={() => setState({ status: 'idle' })}
        onAdjust={() => {}}
        onGoToRoute={() => {}}
      />
    </>
  )
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

describe('ExportStep', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('locks the make button without a route and offers the upload step', () => {
    const props = renderStep({
      hasRoute: false,
      ready: false,
    })

    expect(button('Make video').disabled).toBe(true)
    fireEvent.click(button('Go to route upload'))
    expect(props.onGoToRoute).toHaveBeenCalledOnce()
  })

  it('summarises the output with an estimated size', () => {
    renderStep({ fps: 60 })
    const values = screen.getAllByRole('definition').map(item => item.textContent)

    expect(values).toEqual(['16 s', '1080 × 1920', 'MP4 ・ 60 fps', 'about 24 MB'])
  })

  it('starts when a route is ready', () => {
    const props = renderStep()

    fireEvent.click(button('Make video'))
    expect(props.onStart).toHaveBeenCalledOnce()
  })

  it('offers retry and adjust after a failure', () => {
    const props = renderStep({
      state: {
        status: 'failed',
        progress: 0.42,
      },
    })

    expect(screen.getByRole('alert').textContent).toContain('42%')
    fireEvent.click(button('Try again'))
    fireEvent.click(button('Adjust settings'))
    expect(props.onStart).toHaveBeenCalledOnce()
    expect(props.onAdjust).toHaveBeenCalledOnce()
  })

  it('explains an unsupported browser and keeps the button locked', () => {
    renderStep({
      support: 'unsupported',
      unsupportedReason: 'no-webcodecs',
    })

    expect(screen.getByRole('alert').textContent).toContain('cannot make videos')
    expect(button('Make video').disabled).toBe(true)
  })

  it('takes size and estimate from the ratio, quality and frame rate', () => {
    renderStep({
      aspect: '16:9',
      quality: '720p',
    })
    const values = screen.getAllByRole('definition').map(item => item.textContent)

    expect(values).toEqual(['16 s', '1280 × 720', 'MP4 ・ 30 fps', 'about 9 MB'])
  })

  it('reports the picked ratio, quality and frame rate', () => {
    const props = renderStep()

    fireEvent.click(screen.getByRole('radio', { name: '1:1' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Quality' }), { target: { value: '720p' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Frame rate' }), { target: { value: '60' } })

    expect(props.onOutputChange).toHaveBeenNthCalledWith(1, { aspect: '1:1' })
    expect(props.onOutputChange).toHaveBeenNthCalledWith(2, { quality: '720p' })
    expect(props.onOutputChange).toHaveBeenNthCalledWith(3, { fps: 60 })
  })

  it('turns off only the frame rate that does not work', () => {
    renderStep({ supports: ({ fps }) => fps === 30 })

    expect(screen.getByRole<HTMLOptionElement>('option', { name: '60 fps' }).disabled).toBe(true)
    expect(screen.getByRole<HTMLOptionElement>('option', { name: '720p' }).disabled).toBe(false)
    expect(screen.getByRole<HTMLInputElement>('radio', { name: '16:9' }).disabled).toBe(false)
    expect(button('Make video').disabled).toBe(false)
  })

  it('explains an unsupported combination and locks the button, leaving the other choices open', () => {
    renderStep({
      aspect: '16:9',
      support: 'combo-unsupported',
      supports: ({ aspect, quality }) => aspect !== '16:9' || quality === '720p',
    })

    expect(screen.getByRole('alert').textContent).toContain('16:9, 1080p, 30 fps')
    expect(screen.getByRole<HTMLOptionElement>('option', { name: '720p' }).disabled).toBe(false)
    expect(screen.getByRole<HTMLInputElement>('radio', { name: '9:16' }).disabled).toBe(false)
    expect(button('Make video').disabled).toBe(true)
  })

  it('moves the focus with the state: cancel, start again, download, retry', () => {
    renderWithProviders(<Harness />)
    const press = (name: string) => {
      button(name).focus()
      fireEvent.click(button(name))
    }

    press('Make video')
    expect(document.activeElement).toBe(button('Cancel'))
    press('Cancel')
    expect(document.activeElement).toBe(button('Make video'))

    press('Make video')
    // The video finishes by itself, with the focus still on cancel.
    fireEvent.click(button('finish'))
    expect(document.activeElement).toBe(button('Download'))

    button('Download').focus()
    fireEvent.click(button('break'))
    expect(document.activeElement).toBe(button('Try again'))
  })

  it('leaves the focus alone when it is elsewhere', () => {
    renderWithProviders(<Harness />)

    button('finish').focus()
    fireEvent.click(button('finish'))

    expect(document.activeElement).toBe(button('finish'))
  })
})
