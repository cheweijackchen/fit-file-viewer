import { describe, expect, it } from 'vitest'
import { FIT_SHARE_ENGLISH_LABELS, resolveDrawnLabels, TRAIL_STORY_ENGLISH_LABELS } from './shareLabels'
import messages from '../../../messages/en-US.json'

describe('English drawn labels', () => {
  it('match the en-US messages of Trail Story', () => {
    expect(TRAIL_STORY_ENGLISH_LABELS).toEqual(messages['trail-story'].labels)
  })

  it('match the en-US messages of the FIT viewer share', () => {
    expect(FIT_SHARE_ENGLISH_LABELS).toEqual(messages['fit-file-viewer'].share.labels)
  })
})

describe('resolveDrawnLabels', () => {
  const interfaceLabels = { distance: '距離' }
  const englishLabels = { distance: 'Distance' }

  it('draws English by default', () => {
    expect(resolveDrawnLabels({
      useInterfaceLanguage: false,
      interfaceLabels,
      englishLabels,
    })).toEqual(englishLabels)
  })

  it('draws the interface language when asked to', () => {
    expect(resolveDrawnLabels({
      useInterfaceLanguage: true,
      interfaceLabels,
      englishLabels,
    })).toEqual(interfaceLabels)
  })
})
