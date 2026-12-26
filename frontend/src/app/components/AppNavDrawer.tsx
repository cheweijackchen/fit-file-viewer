'use client'

import {
  Button,
  Center,
  Divider,
  Drawer,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
} from '@mantine/core'
import { useComputedColorScheme, useMantineColorScheme } from '@mantine/core'
import { IconMoon, IconSun } from '@tabler/icons-react'
import Image from 'next/image'
import NextLink from 'next/link'
import { useTranslations } from 'next-intl'
import { useLocale } from 'next-intl'
import { useSwitchLocale } from '@/hooks/useSwitchLocale'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import classes from './AppHeader.module.scss'
import { DrawerToolGroup } from './DrawerToolGroup'
import { TOOL_GROUPS } from './toolGroups'

interface Props {
  opened: boolean;
  onClose: () => void;
}

export function AppNavDrawer({ opened, onClose }: Props) {
  const t = useTranslations('landing')

  const locale = useLocale() as Locale
  const switchLocale = useSwitchLocale()
  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('light', { getInitialValueInEffect: true })

  return (
    <Drawer.Root
      opened={opened}
      size="100%"
      hiddenFrom="lg"
      zIndex={1000000}
      onClose={onClose}
    >
      <Drawer.Overlay />
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>
            <NextLink
              href="/"
              className="flex items-center gap-2 no-underline"
              onClick={onClose}
            >
              <Image
                src="/logo.webp"
                alt="TrailKit"
                width={100}
                height={32}
                className="h-7 w-auto dark:invert"
              />
              <Text
                fw={700}
                size="md"
                style={{
                  letterSpacing: -0.5,
                  color: 'var(--text-emphasis)' 
                }}
              >
                {t('header.brand')}
              </Text>
            </NextLink>
          </Drawer.Title>
          <Drawer.CloseButton />
        </Drawer.Header>
        <Drawer.Body>
          <ScrollArea
            h="calc(100vh - 80px)"
            mx="-md"
          >
            <Stack
              mih="calc(100vh - 80px)"
              gap={0}
            >
              {TOOL_GROUPS.map(group => (
                <DrawerToolGroup
                  key={group.key}
                  group={group}
                />
              ))}

              <Button
                component={Link}
                href="/about"
                variant="subtle"
                c="bright"
                className={classes.link}
                onClick={onClose}
              >
                {t('header.about')}
              </Button>
              <div className="mt-auto">
                <Divider my="sm" />

                <Stack
                  gap="sm"
                  px="md"
                >
                  <Stack gap={6}>
                    <Text
                      size="xs"
                      c="dimmed"
                      tt="uppercase"
                      fw={600}
                      lts={0.5}
                    >
                      {t('header.language')}
                    </Text>
                    <SegmentedControl
                      fullWidth
                      value={locale}
                      data={[
                        {
                          label: 'English',
                          value: 'en-US' 
                        },
                        {
                          label: '中文',
                          value: 'zh-TW' 
                        },
                      ]}
                      onChange={v => switchLocale(v as Locale)}
                    />
                  </Stack>

                  <Stack gap={6}>
                    <Text
                      size="xs"
                      c="dimmed"
                      tt="uppercase"
                      fw={600}
                      lts={0.5}
                    >
                      {t('header.appearance')}
                    </Text>
                    <SegmentedControl
                      fullWidth
                      value={computedColorScheme}
                      data={[
                        {
                          label: (
                            <Center>
                              <IconSun size={14} />
                              {t('header.theme.light')}
                            </Center>
                          ),
                          value: 'light',
                        },
                        {
                          label: (
                            <Center>
                              <IconMoon size={14} />
                              {t('header.theme.dark')}
                            </Center>
                          ),
                          value: 'dark',
                        },
                      ]}
                      onChange={v => setColorScheme(v as 'light' | 'dark')}
                    />
                  </Stack>
                </Stack>
              </div>
            </Stack>

            {/* <Divider mb="sm" />

            <Group
              grow
              justify="center"
              pb="xl"
              px="md"
            >
              <Button
                component={Link}
                href="/fit-file-viewer"
                color="yellow"
                radius="xl"
                onClick={onClose}
              >
                {t('header.getStarted')}
              </Button>
            </Group> */}
          </ScrollArea>
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  )
}
