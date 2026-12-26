'use client'

import { ActionIcon, Menu } from '@mantine/core'
import { IconWorld } from '@tabler/icons-react'
import { useLocale, useTranslations } from 'next-intl'
import { useSwitchLocale } from '@/hooks/useSwitchLocale'
import { LOCALES, type Locale } from '@/i18n/routing'

const LOCALE_NAMES: Record<Locale, string> = {
  'en-US': 'English',
  'zh-TW': '中文（繁體）',
}

export function TrailStoryLanguageMenu({ disabled }: { disabled: boolean; }) {
  const t = useTranslations('trail-story.header')
  const locale = useLocale() as Locale
  const switchLocale = useSwitchLocale()

  return (
    <Menu disabled={disabled}>
      <Menu.Target>
        <ActionIcon
          variant="subtle"
          color="bright"
          size={44}
          disabled={disabled}
          aria-label={t('language')}
        >
          <IconWorld
            size={22}
            stroke={1.8}
          />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {LOCALES.map(option => (
          <Menu.Item
            key={option}
            fw={option === locale ? 700 : undefined}
            onClick={() => switchLocale(option)}
          >
            {LOCALE_NAMES[option]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}
