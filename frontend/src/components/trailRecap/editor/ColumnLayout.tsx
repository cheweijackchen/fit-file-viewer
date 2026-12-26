'use client'

import { Button, Title } from '@mantine/core'
import { IconAdjustmentsHorizontal } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import { isVideoTemplateId } from '@/lib/trailRecap/templates'
import { ActionArea } from './ActionArea'
import { ColumnPreview } from './ColumnPreview'
import type { EditorLayoutProps } from './layoutProps'
import { SettingsPanel } from './SettingsPanel'
import { useReturnToAdjust } from './useKeepFocus'
import { COMPACT_BUTTON } from '../compactButton'
import { FOCUS_RING } from '../focusRing'

/**
 * Desktop: the column beside the template wall. While adjusting, picture and settings stand side by side if the
 * column (not the window) is wide enough, else the settings go below. The picture keeps its place in the tree, so
 * switching does not start it anew.
 */
export function ColumnLayout({ view, templateId, templateName, live, playbar, settings, settingsFooter, actions, onAdjust, onAdjustDone }: EditorLayoutProps) {
  const t = useTranslations('trail-recap.preview')
  const adjusting = view === 'adjust'
  const rootRef = useRef<HTMLElement>(null)
  useReturnToAdjust(rootRef, view)

  return (
    <aside
      ref={rootRef}
      className="@container col-start-2 row-start-1 min-h-0 min-w-0 overflow-y-auto border-l border-(--mantine-color-default-border)"
    >
      <div className={clsx('flex h-full flex-col', adjusting && '@min-[600px]:flex-row')}>
        <div
          className={clsx(
            'flex min-w-0 flex-col gap-3 px-6 py-5 [container-type:inline-size]',
            adjusting
              ? [
                'min-h-64 shrink @min-[600px]:min-h-0 @min-[600px]:flex-1 @min-[600px]:[--preview-max:100cqw]',
                isVideoTemplateId(templateId) ? '[--preview-max:12.5rem]' : '[--preview-max:14.75rem]',
              ]
              : 'min-h-0 flex-1 [--preview-max:100cqw]',
          )}
        >
          <ColumnPreview templateId={templateId}>{live}</ColumnPreview>
          {playbar && <div className="shrink-0">{playbar}</div>}
          {!adjusting && (
            <div className="flex shrink-0 flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <Title
                  order={2}
                  className="min-w-0 truncate! text-base!"
                >
                  {templateName}
                </Title>
                {/* Kept while making, so the row does not change its height. */}
                <Button
                  data-opens-adjust
                  variant="default"
                  disabled={view === 'making'}
                  className={clsx(COMPACT_BUTTON, FOCUS_RING, 'shrink-0 px-3!', view === 'making' && 'invisible')}
                  leftSection={(
                    <IconAdjustmentsHorizontal
                      aria-hidden
                      size={18}
                    />
                  )}
                  onClick={onAdjust}
                >
                  {t('adjust')}
                </Button>
              </div>
              <ActionArea view={view}>{actions}</ActionArea>
            </div>
          )}
        </div>
        {adjusting && (
          <SettingsPanel
            className="flex min-h-56 flex-1 flex-col border-t border-(--mantine-color-default-border) px-2 pt-1 @min-[600px]:min-h-0 @min-[600px]:w-[clamp(20rem,45%,25rem)] @min-[600px]:flex-none @min-[600px]:border-t-0 @min-[600px]:border-l @min-[600px]:px-0 @min-[600px]:pt-2"
            title={templateName}
            footer={settingsFooter}
            onDone={onAdjustDone}
          >
            {settings}
          </SettingsPanel>
        )}
      </div>
    </aside>
  )
}
