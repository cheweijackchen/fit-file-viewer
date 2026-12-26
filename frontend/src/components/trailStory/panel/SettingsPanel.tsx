'use client'

import { Button, CloseButton, UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { TRAIL_STORY_STEPS, type TrailStoryStep } from '@/store/trailStory/trailStorySlice'

interface Props {
  className?: string;
  step: TrailStoryStep;
  /** Overrides the step's own description (export progress states). */
  description?: string;
  /** While a video is being made the other steps cannot be opened. */
  locked: boolean;
  onStepChange: (step: TrailStoryStep) => void;
  /** Narrow screens: a low title bar with a close button; the rest of the header scrolls with the content. */
  compact: boolean;
  /** Only offered when `compact`. */
  onClose: () => void;
  children: React.ReactNode;
}

export function SettingsPanel({ className, step, description, locked, onStepChange, compact, onClose, children }: Props) {
  const t = useTranslations('trail-story')
  const scrollRef = useRef<HTMLDivElement>(null)
  const index = TRAIL_STORY_STEPS.indexOf(step)
  const nextStep = TRAIL_STORY_STEPS[index + 1]
  const position = `${index + 1}/${TRAIL_STORY_STEPS.length}`

  // Not a `key` on the scroll area: remounting it would drop the focus on "Next".
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [step])

  const nextButton = nextStep && (
    <Button
      variant="subtle"
      color="gray"
      size="sm"
      className="-mr-2 h-8! shrink-0 px-2! enabled:text-(--mantine-color-text)! max-lg:h-9!"
      disabled={locked}
      onClick={() => onStepChange(nextStep)}
    >
      {t('next')}
    </Button>
  )
  const descriptionText = (
    <div className="min-w-0 flex-1 text-[13px] text-(--ts-muted)">{description ?? t(`steps.${step}.description`)}</div>
  )
  const stepper = (
    <div className="grid grid-cols-7 gap-1">
      {TRAIL_STORY_STEPS.map((item, i) => (
        <UnstyledButton
          key={item}
          aria-label={t('stepperItem', { step: t(`steps.${item}.name`) })}
          aria-current={item === step ? 'step' : undefined}
          disabled={locked && item !== step}
          className="flex! h-6 items-center"
          onClick={() => onStepChange(item)}
        >
          <span className={clsx('h-1 w-full rounded-full', i <= index ? 'bg-(--mantine-color-yellow-5)' : 'bg-(--ts-unplayed)')} />
        </UnstyledButton>
      ))}
    </div>
  )

  return (
    <section
      aria-label={t('panelLabel')}
      className={clsx('flex min-h-0 flex-col bg-(--ts-surface)', className)}
    >
      {compact
        ? (
          <div className="flex h-10 shrink-0 items-center gap-2 border-0 border-b border-solid border-(--ts-border) pr-1 pl-4">
            <h2 className="m-0 flex min-w-0 flex-1 items-baseline gap-2 text-sm font-bold">
              <span className="font-mono font-medium text-(--ts-muted)">{position}</span>
              {' '}
              <span className="truncate">{t(`steps.${step}.name`)}</span>
            </h2>
            <CloseButton
              size={36}
              iconSize={18}
              aria-label={t('closePanel')}
              onClick={onClose}
            />
          </div>
        )
        : (
          <div className="flex shrink-0 flex-col gap-2 border-0 border-b border-solid border-(--ts-border) px-4 pt-3 pb-2">
            <div className="flex min-h-11 items-center gap-3">
              <span className="font-mono text-sm font-medium text-(--ts-muted)">{position}</span>
              <h2 className="m-0 min-w-0 flex-1 text-xl font-bold">{t(`steps.${step}.name`)}</h2>
              {nextButton}
            </div>
            {descriptionText}
            {stepper}
          </div>
        )}
      <div
        ref={scrollRef}
        data-testid="panel-scroll"
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {compact && (
          <div className="flex flex-col gap-1 px-4 pt-2">
            <div className="flex min-h-9 items-center gap-2">
              {descriptionText}
              {nextButton}
            </div>
            {stepper}
          </div>
        )}
        <div className={clsx('px-4 pb-6', compact ? 'pt-3' : 'pt-5')}>{children}</div>
      </div>
    </section>
  )
}
