'use client'

import { Slider, type SliderProps } from '@mantine/core'
import { useEffect, useRef } from 'react'

interface Props extends SliderProps {
  /** Read out instead of the bare number. */
  valueText: string;
}

/** A slider over named levels. Mantine's thumb takes no extra attributes, so `aria-valuetext` is set on the node. */
export function LevelSlider({ valueText, ...props }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.querySelector('[role="slider"]')?.setAttribute('aria-valuetext', valueText)
  })

  return (
    <Slider
      ref={ref}
      label={null}
      {...props}
    />
  )
}
