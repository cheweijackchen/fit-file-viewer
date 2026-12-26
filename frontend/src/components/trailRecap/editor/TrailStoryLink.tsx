'use client'

import { Button, Modal } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconArrowRight } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import { toTrailStorySettings } from '@/lib/trailRecap/toTrailStory'
import type { TrailStoryTemplateId } from '@/lib/trailStory/settings'
import { useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { FOCUS_RING } from '../focusRing'

interface Props {
  templateId: TrailStoryTemplateId;
}

/** Takes the route and the look to Trail Story for finer camera work; asks before replacing a route there. */
export function TrailStoryLink({ templateId }: Props) {
  const t = useTranslations('trail-recap.toTrailStory')
  const router = useRouter()
  const route = useTrailRecapStore.use.route()
  const settings = useTrailRecapStore.use.settings()
  const existingRoute = useTrailStoryStore.use.route()
  const { setRoute, updateSettings } = useTrailStoryActions()
  const [confirming, confirm] = useDisclosure(false)

  function open() {
    if (!route) {
      return
    }
    // In this order: a new route overwrites the title and length.
    setRoute(route)
    updateSettings(toTrailStorySettings(templateId, route.data, settings))
    router.push('/trail-story')
  }

  return (
    <>
      <Button
        variant="transparent"
        color="gray"
        size="xs"
        rightSection={(
          <IconArrowRight
            aria-hidden
            size={16}
          />
        )}
        // The label may wrap on narrow panels rather than be cut off.
        className={clsx('h-auto! min-h-11 max-w-full border-x-0! px-0! font-normal! text-(--mantine-color-gray-7)! hover:text-(--mantine-color-text)! dark:text-(--mantine-color-dark-1)! dark:hover:text-(--mantine-color-white)!', FOCUS_RING)}
        classNames={{ label: 'whitespace-normal text-left' }}
        onClick={existingRoute ? confirm.open : open}
      >
        {t('link')}
      </Button>
      <Modal
        centered
        opened={confirming}
        title={<span className="font-bold">{t('title')}</span>}
        withCloseButton={false}
        onClose={confirm.close}
      >
        <div className="flex flex-col gap-4">
          <div className="text-sm wrap-anywhere">{t('text', { name: existingRoute?.name ?? '' })}</div>
          <div className="flex justify-end gap-2">
            <Button
              data-autofocus
              variant="default"
              onClick={confirm.close}
            >
              {t('cancel')}
            </Button>
            <Button
              color="red"
              onClick={open}
            >
              {t('confirm')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
