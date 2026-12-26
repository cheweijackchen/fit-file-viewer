'use client'

import {
  Box,
  Burger,
  Button,
  Container,
  Group,
  Text,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { ThemeSwitch } from '@/components/ThemeSwitch'
import { Link } from '@/i18n/navigation'
import classes from './AppHeader.module.scss'
import { useAppHeaderCta } from './AppHeaderCtaContext'
import { AppNavDrawer } from './AppNavDrawer'
import { HeaderToolMenu } from './HeaderToolMenu'
import { TOOL_GROUPS } from './toolGroups'

export function AppHeader() {
  const t = useTranslations('landing')
  const [drawerOpened, { toggle: toggleDrawer, close: closeDrawer }] = useDisclosure(false)
  const cta = useAppHeaderCta()

  return (
    <>
      <header
        className="h-15 w-full"
        style={{
          backgroundColor: 'var(--mantine-color-body)',
          borderBottom: '1px solid light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-4))',
        }}
      >
        <Container
          size="xl"
          h="100%"
        >
          <Group
            justify="space-between"
            wrap="nowrap"
            h="100%"
          >
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2.5 no-underline"
            >
              <Image
                src="/logo.webp"
                alt="TrailKit"
                width={100}
                height={32}
                className="h-8 w-auto dark:invert"
              />
              <Text
                fw={700}
                size="lg"
                style={{
                  letterSpacing: -0.5,
                  color: 'var(--text-emphasis)',
                }}
              >
                {t('header.brand')}
              </Text>
            </Link>

            <Group
              h="100%"
              gap={0}
              wrap="nowrap"
              visibleFrom="lg"
            >
              {TOOL_GROUPS.map(group => (
                <HeaderToolMenu
                  key={group.key}
                  group={group}
                />
              ))}

              <Button
                component="a"
                href="#"
                variant="subtle"
                c="bright"
                className={classes.link}
                onClick={e => e.preventDefault()}
              >
                {t('header.about')}
              </Button>
            </Group>

            <Group wrap="nowrap">
              <Box visibleFrom="lg">
                <div className="flex items-center gap-1">
                  <LanguageSwitcher />
                  <ThemeSwitch />
                </div>
              </Box>
              {cta}
              <Burger
                hiddenFrom="lg"
                aria-label="Toggle navigation"
                opened={drawerOpened}
                onClick={toggleDrawer}
              />
            </Group>
          </Group>
        </Container>
      </header>

      <AppNavDrawer
        opened={drawerOpened}
        onClose={closeDrawer}
      />
    </>
  )
}
