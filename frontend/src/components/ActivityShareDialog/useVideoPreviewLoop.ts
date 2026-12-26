'use client'

import { type RefObject, useEffect, useRef } from 'react'
import type { Playhead } from '@/lib/shareVideo/playhead'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'

/** A held map frame keeps being redrawn this long, so tiles that arrive late still show up. */
const HELD_REDRAW_MS = 8000
const HELD_REDRAW_INTERVAL_MS = 100

interface Params {
  renderer: VideoFrameRenderer | null;
  size: { width: number; height: number; };
  durationMs: number;
  /** Canvas pixels per template pixel (drawing stays in template units). */
  scale: number;
  /** Stops the loop (e.g. while encoding) and keeps the last frame. */
  paused?: boolean;
  /** Follows (and moves) this position, which may rest on its cover (the finished picture); absent = plays at once and loops. */
  playhead?: Playhead;
  /** Playhead only: a different value draws a held frame again (e.g. once the map finished loading). */
  redrawKey?: unknown;
}

interface PlayheadLoopParams {
  playhead: Playhead;
  durationMs: number;
  /** The picture depends on a map that keeps loading after it was drawn. */
  usesMap: boolean;
  /** False while a poster stands in for the map: the playback waits for it. */
  isReady: () => boolean;
  draw: () => void;
}

/** Plays `playhead` to the end; while it is held, draws only what changed. Returns start and stop. */
function createPlayheadLoop({ playhead, durationMs, usesMap, isReady, draw }: PlayheadLoopParams) {
  let frame: number | null = null
  let lastNow: number | null = null
  let lastDraw = 0
  let heldSince: number | null = null
  let moved = true

  function schedule() {
    frame ??= requestAnimationFrame(tick)
  }

  function tick(now: number) {
    frame = null
    const delta = lastNow === null ? 0 : now - lastNow
    lastNow = now
    if (!playhead.isCover() && !isReady()) {
      heldSince = null
      schedule()
      if (moved || now - lastDraw >= HELD_REDRAW_INTERVAL_MS) {
        moved = false
        lastDraw = now
        draw()
      }
      return
    }
    if (playhead.isPlaying()) {
      playhead.advance(delta, durationMs)
      heldSince = null
      // Before drawing: a frame that fails must not end the playback.
      schedule()
      draw()
      return
    }
    heldSince ??= now
    if (moved || now - lastDraw >= HELD_REDRAW_INTERVAL_MS) {
      moved = false
      lastDraw = now
      draw()
    }
    if (usesMap && !playhead.isCover() && now - heldSince < HELD_REDRAW_MS) {
      schedule()
    } else {
      lastNow = null
    }
  }

  function wake() {
    moved = true
    heldSince = null
    schedule()
  }

  let unsubscribe: (() => void) | null = null
  return {
    start() {
      unsubscribe ??= playhead.subscribe(wake)
      wake()
    },
    stop() {
      unsubscribe?.()
      unsubscribe = null
      if (frame !== null) {
        cancelAnimationFrame(frame)
        frame = null
      }
      lastNow = null
    },
  }
}

/** Plays the animation (by itself in a loop, or as the playhead says) on `canvasRef`; stops on unmount and while the tab is hidden. */
export function useVideoPreviewLoop(canvasRef: RefObject<HTMLCanvasElement | null>, { renderer, size, durationMs, scale, paused = false, playhead, redrawKey }: Params) {
  // Position on the looping timeline. Kept across renderer swaps (dragging the background) and pauses,
  // so the animation neither restarts nor jumps; only frames actually shown advance it.
  const elapsedRef = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !renderer) {
      return
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }
    const pixelWidth = Math.round(size.width * scale)
    const pixelHeight = Math.round(size.height * scale)
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
    }
    let frame = 0
    let stopped = false
    let lastNow: number | null = null

    const isReady = () => renderer!.isReady?.() ?? true

    /** The finished picture, which needs no WebGL map. */
    function drawCover() {
      if (renderer!.drawThumbnail) {
        renderer!.drawThumbnail(ctx!)
      } else {
        renderer!.drawFrame(ctx!, durationMs)
      }
    }

    function draw() {
      ctx!.save()
      ctx!.scale(scale, scale)
      if (playhead?.isCover()) {
        drawCover()
      } else {
        renderer!.drawFrame(ctx!, playhead ? Math.min(playhead.getTime(), durationMs) : elapsedRef.current % durationMs)
        // Drawing the frame is also what requests the map. Until it is there, the cover stays over the stand-in.
        if (playhead && !isReady()) {
          drawCover()
        }
      }
      ctx!.restore()
    }

    function tick(now: number) {
      elapsedRef.current += lastNow === null ? 0 : now - lastNow
      lastNow = now
      draw()
      frame = requestAnimationFrame(tick)
    }

    const playheadLoop = playhead
      ? createPlayheadLoop({
        playhead,
        durationMs,
        usesMap: !!renderer.prepareFrame,
        isReady,
        draw,
      })
      : null

    function stop() {
      cancelAnimationFrame(frame)
      playheadLoop?.stop()
    }

    function start() {
      stop()
      lastNow = null
      if (playheadLoop) {
        if (!paused && !document.hidden) {
          playheadLoop.start()
        }
        return
      }
      if (!paused && !document.hidden) {
        frame = requestAnimationFrame(tick)
      }
    }

    function handleVisibility() {
      if (document.hidden) {
        stop()
      } else {
        start()
      }
    }

    if (playhead && !isReady()) {
      renderer.loadThumbnail?.().then(() => {
        // Otherwise the loop draws anyway.
        if (!stopped && playhead.isCover()) {
          draw()
        }
      }).catch((error: unknown) => {
        console.warn('The cover is shown without its map', error)
      })
    }

    // Paint right away so a changed option shows up even while paused.
    draw()
    start()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      stopped = true
      stop()
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [canvasRef, renderer, size, durationMs, scale, paused, playhead, redrawKey])
}
