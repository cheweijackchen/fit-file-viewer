'use client'

import { ActionIcon } from '@mantine/core'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef } from 'react'
import { getTemplateSize } from '@/lib/shareImage/templates'
import type { ShareTemplateId } from '@/lib/shareImage/types'

interface Props {
  templates: ShareTemplateId[];
  value: ShareTemplateId;
  onChange: (value: ShareTemplateId) => void;
  renderSlide: (id: ShareTemplateId) => ReactNode;
}

function isLandscape(id: ShareTemplateId): boolean {
  const { width, height } = getTemplateSize(id)
  return width > height
}

// Half of a slide's width, used so the first and last slide can reach the center.
function halfSlideWidth(id: ShareTemplateId | undefined): string {
  return id && isLandscape(id) ? 'calc(var(--land-w)/2)' : 'calc(var(--slide-h)*9/32)'
}

function centerSlide(container: HTMLElement, slide: HTMLElement, behavior: ScrollBehavior) {
  container.scrollTo({
    left: slide.offsetLeft + (slide.offsetWidth / 2) - (container.clientWidth / 2),
    behavior,
  })
}

/** Scroll-snap carousel; the slide closest to the container center is the selected template. */
export function ShareTemplateCarousel({ templates, value, onChange, renderSlide }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const containerRef = useRef<HTMLDivElement>(null)
  const slideRefs = useRef<(HTMLDivElement | null)[]>([])
  const frameRef = useRef(0)
  // Index the last arrow/dot click is heading to, so rapid clicks keep advancing.
  const targetRef = useRef<number | null>(null)
  const initialIndexRef = useRef(templates.indexOf(value))
  const index = templates.indexOf(value)

  useEffect(() => {
    const container = containerRef.current
    const slide = slideRefs.current[Math.max(0, initialIndexRef.current)]
    if (container && slide) {
      centerSlide(container, slide, 'instant')
    }
    return () => cancelAnimationFrame(frameRef.current)
  }, [])

  function scrollToIndex(next: number) {
    const clamped = Math.min(Math.max(next, 0), templates.length - 1)
    targetRef.current = clamped
    const container = containerRef.current
    const slide = slideRefs.current[clamped]
    if (container && slide) {
      centerSlide(container, slide, 'smooth')
    }
  }

  function handleScroll() {
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      const container = containerRef.current
      if (!container) {
        return
      }
      const center = container.scrollLeft + (container.clientWidth / 2)
      let nearest = 0
      let nearestDistance = Infinity
      slideRefs.current.forEach((slide, i) => {
        if (slide) {
          const distance = Math.abs(slide.offsetLeft + (slide.offsetWidth / 2) - center)
          if (distance < nearestDistance) {
            nearestDistance = distance
            nearest = i
          }
        }
      })
      if (targetRef.current === nearest) {
        targetRef.current = null
      }
      const id = templates[nearest]
      if (id && id !== value) {
        onChange(id)
      }
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <div
          ref={containerRef}
          className="relative flex snap-x snap-mandatory gap-4 overflow-x-auto py-1 items-center [--land-w:min(calc(var(--slide-h)*16/9),640px,80vw)] [--slide-h:min(52vh,560px)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={handleScroll}
          onPointerDown={() => {
            targetRef.current = null
          }}
          onWheel={() => {
            targetRef.current = null
          }}
        >
          <div
            className="shrink-0"
            style={{ width: `calc(50% - ${halfSlideWidth(templates[0])})` }}
          />
          {templates.map((id, i) => (
            <div
              key={id}
              ref={(el) => {
                slideRefs.current[i] = el
              }}
              className={clsx(
                'shrink-0 cursor-pointer snap-center rounded-md transition-all',
                isLandscape(id) ? 'w-(--land-w) aspect-video' : 'h-(--slide-h) aspect-[9/16]',
                id === value ? 'outline-2 outline-(--mantine-color-yellow-5)' : 'opacity-50 scale-95',
              )}
              onClick={() => scrollToIndex(i)}
            >
              {renderSlide(id)}
            </div>
          ))}
          <div
            className="shrink-0"
            style={{ width: `calc(50% - ${halfSlideWidth(templates.at(-1))})` }}
          />
        </div>
        <div className="absolute top-1/2 left-1 -translate-y-1/2">
          <ActionIcon
            variant="default"
            radius="xl"
            visibleFrom="md"
            disabled={index <= 0}
            aria-label={t('prevTemplate')}
            onClick={() => scrollToIndex((targetRef.current ?? index) - 1)}
          >
            <IconChevronLeft size={18} />
          </ActionIcon>
        </div>
        <div className="absolute top-1/2 right-1 -translate-y-1/2">
          <ActionIcon
            variant="default"
            radius="xl"
            visibleFrom="md"
            disabled={index >= templates.length - 1}
            aria-label={t('nextTemplate')}
            onClick={() => scrollToIndex((targetRef.current ?? index) + 1)}
          >
            <IconChevronRight size={18} />
          </ActionIcon>
        </div>
      </div>
      <div className="flex justify-center">
        {templates.map((id, i) => (
          <button
            key={id}
            type="button"
            aria-label={t('goToTemplate', { name: t(`templates.${id}`) })}
            aria-current={id === value}
            className="flex size-6 cursor-pointer items-center justify-center border-0 bg-transparent p-0"
            onClick={() => scrollToIndex(i)}
          >
            <span
              className={clsx(
                'size-2 rounded-full',
                id === value ? 'bg-(--mantine-color-yellow-5)' : 'bg-(--mantine-color-gray-5)',
              )}
            />
          </button>
        ))}
      </div>
      <p className="m-0 text-center text-sm font-medium">{t(`templates.${value}`)}</p>
    </div>
  )
}
