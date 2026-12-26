import { afterEach, describe, expect, it } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { useTrailRecapStore } from './useTrailRecapStore'

const state = () => useTrailRecapStore.getState()

describe('useTrailRecapStore', () => {
  afterEach(() => {
    state().actions.removeRoute()
  })

  it('starts on the upload stage without a route', () => {
    expect(state().stage).toBe('upload')
    expect(state().route).toBeNull()
  })

  it('moves to the gallery with a route', () => {
    const route = createDemoTrailRoute('demo')
    state().actions.setRoute(route)
    expect(state().route).toBe(route)
    expect(state().stage).toBe('gallery')
  })

  it('goes back to upload when the route is removed', () => {
    state().actions.setRoute(createDemoTrailRoute('demo'))
    state().actions.removeRoute()
    expect(state().route).toBeNull()
    expect(state().stage).toBe('upload')
  })
})
