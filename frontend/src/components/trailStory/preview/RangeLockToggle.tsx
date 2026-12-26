'use client'

import { ActionIcon, Tooltip } from '@mantine/core'
import { IconLock, IconLockOpen } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'

interface Props {
  unlocked: boolean;
  onToggle: () => void;
}

/** The padlock on the free view's range. Its label says what a click does. */
export function RangeLockToggle({ unlocked, onToggle }: Props) {
  const t = useTranslations('trail-story.preview')
  const label = t(unlocked ? 'lockRange' : 'unlockRange')
  const Icon = unlocked ? IconLockOpen : IconLock

  return (
    <Tooltip
      label={label}
      openDelay={750}
      // Stays visible when the preview is fullscreen.
      withinPortal={false}
    >
      <ActionIcon
        variant="default"
        className="h-11! w-11! shadow-md lg:h-9! lg:w-9!"
        aria-label={label}
        onClick={onToggle}
      >
        <Icon
          aria-hidden
          size={20}
        />
      </ActionIcon>
    </Tooltip>
  )
}
