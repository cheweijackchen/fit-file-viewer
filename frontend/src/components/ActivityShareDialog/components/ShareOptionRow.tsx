import { Text } from '@mantine/core'
import type { ReactNode } from 'react'

interface Props {
  label: string;
  children: ReactNode;
}

/** A label on the left, its control on the right; with `--share-option-wrap: wrap` around it, below if it does not fit. */
export function ShareOptionRow({ label, children }: Props) {
  return (
    <div className="flex [flex-wrap:var(--share-option-wrap,nowrap)] items-center justify-between gap-x-3 gap-y-2">
      <Text
        size="sm"
        fw={500}
      >{label}</Text>
      {children}
    </div>
  )
}
