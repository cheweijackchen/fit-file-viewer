import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InterfaceLanguageLabelsCheckbox } from './InterfaceLanguageLabelsCheckbox'
import en from '../../../messages/en-US.json'
import zh from '../../../messages/zh-TW.json'

function renderCheckbox(locale: 'en-US' | 'zh-TW', onChange = vi.fn()) {
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === 'en-US' ? en : zh}
    >
      <MantineProvider>
        <InterfaceLanguageLabelsCheckbox
          checked={false}
          onChange={onChange}
        />
      </MantineProvider>
    </NextIntlClientProvider>,
  )
  return onChange
}

beforeEach(() => {
  // Mantine reads the color scheme preference; jsdom has no matchMedia.
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('InterfaceLanguageLabelsCheckbox', () => {
  it('is not shown when the interface is English', () => {
    renderCheckbox('en-US')

    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('reports the choice in another language', () => {
    const onChange = renderCheckbox('zh-TW')

    fireEvent.click(screen.getByRole('checkbox', { name: zh['share-labels'].useInterfaceLanguage }))

    expect(onChange).toHaveBeenCalledWith(true)
  })
})
