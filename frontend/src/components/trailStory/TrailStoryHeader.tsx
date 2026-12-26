'use client'

import { ActionIcon, useComputedColorScheme, useMantineColorScheme } from '@mantine/core'
import { IconInfoCircle, IconMenu2, IconMoon, IconSun } from '@tabler/icons-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { TrailStoryLanguageMenu } from './TrailStoryLanguageMenu'

interface Props {
  isDesktop: boolean;
  infoOpen: boolean;
  /** A video is being made: switching language would throw it away. */
  locked: boolean;
  onOpenMenu: () => void;
  onNavigate: (event: React.MouseEvent, href: string) => void;
  onToggleInfo: () => void;
}

export function TrailStoryHeader({ isDesktop, infoOpen, locked, onOpenMenu, onNavigate, onToggleInfo }: Props) {
  const t = useTranslations('trail-story')
  const brand = useTranslations('landing.header')
  const { setColorScheme } = useMantineColorScheme()
  const colorScheme = useComputedColorScheme('light')

  return (
    <header className="flex h-15 shrink-0 items-center gap-1 border-0 border-b border-solid border-(--ts-border) bg-(--ts-surface) px-2">
      <ActionIcon
        variant="subtle"
        color="bright"
        size={44}
        aria-label={t('header.menu')}
        onClick={onOpenMenu}
      >
        <IconMenu2
          size={22}
          stroke={1.8}
        />
      </ActionIcon>

      {isDesktop && (
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 px-2 no-underline text-(--text-emphasis)"
          onClick={event => onNavigate(event, '/')}
        >
          <Image
            src="/logo.webp"
            alt=""
            width={100}
            height={32}
            className="h-7 w-auto dark:invert"
          />
          <span className="text-lg font-bold">{brand('brand')}</span>
        </Link>
      )}

      <h1 className="m-0 min-w-0 flex-1 truncate text-lg font-bold max-lg:text-center lg:border-0 lg:border-l lg:border-solid lg:border-(--ts-border) lg:pl-4">
        {t('title')}
      </h1>

      {isDesktop && (
        <>
          <TrailStoryLanguageMenu disabled={locked} />
          <ActionIcon
            variant="subtle"
            color="bright"
            size={44}
            aria-label={t('header.colorScheme')}
            onClick={() => setColorScheme(colorScheme === 'light' ? 'dark' : 'light')}
          >
            {colorScheme === 'light'
              ? (
                <IconMoon
                  size={22}
                  stroke={1.8}
                />
              )
              : (
                <IconSun
                  size={22}
                  stroke={1.8}
                />
              )}
          </ActionIcon>
        </>
      )}

      <ActionIcon
        autoContrast
        variant={infoOpen ? 'filled' : 'subtle'}
        color={infoOpen ? 'yellow' : 'bright'}
        size={44}
        aria-label={t('header.info')}
        aria-pressed={infoOpen}
        onClick={onToggleInfo}
      >
        <IconInfoCircle
          size={22}
          stroke={1.8}
        />
      </ActionIcon>
    </header>
  )
}
