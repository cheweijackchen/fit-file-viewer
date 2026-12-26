import type { CameraOrbit } from '@/lib/shareVideo/flyover/cameraViews'
import type { StageView } from '@/lib/shareVideo/types'

/** How long the frame keeps being redrawn after a pause / seek, so late map tiles still show up. */
export const SETTLE_MS = 8000
export const SETTLE_INTERVAL_MS = 100
/** Longest the paused frame keeps retrying while the map has not been drawn yet (slow first load, or no map at all). */
export const FIRST_MAP_TIMEOUT_MS = 60_000
/** How often the low-frequency snapshot (`displayMs`) updates while playing. */
export const DISPLAY_INTERVAL_MS = 250

export interface PlayerDrawState {
  playing: boolean;
  /** Free view; null = the video's own camera. */
  view: StageView | null;
  /** A camera view being adjusted, drawn in place of the video's orbit; absent = none. */
  adjust?: CameraOrbit;
}

export interface PlayerTarget {
  durationMs: number;
  /** `false` = the map is not on the frame yet; keep retrying. */
  draw: (tMs: number, state: PlayerDrawState) => boolean | void;
  /** The video's camera at `tMs`; where a free view starts. Absent = no free view. */
  viewAt?: (tMs: number) => StageView;
}

export type OrientationListener = (bearingDeg: number, pitchDeg: number) => void

export interface PlayerSnapshot {
  isPlaying: boolean;
  /** Throttled time for text / slider labels; use `subscribeTime` for per-frame updates. */
  displayMs: number;
  /** A free view can be started: paused, the map is drawn and nothing else owns it. */
  canExplore: boolean;
  isFreeView: boolean;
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
  let view: StageView | null = null
  let adjust: CameraOrbit | null = null
  let snapshot: PlayerSnapshot = {
    isPlaying: false,
    displayMs: 0,
    canExplore: false,
    isFreeView: false,
  }
  const listeners = new Set<() => void>()
  const timeListeners = new Set<(tMs: number) => void>()
  const orientationListeners = new Set<OrientationListener>()

  function canExplore() {
    return !!target?.viewAt && mapShown && !playing && !disabled
  }

  function publish() {
    const next: PlayerSnapshot = {
      isPlaying: playing,
      displayMs: timeMs,
      canExplore: canExplore(),
      isFreeView: view !== null,
    }
    if (Object.entries(next).some(([key, value]) => snapshot[key as keyof PlayerSnapshot] !== value)) {
      snapshot = next
      listeners.forEach(listener => listener())
    }
  }

  function emitTime() {
    timeListeners.forEach(listener => listener(timeMs))
  }

  /** The camera on screen: the free view, else the video's own. */
  function emitOrientation() {
    if (!orientationListeners.size) {
      return
    }
    const camera = view ?? adjust ?? target?.viewAt?.(timeMs)
    if (camera) {
      orientationListeners.forEach(listener => listener(camera.bearingDeg, camera.pitchDeg))
    }
  }

  function draw() {
    if (!target || disabled || hidden) {
      return
    }
    const drawn = target.draw(timeMs, {
      playing,
      view,
      ...(adjust && { adjust }),
    }) !== false
    emitOrientation()
    if (drawn && !mapShown) {
      mapShown = true
      // Its tiles still need the full settle time from here.
      settleStart = null
      publish()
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
    view = null
    timeMs = Math.max(0, target ? Math.min(target.durationMs, tMs) : tMs)
    emitTime()
    publish()
    if (playing) {
      refresh()
    } else {
      // One draw for all the seeks of this task (see `scheduleDraw`).
      scheduleDraw()
    }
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
    view = null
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

  /** Starts or changes the free view; drawn once on the next frame however often it is called. */
  function moveView(update: (current: StageView) => StageView) {
    const current = view ?? (canExplore() ? target?.viewAt?.(timeMs) : null)
    if (!current || playing || disabled) {
      return
    }
    view = update(current)
    publish()
    scheduleDraw()
  }

  /** Draws on the next frame, never within this task: two cameras drawn in one task trip a MapLibre tile race. */
  function scheduleDraw() {
    settleStart = null
    lastSettleDraw = -Infinity
    if (frame === null) {
      run()
    }
  }

  function setAdjust(next: CameraOrbit | null) {
    if (adjust || next) {
      adjust = next
      scheduleDraw()
    }
  }

  function exitView() {
    if (view) {
      view = null
      publish()
      refresh()
    }
  }

  return {
    play,
    pause,
    seek,
    moveView,
    exitView,
    setAdjust,
    scheduleDraw,
    /** The free view on screen, if any. */
    getView: () => view,
    /** Draws again, e.g. after the canvas has to change size. */
    redraw: refresh,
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
    /** Called on every draw with the bearing and pitch on screen; no React re-render involved. */
    subscribeOrientation(listener: OrientationListener) {
      orientationListeners.add(listener)
      emitOrientation()
      return () => {
        orientationListeners.delete(listener)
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
      } else {
        publish()
      }
    },
    setDisabled(next: boolean) {
      if (disabled === next) {
        return
      }
      disabled = next
      if (disabled) {
        playing = false
        // Not redrawn here: whoever takes the map over may already be using it (see `exitView`).
        view = null
        stop()
        publish()
      } else {
        publish()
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
      view = null
      emitTime()
      publish()
    },
    /** Stops the loop without forgetting the position (unmount). */
    stop,
  }
}

export type PlayerController = ReturnType<typeof createPlayerController>
