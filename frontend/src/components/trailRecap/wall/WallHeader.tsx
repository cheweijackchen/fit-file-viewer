'use client'

import { Button, Title } from '@mantine/core'
import { IconFileUpload } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { buildStatSegments } from '@/lib/shareImage/summary'
import { COMPACT_BUTTON } from '../compactButton'
import { FOCUS_RING } from '../focusRing'

interface Props {
  route: TrailRoute;
  onChangeFile: () => void;
}

/** Names the loaded route and lets the user swap the file. On a wide wall its parts join the row of the filter. */
export function WallHeader({ route, onChangeFile }: Props) {
  const t = useTranslations('trail-recap.route')
  const summary = buildStatSegments(route.data.stats)
    .map(({ value, unit }) => (unit ? `${value} ${unit}` : value))
    .join(' · ')

  return (
    <div className="flex items-center justify-between gap-3 @2xl:contents">
      <div className="min-w-0 @2xl:flex-1">
        <Title
          order={1}
          // Mantine sets its own text-wrap on titles.
          className="truncate! text-lg!"
        >
          {route.name}
        </Title>
        <p className="m-0 text-[13px] text-(--mantine-color-dimmed) tabular-nums">{summary}</p>
      </div>
      <div className="shrink-0 @2xl:order-2 @2xl:border-l @2xl:border-(--mantine-color-default-border) @2xl:pl-2">
        <Button
          variant="subtle"
          color="gray"
          radius="xl"
          // The negative margin lines the label up with the page edge, as the button has no visible box.
          className={clsx(COMPACT_BUTTON, FOCUS_RING, '-mr-2.5 px-2.5! text-(--mantine-color-text)!')}
          leftSection={(
            <IconFileUpload
              aria-hidden
              size={18}
            />
          )}
          onClick={onChangeFile}
        >
          {t('change')}
        </Button>
      </div>
    </div>
  )
}
