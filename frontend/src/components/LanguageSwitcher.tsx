'use client'

import { ActionIcon, Menu } from '@mantine/core'
import { IconWorld } from '@tabler/icons-react'
import { useLocale, useTranslations } from 'next-intl'
import { useSwitchLocale } from '@/hooks/useSwitchLocale'
import { LOCALES, type Locale } from '@/i18n/routing'

const LOCALE_LABELS: Record<Locale, string> = {
  'en-US': 'English',
  'zh-TW': '中文（繁體）',
}

export function LanguageSwitcher() {
  const t = useTranslations('landing')
  const locale = useLocale() as Locale
  const switchLocale = useSwitchLocale()

  return (
    <Menu>
      <Menu.Target>
        <ActionIcon
          variant="subtle"
          color="bright"
          size={44}
          aria-label={t('header.language')}
        >
          <IconWorld
            size={22}
            stroke={1.8}
          />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {LOCALES.map(loc => (
          <Menu.Item
            key={loc}
            fw={locale === loc ? 600 : undefined}
            onClick={() => switchLocale(loc)}
          >
            {LOCALE_LABELS[loc]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}
