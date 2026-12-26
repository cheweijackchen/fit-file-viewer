'use client'

import { Text, ThemeIcon, UnstyledButton } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import classes from './AppHeader.module.scss'
import type { Tool } from './toolGroups'

interface Props {
  tool: Tool;
}

export function ToolLink({ tool }: Props) {
  const t = useTranslations('landing.header.toolsDropdown')

  return (
    <UnstyledButton
      className={classes.subLink}
      component={Link}
      href={tool.href}
    >
      <div className="flex items-start gap-4">
        <ThemeIcon
          size={34}
          variant="default"
          radius="md"
        >
          <tool.icon
            size={22}
            color="var(--mantine-color-yellow-5)"
          />
        </ThemeIcon>
        <div className="min-w-0 flex-1">
          <Text
            size="sm"
            fw={500}
          >
            {t(`${tool.key}.title`)}
          </Text>
          <Text
            size="xs"
            c="dimmed"
          >
            {t(`${tool.key}.description`)}
          </Text>
        </div>
      </div>
    </UnstyledButton>
  )
}
