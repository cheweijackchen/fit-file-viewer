import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { StepNav } from './StepNav'
import { renderWithProviders } from './testUtils'

function ConnectedNav({ locked = false }: { locked?: boolean; }) {
  const activeStep = useTrailStoryStore.use.activeStep()
  const { toggleStep } = useTrailStoryStore.use.actions()
  return (
    <StepNav
      activeStep={activeStep}
      locked={locked}
      onSelect={toggleStep}
    />
  )
}

const step = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

describe('StepNav', () => {
  beforeEach(() => {
    useTrailStoryStore.getState().actions.reset()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('switches steps, and collapses on a second click of the current one', () => {
    renderWithProviders(<ConnectedNav />)

    fireEvent.click(step('Style'))
    expect(step('Style').getAttribute('aria-pressed')).toBe('true')
    expect(step('Route').getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(step('Style'))
    expect(step('Style').getAttribute('aria-pressed')).toBe('false')
    expect(useTrailStoryStore.getState().activeStep).toBeNull()
  })

  it('only leaves the export step open while a video is being made', () => {
    renderWithProviders(<ConnectedNav locked />)

    expect(step('Style').disabled).toBe(true)
    expect(step('Export').disabled).toBe(false)
  })
})
