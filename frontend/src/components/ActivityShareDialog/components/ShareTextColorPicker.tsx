'use client'

import { ColorSwatch } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { getShareColorVariable } from '@/lib/shareImage/resolveStyle'
import { SHARE_TEXT_COLOR_IDS, type ShareTextColorId } from '@/lib/shareImage/types'

interface Props {
  value: ShareTextColorId;
  onChange: (value: ShareTextColorId) => void;
}

/** Text can only be white or black. */
export function ShareTextColorPicker({ value, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex gap-3">
      {SHARE_TEXT_COLOR_IDS.map(id => (
        <div
          key={id}
          className={clsx('rounded-full border border-transparent p-0.5', value === id && 'outline-2 outline-(--mantine-color-yellow-5)')}
        >
          <ColorSwatch
            withShadow
            component="button"
            className="cursor-pointer"
            type="button"
            size={28}
            color={getShareColorVariable(id)}
            aria-label={`${t('textColor')}: ${t(`colors.${id}`)}`}
            aria-pressed={value === id}
            title={t(`colors.${id}`)}
            onClick={() => onChange(id)}
          />
        </div>
      ))}
    </div>
  )
}
