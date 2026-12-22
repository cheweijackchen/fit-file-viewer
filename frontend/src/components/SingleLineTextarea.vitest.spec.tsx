import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SingleLineTextarea } from './SingleLineTextarea'

describe('SingleLineTextarea', () => {
  const onValueChange = vi.fn()
  let field: HTMLElement

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    onValueChange.mockClear()
    render(
      <MantineProvider>
        <SingleLineTextarea
          aria-label="Name"
          value="Hike"
          onValueChange={onValueChange}
        />
      </MantineProvider>,
    )
    field = screen.getByLabelText('Name')
    field.focus()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('is a textarea, so Android Chrome shows no autofill bar', () => {
    expect(field.tagName).toBe('TEXTAREA')
  })

  it('keeps pasted text on one line', () => {
    fireEvent.change(field, { target: { value: 'Manang\r\nDay 1' } })
    expect(onValueChange).toHaveBeenCalledWith('Manang Day 1')
  })

  it('leaves the field on Enter', () => {
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(document.activeElement).not.toBe(field)
  })

  it('stays focused when Enter confirms an IME candidate', () => {
    fireEvent.keyDown(field, {
      key: 'Enter',
      isComposing: true,
    })
    expect(document.activeElement).toBe(field)
  })
})
