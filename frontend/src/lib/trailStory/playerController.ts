/** How long the frame keeps being redrawn after a pause / seek, so late map tiles still show up. */
export const SETTLE_MS = 8000
export const SETTLE_INTERVAL_MS = 100
/** Longest the paused frame keeps retrying while the map has not been drawn yet (slow first load, or no map at all). */
export const FIRST_MAP_TIMEOUT_MS = 60_000
/** How often the low-frequency snapshot (`displayMs`) updates while playing. */
export const DISPLAY_INTERVAL_MS = 250

export interface PlayerTarget {
  durationMs: number;
  /** `false` = the map is not on the frame yet; keep retrying. */
  draw: (tMs: number) => boolean | void;
}

export interface PlayerSnapshot {
  isPlaying: boolean;
  /** Throttled time for text / slider labels; use `subscribeTime` for per-frame updates. */
  displayMs: number;
}

/** Framework-free playback clock and draw loop behind `useTrailStoryPlayer`. */
export function createPlayerController() {
  let target: PlayerTarget | null = null
  let timeMs = 0
  let playing = false
  let disabled = false
  let hidden = false
  let frame: number | null = null
  let lastNow: number | null = null
  let settleStart: number | null = null
  let lastSettleDraw = 0
  let lastDisplay = 0
  /** The current target has drawn its map at least once. */
  let mapShown = false
  let snapshot: PlayerSnapshot = {
    isPlaying: false,
    displayMs: 0,
  }
  const listeners = new Set<() => void>()
  const timeListeners = new Set<(tMs: number) => void>()

  function publish() {
    if (snapshot.isPlaying !== playing || snapshot.displayMs !== timeMs) {
      snapshot = {
        isPlaying: playing,
        displayMs: timeMs,
      }
      listeners.forEach(listener => listener())
    }
  }

  function emitTime() {
    timeListeners.forEach(listener => listener(timeMs))
  }

  function draw() {
    if (!target || disabled || hidden) {
      return
    }
    const drawn = target.draw(timeMs) !== false
    if (drawn && !mapShown) {
      mapShown = true
      // Its tiles still need the full settle time from here.
      settleStart = null
    }
  }

  function stop() {
    if (frame !== null) {
      cancelAnimationFrame(frame)
      frame = null
    }
  }

  function tick(now: number) {
    frame = null
    if (!target || disabled || hidden) {
      return
    }
    if (playing) {
      timeMs = Math.min(target.durationMs, timeMs + (lastNow === null ? 0 : Math.max(0, now - lastNow)))
      lastNow = now
      draw()
      emitTime()
      if (timeMs >= target.durationMs) {
        playing = false
        publish()
        settle()
        return
      }
      if (now - lastDisplay >= DISPLAY_INTERVAL_MS) {
        lastDisplay = now
        publish()
      }
    } else {
      settleStart ??= now
      if (now - lastSettleDraw >= SETTLE_INTERVAL_MS) {
        lastSettleDraw = now
        draw()
      }
      // `draw` clears `settleStart` when the map first appears.
      if (settleStart !== null && now - settleStart >= (mapShown ? SETTLE_MS : FIRST_MAP_TIMEOUT_MS)) {
        return
      }
    }
    frame = requestAnimationFrame(tick)
  }

  function run() {
    stop()
    lastNow = null
    if (target && !disabled && !hidden) {
      frame = requestAnimationFrame(tick)
    }
  }

  /** Paints now and keeps repainting for a while (paused state). */
  function settle() {
    settleStart = null
    lastSettleDraw = 0
    draw()
    run()
  }

  function refresh() {
    if (playing) {
      draw()
      run()
    } else {
      settle()
    }
  }

  function seek(tMs: number) {
    if (disabled || !Number.isFinite(tMs)) {
      return
    }
    timeMs = Math.max(0, target ? Math.min(target.durationMs, tMs) : tMs)
    emitTime()
    publish()
    refresh()
  }

  function play() {
    if (!target || disabled || playing) {
      return
    }
    if (timeMs >= target.durationMs) {
      timeMs = 0
      emitTime()
    }
    playing = true
    publish()
    refresh()
  }

  function pause() {
    if (!playing) {
      return
    }
    playing = false
    publish()
    settle()
  }

  return {
    play,
    pause,
    seek,
    toggle: () => (playing ? pause() : play()),
    getTime: () => timeMs,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** Called on every frame / seek with the current time; no React re-render involved. */
    subscribeTime(listener: (tMs: number) => void) {
      timeListeners.add(listener)
      listener(timeMs)
      return () => {
        timeListeners.delete(listener)
      }
    },
    /** Sets (or removes) what is being drawn; the position is kept and limited to the new length. */
    setTarget(next: PlayerTarget | null) {
      stop()
      target = next
      mapShown = false
      if (next) {
        timeMs = Math.min(timeMs, next.durationMs)
        emitTime()
        publish()
        refresh()
      }
    },
    setDisabled(next: boolean) {
      if (disabled === next) {
        return
      }
      disabled = next
      if (disabled) {
        playing = false
        stop()
        publish()
      } else {
        settle()
      }
    },
    setHidden(next: boolean) {
      if (hidden === next) {
        return
      }
      hidden = next
      if (hidden) {
        stop()
      } else {
        refresh()
      }
    },
    /** Back to the start and paused (a new route). */
    reset() {
      playing = false
      timeMs = 0
      emitTime()
      publish()
    },
    /** Stops the loop without forgetting the position (unmount). */
    stop,
  }
}

export type PlayerController = ReturnType<typeof createPlayerController>
