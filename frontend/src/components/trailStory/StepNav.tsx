'use client'

import { UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { TRAIL_STORY_STEPS, type TrailStoryStep } from '@/store/trailStory/trailStorySlice'
import { STEP_ICONS } from './steps'

interface Props {
  className?: string;
  activeStep: TrailStoryStep | null;
  /** While a video is being made only the export step can be opened. */
  locked: boolean;
  onSelect: (step: TrailStoryStep) => void;
}

export function StepNav({ className, activeStep, locked, onSelect }: Props) {
  const t = useTranslations('trail-story')

  return (
    <nav
      aria-label={t('stepsLabel')}
      className={clsx(
        'flex shrink-0 gap-1 bg-(--ts-surface) border-(--ts-border) border-solid border-0',
        'lg:w-20 lg:flex-col lg:overflow-y-auto lg:border-r lg:p-2 max-lg:border-t max-lg:px-1 max-lg:py-1 max-[22.5rem]:gap-0! max-[22.5rem]:px-0!',
        className,
      )}
    >
      {TRAIL_STORY_STEPS.map((step) => {
        const StepIcon = STEP_ICONS[step]
        const active = step === activeStep
        return (
          <UnstyledButton
            key={step}
            data-step={step}
            aria-pressed={active}
            disabled={locked && step !== 'export'}
            className={clsx(
              'flex! shrink-0 flex-col items-center justify-center gap-1 rounded-md! whitespace-nowrap',
              'text-xs! font-medium! transition-colors max-[22.5rem]:text-[10px]! disabled:opacity-40 disabled:cursor-not-allowed! lg:h-16 max-lg:h-14 max-lg:min-w-0 max-lg:flex-1',
              active
                ? 'bg-(--mantine-color-yellow-5)! text-(--mantine-color-white)! enabled:hover:bg-(--mantine-color-yellow-6)!'
                : 'enabled:hover:bg-(--ts-inset)!',
            )}
            onClick={() => onSelect(step)}
          >
            <StepIcon
              aria-hidden
              size={22}
              stroke={1.8}
            />
            {t(`steps.${step}.name`)}
          </UnstyledButton>
        )
      })}
    </nav>
  )
}
