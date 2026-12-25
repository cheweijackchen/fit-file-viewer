import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TimelineTab } from './TimelineTab'
import { renderWithProviders } from '../../testUtils'

function renderTab(expanded: boolean, count: number, unplaced = 0) {
  renderWithProviders(
    <TimelineTab
      expanded={expanded}
      count={count}
      unplaced={unplaced}
      disabled={false}
      onToggle={() => {}}
    />,
  )
}

const dot = () => screen.queryByTestId('camera-views-dot')

describe('TimelineTab', () => {
  afterEach(cleanup)

  it('marks placed views with a dot while folded and gives screen readers the count', () => {
    renderTab(false, 2)

    expect(dot()?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('button', { name: 'Camera views 2 views added' })).toBeTruthy()
  })

  it('drops the dot while unfolded and keeps the count for screen readers', () => {
    renderTab(true, 1)

    expect(dot()).toBeNull()
    expect(screen.getByRole('button', { name: 'Camera views 1 view added' })).toBeTruthy()
  })

  it('has no dot and no count without views', () => {
    renderTab(false, 0)

    expect(dot()).toBeNull()
    expect(screen.getByRole('button', { name: 'Camera views' })).toBeTruthy()
  })

  it.each([false, true])('warns of views that will not fit, unfolded: %s', (expanded) => {
    renderTab(expanded, 3, 1)

    expect(screen.getByText('1 won\'t fit')).toBeTruthy()
  })
})
