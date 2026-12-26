import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toAppPath, useMakingGuard } from './useMakingGuard'

const { push } = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push }) }))

const PAGE = {
  origin: 'http://localhost',
  pathname: '/zh-TW/trail-recap',
}

describe('toAppPath', () => {
  it('drops the language, which the router adds itself', () => {
    expect(toAppPath('/zh-TW/peaks?a=1#b', PAGE)).toBe('/peaks?a=1#b')
    expect(toAppPath('/zh-TW', PAGE)).toBe('/')
    expect(toAppPath('/', PAGE)).toBe('/')
  })

  it('ignores other sites and links within the page', () => {
    expect(toAppPath('https://github.com', PAGE)).toBeNull()
    expect(toAppPath('/zh-TW/trail-recap#top', PAGE)).toBeNull()
  })
})

describe('useMakingGuard', () => {
  beforeEach(() => {
    push.mockClear()
  })

  const setup = (making: boolean) => renderHook(props => useMakingGuard(props.making), { initialProps: { making } })

  it('lets a language switch through while nothing is made', () => {
    const proceed = vi.fn()
    const { result } = setup(false)
    act(() => result.current.guardLocaleSwitch(proceed))
    expect(proceed).toHaveBeenCalledTimes(1)
    expect(result.current.confirming).toBe(false)
  })

  it('asks before a language switch and does it only after "leave"', () => {
    const proceed = vi.fn()
    const { result } = setup(true)
    act(() => result.current.guardLocaleSwitch(proceed))
    expect(result.current.confirming).toBe(true)
    act(() => result.current.stay())
    expect(result.current.confirming).toBe(false)
    act(() => result.current.guardLocaleSwitch(proceed))
    const beforeNavigation = vi.fn()
    act(() => result.current.leave(beforeNavigation))
    expect(proceed).toHaveBeenCalledTimes(1)
    expect(beforeNavigation).toHaveBeenCalledTimes(1)
  })

  it('forgets the question once the video is done', () => {
    const { result, rerender } = setup(true)
    act(() => result.current.ask(vi.fn()))
    rerender({ making: false })
    rerender({ making: true })
    expect(result.current.confirming).toBe(false)
  })
})
