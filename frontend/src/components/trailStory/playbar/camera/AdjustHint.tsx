'use client'

import { Button } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import classes from './CameraTimeline.module.scss'

/**
 * The pseudo element makes the 32px button 44px to the touch, without reaching down to the ruler. `after`, because
 * Mantine uses `before` for its loading state.
 */
const BUTTON_CLASS = clsx(
  'relative h-8! shrink-0 overflow-visible! px-3!',
  // 1px more than it looks: the pseudo element is placed inside the button's border.
  'after:absolute after:inset-x-0 after:-inset-y-[7px] lg:after:-top-[11px] lg:after:-bottom-[3px]',
  classes.action,
)

/** Colors go in as Mantine's own variables, so its hover (with a mouse only) and focus ring keep working. */
const buttonColors = (rest: string, hover: string, active: string, text: string) => () => ({
  root: {
    '--button-bg': `var(--mantine-color-${rest})`,
    '--button-hover': `var(--mantine-color-${hover})`,
    '--button-color': `var(--mantine-color-${text})`,
    '--action-active': `var(--mantine-color-${active})`,
  },
})
const DELETE_COLORS = buttonColors('dark-7', 'red-9', 'red-8', 'red-2')
const DONE_COLORS = buttonColors('gray-4', 'white', 'gray-5', 'black')

interface Props {
  className?: string;
  index: number;
  compact: boolean;
  /** Terrain hides the moving point from the picked pitch, so the camera looks from higher up. */
  raised: boolean;
  /** `fromKeyboard` = pressed without a pointer. */
  onDelete: (fromKeyboard: boolean) => void;
  onDone: (fromKeyboard: boolean) => void;
}

/** What the selected view can be done with, on the timeline's top row. */
export function AdjustHint({ className, index, compact, raised, onDelete, onDone }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  // One line whatever happens: the warning takes the place of the instructions.
  let message: 'hintRaised' | 'hintTouch' | 'hintMouse' = compact ? 'hintTouch' : 'hintMouse'
  if (raised) {
    message = 'hintRaised'
  }

  return (
    <div className={clsx('flex items-center justify-center gap-2 lg:gap-3', className)}>
      <span className="min-w-0 truncate text-xs font-medium lg:text-sm">{t(message, { index })}</span>
      <Button
        size="compact-sm"
        radius="md"
        className={clsx(BUTTON_CLASS, classes.delete)}
        vars={DELETE_COLORS}
        onClick={event => onDelete(event.detail === 0)}
      >
        {t('delete')}
      </Button>
      <Button
        size="compact-sm"
        radius="md"
        className={BUTTON_CLASS}
        vars={DONE_COLORS}
        onClick={event => onDone(event.detail === 0)}
      >
        {t('done')}
      </Button>
    </div>
  )
}
