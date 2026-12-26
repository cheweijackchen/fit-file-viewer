'use client'

import { clampSheetOffset, getSnapOffset, resolveSheetSnap, type SheetSnap } from '@/lib/bottomSheet'
import { useSheetDrag } from './useSheetDrag'

interface Options {
  /** Distance between the half and the collapsed position (px). */
  travel: number;
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
}

/** Two-snap bottom sheet state; the drag handlers belong on the handle / header only. */
export function useBottomSheet({ travel, snap, onSnapChange }: Options) {
  const { deltaY, dragHandlers } = useSheetDrag(release => onSnapChange(resolveSheetSnap({
    ...release,
    from: snap,
    travel,
  })))
  const restOffset = getSnapOffset(snap, travel)

  function toggle() {
    onSnapChange(snap === 'half' ? 'collapsed' : 'half')
  }

  return {
    dragging: deltaY !== null,
    offset: deltaY === null ? restOffset : clampSheetOffset(restOffset + deltaY, travel),
    toggle,
    dragHandlers,
  }
}
