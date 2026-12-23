'use client'

import {
  Divider,
  Drawer,
  NavLink,
  SegmentedControl,
  Text,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core'
import {
  IconBrandGithub,
  IconFileAnalytics,
  IconHome,
  IconMap,
  IconMountain,
  IconRoute,
} from '@tabler/icons-react'
import { useLocale, useTranslations } from 'next-intl'
import { useSwitchLocale } from '@/hooks/useSwitchLocale'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

const TOOLS = [
  {
    key: 'fitFileViewer',
    href: '/fit-file-viewer',
    icon: IconFileAnalytics,
  },
  {
    key: 'peaksTracker',
    href: '/peaks',
    icon: IconMountain,
  },
  {
    key: 'hikingTrailPlanner',
    href: '/hiking-trail-planner',
    icon: IconRoute,
  },
  {
    key: 'trailMap',
    href: '/map',
    icon: IconMap,
  },
] as const

const GITHUB_URL = 'https://github.com/cheweijackchen/trail-kit'

interface Props {
  opened: boolean;
  isDesktop: boolean;
  /** A video is being made: switching language would throw it away. */
  locked: boolean;
  onClose: () => void;
  onNavigate: (event: React.MouseEvent, href: string) => void;
}

export function TrailStoryNavDrawer({ opened, isDesktop, locked, onClose, onNavigate }: Props) {
  const t = useTranslations('trail-story.drawer')
  const landing = useTranslations('landing')
  const locale = useLocale() as Locale
  const switchLocale = useSwitchLocale()
  const { setColorScheme } = useMantineColorScheme()
  const colorScheme = useComputedColorScheme('light')

  function handleLinkClick(event: React.MouseEvent, href: string) {
    onNavigate(event, href)
    onClose()
  }

  return (
    <Drawer
      opened={opened}
      size={320}
      title={<span className="font-bold">{landing('header.brand')}</span>}
      closeButtonProps={{ 'aria-label': t('close') }}
      classNames={{
        content: 'flex! flex-col',
        body: 'flex flex-1 flex-col',
      }}
      onClose={onClose}
    >
      <Text
        size="xs"
        fw={700}
        c="dimmed"
        className="mb-1"
      >
        {t('tools')}
      </Text>
      <NavLink
        component={Link}
        href="/"
        label={t('home')}
        leftSection={<IconHome size={18} />}
        onClick={(event: React.MouseEvent) => handleLinkClick(event, '/')}
      />
      {TOOLS.map(tool => (
        <NavLink
          key={tool.key}
          component={Link}
          href={tool.href}
          label={landing(`header.toolsDropdown.${tool.key}.title`)}
          leftSection={<tool.icon size={18} />}
          onClick={(event: React.MouseEvent) => handleLinkClick(event, tool.href)}
        />
      ))}

      <Divider my="sm" />
      <Text
        size="xs"
        fw={700}
        c="dimmed"
        className="mb-1"
      >
        {t('project')}
      </Text>
      <NavLink
        component="a"
        href={GITHUB_URL}
        target="_blank"
        rel="noreferrer"
        label={landing('footer.nav.resources.links.github')}
        leftSection={<IconBrandGithub size={18} />}
      />

      {!isDesktop && (
        <div className="mt-auto flex flex-col gap-3 pt-4">
          <SegmentedControl
            fullWidth
            aria-label={landing('header.language')}
            disabled={locked}
            value={locale}
            data={[
              {
                label: 'English',
                value: 'en-US',
              },
              {
                label: '中文',
                value: 'zh-TW',
              },
            ]}
            onChange={value => switchLocale(value as Locale)}
          />
          <SegmentedControl
            fullWidth
            aria-label={landing('header.appearance')}
            value={colorScheme}
            data={[
              {
                label: landing('header.theme.light'),
                value: 'light',
              },
              {
                label: landing('header.theme.dark'),
                value: 'dark',
              },
            ]}
            onChange={value => setColorScheme(value as 'light' | 'dark')}
          />
        </div>
      )}
    </Drawer>
  )
}
