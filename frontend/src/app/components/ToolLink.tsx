'use client'

import { Text, ThemeIcon, UnstyledButton } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import classes from './AppHeader.module.scss'
import type { Tool } from './toolGroups'

interface Props {
  tool: Tool;
  /** Marks the link to this path as the current page. */
  currentHref?: string;
  onLinkClick?: (event: React.MouseEvent, href: string) => void;
}

export function ToolLink({ tool, currentHref, onLinkClick }: Props) {
  const t = useTranslations('landing.header.toolsDropdown')

  return (
    <UnstyledButton
      className={classes.subLink}
      component={Link}
      href={tool.href}
      aria-current={tool.href === currentHref ? 'page' : undefined}
      onClick={(event: React.MouseEvent) => onLinkClick?.(event, tool.href)}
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
