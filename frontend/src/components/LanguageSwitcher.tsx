'use client'

import { Button, Menu } from '@mantine/core'
import { IconWorld } from '@tabler/icons-react'
import { useLocale } from 'next-intl'
import { useSwitchLocale } from '@/hooks/useSwitchLocale'
import { LOCALES, type Locale } from '@/i18n/routing'

const LOCALE_LABELS: Record<Locale, string> = {
  'en-US': 'English',
  'zh-TW': '中文（繁體）',
}

export function LanguageSwitcher() {
  const locale = useLocale() as Locale
  const switchLocale = useSwitchLocale()

  return (
    <Menu>
      <Menu.Target>
        <Button
          variant="subtle"
          color="bright"
          leftSection={<IconWorld size={16} />}
          size="sm"
          className="light-hover-effect"
        >
          {LOCALE_LABELS[locale]}
        </Button>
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
