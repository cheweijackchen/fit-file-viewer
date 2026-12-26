'use client'

import { ActionIcon, Button, Title } from '@mantine/core'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef } from 'react'
import { useElementHeight } from '@/components/ActivityShareDialog/useElementHeight'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import { getNeighbours, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { ActionArea } from './ActionArea'
import type { EditorLayoutProps } from './layoutProps'
import { SettingsSheet } from './SettingsSheet'
import { TemplatePager } from './TemplatePager'
import { useReturnToAdjust } from './useKeepFocus'
import { FOCUS_RING } from '../focusRing'

interface Props extends EditorLayoutProps {
  /** The templates to step through, in the order of the wall. */
  templateIds: TrailRecapTemplateId[];
  renderNeighbour: (templateId: TrailRecapTemplateId) => ReactNode;
  onTemplateChange: (templateId: TrailRecapTemplateId) => void;
  /** To the wall, or from a finished video to its preview. */
  onBack: () => void;
}

/** Phones: covers the wall. The settings slide up from below and the picture shrinks to stay visible. */
export function PhoneLayout({
  view, templateId, templateName, live, playbar, settings, settingsFooter, actions, onAdjustDone,
  templateIds, renderNeighbour, onTemplateChange, onBack,
}: Props) {
  const t = useTranslations('trail-recap.preview')
  const rootRef = useRef<HTMLElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const playbarRef = useRef<HTMLDivElement>(null)
  const containerHeight = useElementHeight(rootRef)
  const playbarHeight = useElementHeight(playbarRef)
  const keyboardInset = useKeyboardInset(rootRef)
  const { index, previous, next } = getNeighbours(templateIds, templateId)
  const adjusting = view === 'adjust'
  const browsing = view === 'preview'
  useReturnToAdjust(rootRef, view)

  useEffect(() => {
    backRef.current?.focus({ preventScroll: true })
  }, [])

  const stepButton = (target: TrailRecapTemplateId | undefined, label: string, icon: ReactNode) => (
    <ActionIcon
      variant="default"
      size={44}
      radius="xl"
      disabled={!target}
      className={clsx(FOCUS_RING, !browsing && 'invisible')}
      aria-label={label}
      onClick={() => target && onTemplateChange(target)}
    >
      {icon}
    </ActionIcon>
  )

  return (
    <section
      ref={rootRef}
      aria-label={templateName}
      className="absolute inset-0 z-10 flex flex-col overflow-hidden bg-(--mantine-color-body)"
    >
      {!adjusting && (
        <div className="flex shrink-0 flex-col px-2 pt-1">
          <Button
            ref={backRef}
            variant="subtle"
            color="bright"
            className={clsx('h-11! self-start px-2!', FOCUS_RING, view === 'making' && 'invisible')}
            leftSection={(
              <IconChevronLeft
                aria-hidden
                size={18}
              />
            )}
            onClick={onBack}
          >
            {t(view === 'done' ? 'backToPreview' : 'back')}
          </Button>
          <div className="flex items-center justify-between gap-2 px-2">
            {stepButton(previous, t('previous'), <IconChevronLeft size={20} />)}
            <div className="min-w-0 text-center">
              <Title
                order={2}
                className="truncate text-base!"
              >
                {templateName}
              </Title>
              {browsing && index >= 0 && (
                <span className="text-xs text-(--mantine-color-dimmed) tabular-nums">
                  {t('step', {
                    current: index + 1,
                    total: templateIds.length,
                  })}
                </span>
              )}
            </div>
            {stepButton(next, t('next'), <IconChevronRight size={20} />)}
          </div>
        </div>
      )}
      <div className="min-h-0 flex-1 pt-3">
        <TemplatePager
          templateId={templateId}
          previous={previous}
          next={next}
          locked={!browsing}
          live={live}
          renderNeighbour={renderNeighbour}
          onChange={onTemplateChange}
        />
      </div>
      <div
        ref={playbarRef}
        className="shrink-0 px-4"
      >
        {playbar && <div className="pt-2">{playbar}</div>}
      </div>
      {adjusting
        ? (
          <SettingsSheet
            title={templateName}
            containerHeight={containerHeight}
            playbarHeight={playbarHeight}
            keyboardInset={keyboardInset}
            onDone={onAdjustDone}
          >
            {settings}
            {/* Scrolls with the settings: a phone has no height to spare for a fixed row. */}
            {settingsFooter && <div className="flex shrink-0">{settingsFooter}</div>}
          </SettingsSheet>
        )
        : (
          <ActionArea
            view={view}
            className="shrink-0 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            {actions}
          </ActionArea>
        )}
    </section>
  )
}
