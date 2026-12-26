'use client'

import { Button } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import type { ViewSlot } from '@/lib/trailStory/cameraTimeline'
import { AdjustHint } from './AdjustHint'

const ADD_MESSAGES: Record<ViewSlot['kind'], 'add' | 'addNearby' | 'addFull'> = {
  here: 'add',
  nearby: 'addNearby',
  inside: 'add',
  full: 'addFull',
}

interface Props {
  /** Positioned by the timeline, which keeps it over the playhead. */
  addRef: React.Ref<HTMLDivElement>;
  editor: CameraViewEditor;
  slotKind: ViewSlot['kind'];
  isPlaying: boolean;
  compact: boolean;
}

/** The timeline's top row: adding at the playhead, or what to do with the selected view. */
export function TimelineToolbar({ addRef, editor, slotKind, isPlaying, compact }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const { placed, selected, raised } = editor

  return (
    <div className="relative h-9">
      <div
        ref={addRef}
        data-add-view
        // On a view there is nothing to add; the block itself says so.
        className={clsx('absolute top-0.5 left-0 w-max lg:top-1', (selected || slotKind === 'inside') && 'invisible')}
      >
        <Button
          size="xs"
          radius="xl"
          // 44px to the touch through the pseudo element, 1px more than it looks as it is placed inside the border.
          className="relative h-8! overflow-visible! after:absolute after:inset-x-0 after:-top-[11px] after:-bottom-[3px] lg:h-7! lg:after:-top-[13px] lg:after:-bottom-[5px]"
          classNames={{ root: 'disabled:bg-(--mantine-color-dark-4)! disabled:text-(--mantine-color-gray-4)!' }}
          disabled={slotKind === 'inside' || slotKind === 'full' || isPlaying}
          leftSection={(
            <IconPlus
              aria-hidden
              size={16}
            />
          )}
          onClick={event => editor.add(event.detail === 0)}
        >
          {t(isPlaying ? 'addPlaying' : ADD_MESSAGES[slotKind])}
        </Button>
      </div>
      {/* Outside the scroller: it stays put when the timeline is scrolled. */}
      {selected && (
        <AdjustHint
          className="absolute inset-0"
          index={placed.findIndex(view => view.id === selected.id) + 1}
          compact={compact}
          raised={raised}
          onDelete={fromKeyboard => editor.remove(selected.id, fromKeyboard)}
          onDone={editor.deselect}
        />
      )}
    </div>
  )
}
