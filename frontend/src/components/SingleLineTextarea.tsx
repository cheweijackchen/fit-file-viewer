'use client'

import { Textarea, type TextareaProps } from '@mantine/core'
import type { KeyboardEvent } from 'react'

interface Props extends Omit<TextareaProps, 'autosize' | 'classNames' | 'onChange' | 'onKeyDown' | 'rows' | 'wrap'> {
  value: string;
  onValueChange: (value: string) => void;
}

/**
 * Looks and behaves like a TextInput. Android Chrome can put its password / card / address bar above the
 * keyboard for text inputs, but never for textareas.
 */
export function SingleLineTextarea({ onValueChange, enterKeyHint = 'done', ...props }: Props) {
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter also confirms an IME candidate (e.g. Zhuyin), which must not close the keyboard.
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  return (
    <Textarea
      {...props}
      classNames={{ input: '!overflow-hidden' }}
      rows={1}
      wrap="off"
      enterKeyHint={enterKeyHint}
      onKeyDown={handleKeyDown}
      onChange={event => onValueChange(event.currentTarget.value.replace(/[\r\n]+/g, ' '))}
    />
  )
}
