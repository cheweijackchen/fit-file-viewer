'use client'

import { Indicator, Tooltip, UnstyledButton } from '@mantine/core'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import classes from './CameraTimeline.module.scss'
import barClasses from '../Playbar.module.scss'

export const TIMELINE_TAB_ID = 'camera-views-toggle'

interface Props {
  expanded: boolean;
  count: number;
  /** Views the video has become too short for. */
  unplaced: number;
  disabled: boolean;
  onToggle: () => void;
}

/** The tab on the playbar's top edge that unfolds the camera view timeline. */
export function TimelineTab({ expanded, count, unplaced, disabled, onToggle }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const Chevron = expanded ? IconChevronDown : IconChevronUp

  return (
    <Tooltip
      label={t('tabTooltip')}
      position="top-start"
      events={{
        hover: true,
        focus: true,
        touch: false,
      }}
      // A portal to the body would be out of sight in fullscreen.
      withinPortal={false}
    >
      <UnstyledButton
        id={TIMELINE_TAB_ID}
        aria-expanded={expanded}
        disabled={disabled}
        // The pseudo element makes the 28px tab 44px to the touch, reaching up over the map.
        className={clsx(
          'flex! h-7 items-center gap-1 rounded-t-xl! border-b-0! pr-3! pl-2! text-sm! font-medium whitespace-nowrap',
          'before:absolute before:inset-x-0 before:bottom-0 before:h-11 disabled:cursor-default',
          barClasses.bar,
          classes.tab,
        )}
        onClick={onToggle}
      >
        <Chevron
          aria-hidden
          size={16}
        />
        {/* The dot floats on the text's corner and takes no width. */}
        <Indicator
          inline
          color="yellow"
          size={6}
          zIndex={1}
          disabled={expanded || count === 0}
        >
          {t('tab')}
        </Indicator>
        {/* The space keeps the count apart from the tab text in the accessible name; flex drops it on screen. */}
        {' '}
        {count > 0 && <span className="sr-only">{t('tabCount', { count })}</span>}
        {unplaced > 0 && <span className="ml-1 text-xs text-(--mantine-color-orange-4)">{t('unplaced', { count: unplaced })}</span>}
      </UnstyledButton>
    </Tooltip>
  )
}
