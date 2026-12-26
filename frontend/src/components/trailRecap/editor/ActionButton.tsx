import { Button } from '@mantine/core'
import clsx from 'clsx'
import type { ReactNode } from 'react'
import { FOCUS_RING } from '../focusRing'

interface Props {
  primary?: boolean;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** Opens the settings, so the focus comes back to it when they close. */
  opensAdjust?: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** A button of the preview's action area: the one main action in yellow, the others plain and side by side. */
export function ActionButton({ primary = false, icon, loading, disabled, opensAdjust, onClick, children }: Props) {
  return (
    <Button
      variant={primary ? 'filled' : 'default'}
      leftSection={icon}
      loading={loading}
      disabled={disabled}
      data-opens-adjust={opensAdjust || undefined}
      className={clsx('h-11! min-w-0 flex-1 px-2!', primary && 'basis-full', primary && !disabled && 'text-white!', FOCUS_RING)}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
