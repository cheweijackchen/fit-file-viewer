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

  it('seeds the title and stats from the route', () => {
    const route = createDemoTrailRoute('demo')
    state().actions.setRoute(route)
    expect(state().settings.titleText).toBe('demo')
    expect(state().settings.statKeys).toContain('distance')
    expect(state().settings.videoBackground).toBe('light')
  })

  it('opens and closes the preview of a template, keeping the choice', () => {
    state().actions.setRoute(createDemoTrailRoute('demo'))
    state().actions.openPreview('routeOnly')
    expect(state().stage).toBe('preview')
    state().actions.closePreview()
    expect(state().stage).toBe('gallery')
    expect(state().templateId).toBe('routeOnly')
  })

  it('merges setting changes and forgets them with a new route', () => {
    state().actions.setRoute(createDemoTrailRoute('demo'))
    state().actions.setFilter('video')
    state().actions.selectTemplate('flyover')
    state().actions.updateSettings({ showTitle: true })
    expect(state().settings.showTitle).toBe(true)
    expect(state().settings.titleText).toBe('demo')
    state().actions.setRoute(createDemoTrailRoute('other'))
    expect(state().settings.showTitle).toBe(false)
    expect(state().settings.titleText).toBe('other')
    expect(state().filter).toBe('all')
    expect(state().templateId).toBeNull()
  })

  it('forgets a video being made together with its route', () => {
    state().actions.setRoute(createDemoTrailRoute('demo'))
    state().actions.setMaking(true)
    expect(state().making).toBe(true)
    state().actions.removeRoute()
    expect(state().making).toBe(false)
  })
})
