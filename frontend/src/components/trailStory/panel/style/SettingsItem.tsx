'use client'

import { Accordion } from '@mantine/core'

interface Props {
  value: string;
  title: string;
  /** Current choice, shown while the item is closed. */
  summary?: string;
  disabled?: boolean;
  children: React.ReactNode;
}

export function SettingsItem({ value, title, summary, disabled, children }: Props) {
  return (
    <Accordion.Item value={value}>
      <Accordion.Control disabled={disabled}>
        <span className="flex min-h-7 items-center justify-between gap-2">
          <span className="text-sm font-semibold">{title}</span>
          {summary && <span className="text-right text-xs text-(--ts-muted)">{summary}</span>}
        </span>
      </Accordion.Control>
      <Accordion.Panel>
        <div className="flex flex-col gap-5 pt-1 pb-2">{children}</div>
      </Accordion.Panel>
    </Accordion.Item>
  )
}
