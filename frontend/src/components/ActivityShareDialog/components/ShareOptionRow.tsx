import { Text } from '@mantine/core'
import type { ReactNode } from 'react'

interface Props {
  label: string;
  children: ReactNode;
}

/** A label on the left, its control on the right. */
export function ShareOptionRow({ label, children }: Props) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Text
        size="sm"
        fw={500}
      >{label}</Text>
      {children}
    </div>
  )
}
