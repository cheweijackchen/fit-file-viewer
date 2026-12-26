'use client'

import { Anchor, Button, Text, Title } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { ISSUES_URL } from '@/constants/links'
import { TOOL_GROUPS } from '../toolGroups'
import { TOOL_IMAGES } from './toolImages'
import { ToolRow } from './ToolRow'

export function ToolsOverview() {
  const t = useTranslations('tools')
  const groups = useTranslations('landing.header.groups')

  // Rows alternate sides across the whole page, not only within their group.
  const listedKeys = TOOL_GROUPS
    .flatMap(group => group.tools.map(tool => tool.key))
    .filter(key => TOOL_IMAGES[key])

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-4 py-8 md:py-14">
      <div className="flex flex-col gap-4">
        <Title order={1}>{t('title')}</Title>
        <Text c="dimmed">{t('intro')}</Text>
        <nav
          aria-label={t('jumpTo')}
          className="flex gap-2"
        >
          {TOOL_GROUPS.map(group => (
            <Button
              key={group.key}
              component="a"
              href={`#${group.key}`}
              variant="default"
              radius="xl"
              size="xs"
            >
              {groups(group.key)}
            </Button>
          ))}
        </nav>
      </div>

      {TOOL_GROUPS.map(group => (
        <section
          key={group.key}
          id={group.key}
          className="flex scroll-mt-20 flex-col gap-8"
        >
          <Title
            order={2}
            className="border-b border-(--mantine-color-default-border) pb-2"
          >
            {groups(group.key)}
          </Title>
          <div className="flex flex-col gap-12 lg:gap-16">
            {group.tools.map(tool => {
              const image = TOOL_IMAGES[tool.key]
              return image && (
                <ToolRow
                  key={tool.key}
                  tool={tool}
                  image={image}
                  reversed={listedKeys.indexOf(tool.key) % 2 === 1}
                />
              )
            })}
          </div>
        </section>
      ))}

      <Text className="text-center">
        {t('closing')}{' '}
        <Anchor
          href={ISSUES_URL}
          target="_blank"
          rel="noopener noreferrer"
          c="bright"
          underline="always"
        >
          {t('closingLink')}
        </Anchor>
      </Text>
    </div>
  )
}
