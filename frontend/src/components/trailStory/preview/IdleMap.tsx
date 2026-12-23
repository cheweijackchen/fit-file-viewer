'use client'

import maplibregl from 'maplibre-gl'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { SATELLITE_TILES } from '@/lib/mapTiles'

const TAIWAN_CENTER: [number, number] = [121.0, 24.0]
const TAIWAN_ZOOM = 7
/** The smallest area (CSS px) that shows the whole island around that center at that zoom. */
const FULL_VIEW_WIDTH = 420
const FULL_VIEW_HEIGHT = 870

function initialZoom({ clientWidth, clientHeight }: HTMLElement) {
  const fit = Math.min(clientWidth / FULL_VIEW_WIDTH, clientHeight / FULL_VIEW_HEIGHT)
  return fit > 0 ? Math.min(TAIWAN_ZOOM, TAIWAN_ZOOM + Math.log2(fit)) : TAIWAN_ZOOM
}

interface Props {
  /** The map once it exists, null again when it is removed. */
  onMap: (map: maplibregl.Map | null) => void;
}

/** The map shown while there is no route. Without WebGL it stays empty and the plain background shows. */
export function IdleMap({ onMap }: Props) {
  const t = useTranslations('trail-story.preview')
  const containerRef = useRef<HTMLDivElement>(null)
  const label = t('idleMapLabel')

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }
    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container,
        style: {
          version: 8,
          sources: {
            satellite: {
              type: 'raster',
              tiles: [SATELLITE_TILES],
              tileSize: 256,
              maxzoom: 19,
            },
          },
          layers: [{
            id: 'satellite',
            type: 'raster',
            source: 'satellite',
          }],
        },
        center: TAIWAN_CENTER,
        zoom: initialZoom(container),
        attributionControl: false,
        trackResize: false,
        locale: { 'Map.Title': label },
      })
    } catch (error) {
      console.error('Could not create the map', error)
      container.replaceChildren()
      return
    }

    let rafId: number | null = null
    const resizeObserver = new ResizeObserver(() => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
      }
      rafId = requestAnimationFrame(() => {
        map.resize()
        rafId = null
      })
    })
    resizeObserver.observe(container)
    onMap(map)

    return () => {
      resizeObserver.disconnect()
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
      }
      onMap(null)
      map.remove()
    }
  }, [onMap, label])

  return (
    // MapLibre makes its container `position: relative`, so the wrapper does the positioning.
    <div className="absolute inset-0">
      <div
        ref={containerRef}
        className="h-full w-full"
      />
    </div>
  )
}
