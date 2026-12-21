'use client'

import { ActionIcon, Tooltip } from '@mantine/core'
import { IconMovie, IconPhoto } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'

export type ShareMode = 'image' | 'video'

const MODES = [
  {
    id: 'image',
    Icon: IconPhoto 
  },
  {
    id: 'video',
    Icon: IconMovie 
  },
] as const

interface Props {
  mode: ShareMode;
  onChange: (mode: ShareMode) => void;
}

/** Compact Image / Video icon toggle; sits at the right of the template name row. */
export function ShareModeToggle({ mode, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <div
      role="group"
      aria-label={t('mode.label')}
      className="flex shrink-0 gap-1"
    >
      {MODES.map(({ id, Icon }) => (
        <Tooltip
          key={id}
          label={t(`mode.${id}`)}
        >
          <ActionIcon
            variant={mode === id ? 'filled' : 'subtle'}
            color={mode === id ? 'yellow' : 'gray'}
            size="lg"
            aria-label={t(`mode.${id}`)}
            aria-pressed={mode === id}
            onClick={() => onChange(id)}
          >
            <Icon size={20} />
          </ActionIcon>
        </Tooltip>
      ))}
    </div>
  )
}
