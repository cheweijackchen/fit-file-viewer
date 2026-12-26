'use client'

import { ActionIcon, useMantineColorScheme, useComputedColorScheme } from '@mantine/core'
import { IconSun, IconMoon } from '@tabler/icons-react'
import cx from 'clsx'
import classes from './ThemeSwitch.module.scss'

export function ThemeSwitch() {

  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('light', { getInitialValueInEffect: true })

  return (
    <ActionIcon
      variant="subtle"
      color="bright"
      size={44}
      aria-label="Toggle color scheme"
      onClick={() => setColorScheme(computedColorScheme === 'light' ? 'dark' : 'light')}
    >
      <IconSun
        className={cx(classes.icon, classes.light)}
        size={22}
        stroke={1.8}
      />
      <IconMoon
        className={cx(classes.icon, classes.dark)}
        size={22}
        stroke={1.8}
      />
    </ActionIcon>
  )
}
