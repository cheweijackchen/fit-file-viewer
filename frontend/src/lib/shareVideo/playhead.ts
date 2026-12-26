export interface PlayheadState {
  timeMs: number;
  playing: boolean;
  /** Not started yet: the preview shows the finished picture instead of the almost empty first frame. */
  cover: boolean;
}

interface PlayheadOptions {
  /** Plays from the start by itself; else it stays on the cover until it is played or dragged. */
  autoPlay?: boolean;
  /** Goes on from the start at the end; else it stops there, and playing starts over. */
  loop?: boolean;
}

/**
 * Position of a video preview.
 * It outlives the renderers (every option change makes a new one), so changing an option does not move it.
 */
export function createPlayhead({ autoPlay = false, loop = false }: PlayheadOptions = {}) {
  let state: PlayheadState = {
    timeMs: 0,
    playing: autoPlay,
    cover: !autoPlay,
  }
  const listeners = new Set<() => void>()

  function set(next: PlayheadState) {
    if (next.timeMs !== state.timeMs || next.playing !== state.playing || next.cover !== state.cover) {
      state = next
      listeners.forEach(listener => listener())
    }
  }

  function pause() {
    set({
      ...state,
      playing: false,
    })
  }

  function seek(timeMs: number, durationMs: number) {
    set({
      timeMs: Math.min(durationMs, Math.max(0, timeMs)),
      playing: false,
      cover: false,
    })
  }

  return {
    getTime: () => state.timeMs,
    isPlaying: () => state.playing,
    isCover: () => state.cover,
    play(durationMs: number) {
      set({
        timeMs: state.timeMs >= durationMs ? 0 : state.timeMs,
        playing: true,
        cover: false,
      })
    },
    pause,
    /** Dragging the position holds the picture there. */
    seek,
    /** Leaves the cover for a held frame on the way, for settings that do not show in the finished picture. */
    showOnTheWay(durationMs: number) {
      if (state.cover) {
        seek(durationMs / 2, durationMs)
      }
    },
    /** Moves on by the time that passed on screen. */
    advance(deltaMs: number, durationMs: number) {
      const next = state.timeMs + Math.max(0, deltaMs)
      set({
        timeMs: loop ? next % durationMs : Math.min(durationMs, next),
        playing: loop || next < durationMs,
        cover: false,
      })
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type Playhead = ReturnType<typeof createPlayhead>
