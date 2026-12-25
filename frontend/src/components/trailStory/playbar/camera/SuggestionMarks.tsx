'use client'

import { IconMountain } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { findSuggestionSlot } from '@/lib/trailStory/cameraTimeline'
import { layoutSuggestionChips } from '@/lib/trailStory/suggestionLayout'
import classes from './CameraTimeline.module.scss'
import { useSuggestionNames } from './useSuggestionNames'

/** The least a finger needs. */
const HIT_PX = 44

interface Props {
  editor: CameraViewEditor;
  data: ShareRenderData;
  contentWidth: number;
}

/** The suggested camera views: a dashed line at their time and a chip to add them with. */
export function SuggestionMarks({ editor, data, contentWidth }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const nameOf = useSuggestionNames(data)
  const { totalMs, placed, region, suggestions } = editor
  const marks = suggestions.map(suggestion => ({
    suggestion,
    name: nameOf(suggestion),
    x: (suggestion.arrivalMs / totalMs) * contentWidth,
  }))
  const chips = layoutSuggestionChips(marks, contentWidth)

  return (
    <>
      {marks.map(({ suggestion, name, x }, i) => {
        const { lane, labelled, left, width } = chips[i]
        const full = findSuggestionSlot(placed, region, suggestion.arrivalMs).kind === 'full'
        const hitWidth = Math.max(HIT_PX, width)
        const hitLeft = left - ((hitWidth - width) / 2)
        const label = t(full ? 'suggestionFull' : 'suggestion', {
          name,
          time: (suggestion.arrivalMs / 1000).toFixed(1),
        })

        return (
          // The line and the chip light up together.
          <div
            key={`${suggestion.kind}-${suggestion.routeDistanceM}`}
            className={classes.suggestion}
          >
            {/* Ends above the guidance while there is no view. */}
            <div
              aria-hidden
              className={clsx('pointer-events-none absolute top-0', placed.length ? 'bottom-0' : 'bottom-5', classes.suggestionLine)}
              style={{ left: x }}
            />
            <button
              type="button"
              aria-label={label}
              aria-disabled={full}
              title={label}
              // A swipe over it still scrolls the timeline; only a tap picks it.
              className={clsx(
                classes.mark,
                'group absolute h-11 cursor-pointer touch-pan-x border-0 bg-transparent p-0',
                lane === 0 ? 'top-0' : 'top-5',
                full && 'cursor-default opacity-50',
              )}
              style={{
                left: hitLeft,
                width: hitWidth,
              }}
              onPointerDown={event => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation()
                if (!full) {
                  editor.addSuggestion(suggestion, event.detail === 0)
                }
              }}
            >
              <span
                className={clsx('absolute top-0.5 z-1 flex h-5 items-center justify-center gap-1 rounded-md text-xs font-medium whitespace-nowrap', classes.suggestionChip)}
                style={{
                  left: left - hitLeft,
                  width,
                }}
              >
                <IconMountain
                  aria-hidden
                  size={14}
                />
                {labelled && name}
              </span>
              {!labelled && (
                <span
                  aria-hidden
                  className={clsx(
                    'pointer-events-none absolute top-0.5 z-30 hidden h-5 items-center rounded-md px-1.5 text-xs font-medium whitespace-nowrap group-hover:flex group-focus-visible:flex',
                    // Towards the middle, so the name is never cut at an end.
                    x > contentWidth / 2 ? 'right-1/2' : 'left-1/2',
                    classes.suggestionChip,
                  )}
                >
                  {name}
                </span>
              )}
            </button>
          </div>
        )
      })}
    </>
  )
}
