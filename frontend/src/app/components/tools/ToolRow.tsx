'use client'

import { Button, Text, Title } from '@mantine/core'
import { IconArrowRight, IconCheck } from '@tabler/icons-react'
import clsx from 'clsx'
import Image, { type StaticImageData } from 'next/image'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import type { Tool } from '../toolGroups'

const POINTS = ['first', 'second', 'third'] as const

interface Props {
  tool: Tool;
  image: StaticImageData;
  /** Puts the image on the right on wide screens. */
  reversed: boolean;
}

export function ToolRow({ tool, image, reversed }: Props) {
  const t = useTranslations('tools')
  const landing = useTranslations('landing.header.toolsDropdown')
  const name = landing(`${tool.key}.title`)

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-12">
      <div
        className={clsx(
          'relative aspect-3/2 overflow-hidden rounded-(--mantine-radius-lg) border border-(--mantine-color-default-border)',
          reversed && 'lg:order-last',
        )}
      >
        <Image
          fill
          src={image}
          alt={t(`items.${tool.key}.imageAlt`)}
          sizes="(max-width: 1024px) 100vw, 560px"
          className="object-cover"
        />
      </div>

      <div className="flex flex-col items-start gap-3">
        <div className="flex items-center gap-2">
          <tool.icon
            size={18}
            color="var(--mantine-color-yellow-5)"
          />
          <Text
            size="sm"
            c="dimmed"
          >
            {name}
          </Text>
        </div>
        <Title order={3}>{t(`items.${tool.key}.title`)}</Title>
        <Text>{t(`items.${tool.key}.summary`)}</Text>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {POINTS.map(point => (
            <li
              key={point}
              className="flex items-start gap-2"
            >
              <IconCheck
                size={16}
                className="mt-1 shrink-0 text-(--mantine-color-yellow-5)"
              />
              <Text size="sm">{t(`items.${tool.key}.points.${point}`)}</Text>
            </li>
          ))}
        </ul>
        <Button
          component={Link}
          href={tool.href}
          color="yellow"
          autoContrast={false}
          mt="xs"
          rightSection={<IconArrowRight size={16} />}
          aria-label={t('startLabel', { tool: name })}
        >
          {t('start')}
        </Button>
      </div>
    </div>
  )
}
