import { IconChevronDown } from '@tabler/icons-react'
import clsx from 'clsx'

interface Props {
  opened: boolean;
  size: number;
}

export function ToolGroupCaret({ opened, size }: Props) {
  return (
    <IconChevronDown
      size={size}
      className={clsx(
        'shrink-0 text-(--text-subtitle) transition-transform duration-150 motion-reduce:transition-none',
        opened && 'rotate-180',
      )}
    />
  )
}
