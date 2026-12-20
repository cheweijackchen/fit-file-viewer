'use client'

import { ActionIcon } from '@mantine/core'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef } from 'react'

export interface ShareCarouselItem {
  id: string;
  /** Slide shape: landscape 16:9, otherwise portrait 9:16. */
  landscape: boolean;
  /** Already translated name, shown under the carousel and in the dot labels. */
  label: string;
}

interface Props {
  items: ShareCarouselItem[];
  value: string;
  onChange: (value: string) => void;
  renderSlide: (id: string) => ReactNode;
  /** Shown at the right of the template name row (e.g. the Image / Video toggle). */
  labelAction?: ReactNode;
}

// Half of a slide's width, used so the first and last slide can reach the center.
function halfSlideWidth(item: ShareCarouselItem | undefined): string {
  return item?.landscape ? 'calc(var(--land-w)/2)' : 'calc(var(--slide-h)*9/32)'
}

function centerSlide(container: HTMLElement, slide: HTMLElement, behavior: ScrollBehavior) {
  container.scrollTo({
    left: slide.offsetLeft + (slide.offsetWidth / 2) - (container.clientWidth / 2),
    behavior,
  })
}

/** Scroll-snap carousel; the slide closest to the container center is the selected template. */
export function ShareTemplateCarousel({ items, value, onChange, renderSlide, labelAction }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const containerRef = useRef<HTMLDivElement>(null)
  const slideRefs = useRef<(HTMLDivElement | null)[]>([])
  const frameRef = useRef(0)
  // Index the last arrow/dot click is heading to, so rapid clicks keep advancing.
  const targetRef = useRef<number | null>(null)
  const initialIndexRef = useRef(items.findIndex(item => item.id === value))
  const index = items.findIndex(item => item.id === value)

  useEffect(() => {
    const container = containerRef.current
    const slide = slideRefs.current[Math.max(0, initialIndexRef.current)]
    if (container && slide) {
      centerSlide(container, slide, 'instant')
    }
    return () => cancelAnimationFrame(frameRef.current)
  }, [])

  function scrollToIndex(next: number) {
    const clamped = Math.min(Math.max(next, 0), items.length - 1)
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
      const id = items[nearest]?.id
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
          className="relative flex snap-x snap-mandatory gap-4 overflow-x-auto py-1.5 items-center [--land-w:min(calc(var(--slide-h)*16/9),640px,80vw)] [--slide-h:min(52vh,560px)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={handleScroll}
          onPointerDown={() => {
            targetRef.current = null
          }}
          onWheel={() => {
            targetRef.current = null
          }}
        >
          <div
            className="shrink-0 self-stretch"
            style={{ width: `calc(50% - ${halfSlideWidth(items[0])})` }}
          />
          {items.map(({ id, landscape }, i) => (
            <div
              key={id}
              ref={(el) => {
                slideRefs.current[i] = el
              }}
              className={clsx(
                'shrink-0 cursor-pointer snap-center rounded-(--mantine-radius-md) transition-all',
                landscape ? 'w-(--land-w) aspect-video' : 'h-(--slide-h) aspect-[9/16]',
                id === value ? 'outline-3 outline-(--mantine-color-yellow-5)' : 'opacity-50 scale-95',
              )}
              onClick={() => scrollToIndex(i)}
            >
              {renderSlide(id)}
            </div>
          ))}
          <div
            className="shrink-0 self-stretch"
            style={{ width: `calc(50% - ${halfSlideWidth(items.at(-1))})` }}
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
            disabled={index >= items.length - 1}
            aria-label={t('nextTemplate')}
            onClick={() => scrollToIndex((targetRef.current ?? index) + 1)}
          >
            <IconChevronRight size={18} />
          </ActionIcon>
        </div>
      </div>
      <div className="flex justify-center">
        {items.map(({ id, label }, i) => (
          <button
            key={id}
            type="button"
            aria-label={t('goToTemplate', { name: label })}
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
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="m-0 min-w-0 truncate text-sm font-medium">{items[index]?.label}</p>
        {labelAction}
      </div>
    </div>
  )
}
