'use client'

import { Button, Title } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ComponentProps, type CSSProperties, type ReactNode, useEffect, useRef } from 'react'
import { FOCUS_RING } from '../focusRing'

interface Props {
  className?: string;
  style?: CSSProperties;
  /** Names the template, whose heading makes room for the panel. */
  title: string;
  /** Above the title row, inside the header. */
  handle?: ReactNode;
  header?: ComponentProps<'div'>;
  /** Extra space (px) below the settings, e.g. what the keyboard covers. */
  bodyInset?: number;
  /** The settings are out of view, so they must not take the focus either. */
  bodyHidden?: boolean;
  /** Stays at the bottom of the panel while the settings scroll. */
  footer?: ReactNode;
  onDone: () => void;
  children: ReactNode;
}

/**
 * The settings of the shown template; title and "done" stay in view while they scroll. The side padding belongs to
 * the scrolling part: slider marks and focus rings reach into it.
 */
export function SettingsPanel({ className, style, title, handle, header, bodyInset = 0, bodyHidden, footer, onDone, children }: Props) {
  const t = useTranslations('trail-recap.preview')
  const doneRef = useRef<HTMLButtonElement>(null)

  // The button that opened the panel is gone, so the focus moves in here.
  useEffect(() => {
    doneRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <section
      aria-label={t('adjust')}
      className={className}
      style={style}
    >
      <div
        {...header}
        className={clsx('shrink-0', header?.className)}
      >
        {handle}
        <div className="flex items-center justify-between gap-3 px-4 py-1.5">
          <Title
            order={2}
            className="min-w-0 truncate text-base!"
          >
            {title}
          </Title>
          <Button
            ref={doneRef}
            size="xs"
            // The button looks small; the pseudo element keeps 44px to tap.
            className={`h-8! shrink-0 overflow-visible! px-3! text-white! after:absolute after:-inset-1.5 after:content-[''] ${FOCUS_RING}`}
            onClick={onDone}
          >
            {t('done')}
          </Button>
        </div>
      </div>
      <div
        inert={bodyHidden}
        className="relative flex min-h-0 flex-1 flex-col gap-5 [--share-option-wrap:wrap] overflow-y-auto overscroll-contain px-4 pt-2 pb-5"
        style={bodyInset > 0 ? { paddingBottom: bodyInset } : undefined}
      >
        {children}
      </div>
      {footer && <div className="flex shrink-0 border-t border-(--mantine-color-default-border) px-4 py-1">{footer}</div>}
    </section>
  )
}
