'use client'

import { Box, Center, Collapse, UnstyledButton } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconChevronDown } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import classes from './AppHeader.module.scss'
import type { ToolGroup } from './toolGroups'
import { ToolLink } from './ToolLink'

interface Props {
  group: ToolGroup;
}

export function DrawerToolGroup({ group }: Props) {
  const t = useTranslations('landing.header.groups')
  const [opened, { toggle }] = useDisclosure(false)

  return (
    <>
      <UnstyledButton
        className={clsx(classes.link, 'max-lg:w-full')}
        aria-expanded={opened}
        onClick={toggle}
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
      </UnstyledButton>
      <Collapse in={opened}>
        {group.tools.map(tool => (
          <ToolLink
            key={tool.key}
            tool={tool}
          />
        ))}
      </Collapse>
    </>
  )
}
