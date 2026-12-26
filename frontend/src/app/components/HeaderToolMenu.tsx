'use client'

import { Box, Button, Center, HoverCard } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useTranslations } from 'next-intl'
import classes from './AppHeader.module.scss'
import { ToolGroupCaret } from './ToolGroupCaret'
import type { ToolGroup } from './toolGroups'
import { ToolLink } from './ToolLink'

interface Props {
  group: ToolGroup;
}

export function HeaderToolMenu({ group }: Props) {
  const t = useTranslations('landing.header.groups')
  const [opened, { open, close }] = useDisclosure(false)

  return (
    <HoverCard
      withinPortal
      width={340}
      radius="md"
      shadow="md"
      position="bottom-start"
      offset={4}
      closeDelay={100}
      onOpen={open}
      onClose={close}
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
            <ToolGroupCaret
              opened={opened}
              size={14}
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
