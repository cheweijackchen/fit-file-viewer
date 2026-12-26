'use client'

import {
  Drawer,
  SegmentedControl,
  UnstyledButton,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core'
import { useLocale, useTranslations } from 'next-intl'
import classes from '@/app/components/AppHeader.module.scss'
import { DrawerToolGroup } from '@/app/components/DrawerToolGroup'
import { TOOL_GROUPS } from '@/app/components/toolGroups'
import { useSwitchLocale } from '@/hooks/useSwitchLocale'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

const CURRENT_HREF = '/trail-story'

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
    // Already on this page: only close, so a video being made is not at risk.
    if (href === CURRENT_HREF) {
      event.preventDefault()
    } else {
      onNavigate(event, href)
    }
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
        body: 'flex min-h-0 flex-1 flex-col',
      }}
      onClose={onClose}
    >
      <div className="-mx-(--mantine-spacing-md) min-h-0 flex-1 overflow-y-auto">
        {/* A column of its own: as direct flex children of the scroller, the groups would shrink. */}
        <div className="flex flex-col">
          <UnstyledButton
            className={classes.link}
            component={Link}
            href="/"
            onClick={(event: React.MouseEvent) => handleLinkClick(event, '/')}
          >
            {t('home')}
          </UnstyledButton>
          {TOOL_GROUPS.map(group => (
            <DrawerToolGroup
              key={group.key}
              group={group}
              currentHref={CURRENT_HREF}
              onLinkClick={handleLinkClick}
            />
          ))}
          <UnstyledButton
            className={classes.link}
            component={Link}
            href="/about"
            onClick={(event: React.MouseEvent) => handleLinkClick(event, '/about')}
          >
            {landing('header.about')}
          </UnstyledButton>
        </div>
      </div>

      {!isDesktop && (
        <div className="flex shrink-0 flex-col gap-3 pt-4">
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
