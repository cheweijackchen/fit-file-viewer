'use client'

import { Collapse, UnstyledButton } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import classes from './AppHeader.module.scss'
import { ToolGroupCaret } from './ToolGroupCaret'
import type { ToolGroup } from './toolGroups'
import { ToolLink } from './ToolLink'

interface Props {
  group: ToolGroup;
}

export function DrawerToolGroup({ group }: Props) {
  const t = useTranslations('landing.header.groups')
  const [opened, { toggle }] = useDisclosure(true)

  return (
    <>
      <UnstyledButton
        className={clsx(classes.link, 'max-lg:w-full justify-between')}
        pr="md"
        aria-expanded={opened}
        onClick={toggle}
      >
        <span>{t(group.key)}</span>
        <ToolGroupCaret
          opened={opened}
          size={16}
        />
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
