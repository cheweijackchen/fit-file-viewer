'use client'

import { Button, Title } from '@mantine/core'
import { IconArrowsExchange } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { buildStatSegments } from '@/lib/shareImage/summary'
import { FOCUS_RING } from '../focusRing'

interface Props {
  route: TrailRoute;
  onChangeFile: () => void;
}

/** Names the loaded route and lets the user swap the file. */
export function WallHeader({ route, onChangeFile }: Props) {
  const t = useTranslations('trail-recap.route')
  const summary = buildStatSegments(route.data.stats)
    .map(({ value, unit }) => (unit ? `${value} ${unit}` : value))
    .join(' · ')

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <Title
          order={1}
          // Mantine sets its own text-wrap on titles.
          className="truncate! text-lg!"
        >
          {route.name}
        </Title>
        <p className="m-0 text-[13px] text-(--mantine-color-dimmed) tabular-nums">{summary}</p>
      </div>
      <Button
        variant="default"
        className={`h-11! shrink-0 ${FOCUS_RING}`}
        leftSection={(
          <IconArrowsExchange
            aria-hidden
            size={18}
          />
        )}
        onClick={onChangeFile}
      >
        {t('change')}
      </Button>
    </div>
  )
}
