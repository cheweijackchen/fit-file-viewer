'use client'

import { Accordion, type AccordionProps } from '@mantine/core'
import classes from './SettingsAccordion.module.scss'

/** The collapsible settings of a step: each item is its own bordered card. */
export function SettingsAccordion<Multiple extends boolean = false>(props: AccordionProps<Multiple>) {
  return (
    <Accordion<Multiple>
      variant="separated"
      radius="md"
      classNames={classes}
      {...props}
    />
  )
}
