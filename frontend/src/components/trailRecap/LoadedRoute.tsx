'use client'

import { Button, Title } from '@mantine/core'
import { IconArrowsExchange } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { useTrailRecapActions } from '@/store/trailRecap/useTrailRecapStore'

interface Props {
  route: TrailRoute;
}

/** Stand-in for the template wall: names the loaded route and lets the user swap the file. */
export function LoadedRoute({ route }: Props) {
  const t = useTranslations('trail-recap.route')
  const { removeRoute } = useTrailRecapActions()

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 lg:px-8">
      <Title
        order={1}
        className="min-w-0 text-xl! break-words"
      >
        {route.name}
      </Title>
      <Button
        variant="default"
        className="h-11!"
        leftSection={(
          <IconArrowsExchange
            aria-hidden
            size={18}
          />
        )}
        onClick={removeRoute}
      >
        {t('change')}
      </Button>
    </main>
  )
}
