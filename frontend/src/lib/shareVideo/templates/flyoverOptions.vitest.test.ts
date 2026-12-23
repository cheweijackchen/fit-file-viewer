import { describe, expect, it, vi } from 'vitest'
import { flyoverTemplate } from './flyover'
import { flyoverBroadcastTemplate } from './flyoverBroadcast'
import { flyoverElevationTemplate } from './flyoverElevation'
import { flyoverHudTemplate } from './flyoverHud'
import { flyoverPulseTemplate } from './flyoverPulse'
import { flyoverStatsTemplate } from './flyoverStats'
import type { ShareRenderData } from '../../shareImage/types'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import type { ShareVideoOptions } from '../types'

vi.mock('../flyover/flyoverRenderer', () => ({ createFlyoverRenderer: vi.fn() }))

const flyoverOptions = {
  cameraMode: 'overhead',
  trackWidthScale: 1.5,
  showRemainingRoute: false,
  markerStyle: 'arrow',
  markerScale: 2,
} as const

describe('flyover templates', () => {
  it.each([
    flyoverTemplate,
    flyoverStatsTemplate,
    flyoverElevationTemplate,
    flyoverHudTemplate,
    flyoverPulseTemplate,
    flyoverBroadcastTemplate,
  ])('$id passes the flyover options to the renderer', (template) => {
    template.createRenderer({} as ShareRenderData, {
      ...flyoverOptions,
      durationMs: 30_000,
    } as unknown as ShareVideoOptions)
    expect(vi.mocked(createFlyoverRenderer).mock.lastCall?.[0].options).toMatchObject(flyoverOptions)
  })
})
