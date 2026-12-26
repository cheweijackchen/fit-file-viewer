'use client'

import { Box, Button, Center, HoverCard } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import classes from './AppHeader.module.scss'
import type { ToolGroup } from './toolGroups'
import { ToolLink } from './ToolLink'

interface Props {
  group: ToolGroup;
}

export function HeaderToolMenu({ group }: Props) {
  const t = useTranslations('landing.header.groups')

  return (
    <HoverCard
      withinPortal
      width={340}
      radius="md"
      shadow="md"
      position="bottom-start"
      offset={4}
      closeDelay={100}
    >
      <HoverCard.Target>
        <Button
          component="a"
          href="#"
          variant="subtle"
          c="bright"
          className={classes.link}
          onClick={e => e.preventDefault()}
        >
          <Center inline>
            <Box
              component="span"
              mr={5}
            >
              {t(group.key)}
            </Box>
            <IconChevronDown
              size={16}
              color="var(--mantine-color-yellow-5)"
            />
          </Center>
        </Button>
      </HoverCard.Target>

      <HoverCard.Dropdown p="xs">
        {group.tools.map(tool => (
          <ToolLink
            key={tool.key}
            tool={tool}
          />
        ))}
      </HoverCard.Dropdown>
    </HoverCard>
  )
}
