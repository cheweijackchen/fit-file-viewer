import type { ShareVideoOptions } from './types'
import { resolveShareFonts } from '../shareImage/resolveStyle'

type ResolvedStyle = Pick<ShareVideoOptions, 'baseRouteColors' | 'backgroundColors' | 'markerColor' | 'overlayTextColor' | 'fonts'>

// CSS variable (Mantine or app theme in styles/globals.css) → CSS named color used only when the variable cannot be read.
const VARIABLES = {
  white: ['--mantine-color-white', 'white'],
  lightBackground: ['--mantine-color-gray-0', 'whitesmoke'],
  darkBackground: ['--mantine-color-dark-8', 'black'],
  lightRoute: ['--share-video-base-route-light', 'lightgray'],
  darkRoute: ['--mantine-color-dark-1', 'silver'],
} as const

function readVariable([name, fallback]: readonly [string, string]): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/** Resolves the video-only colors from Mantine CSS variables (browser only). */
export function resolveVideoStyle(): ResolvedStyle {
  const white = readVariable(VARIABLES.white)
  return {
    markerColor: white,
    overlayTextColor: white,
    backgroundColors: {
      light: readVariable(VARIABLES.lightBackground),
      dark: readVariable(VARIABLES.darkBackground),
    },
    baseRouteColors: {
      light: readVariable(VARIABLES.lightRoute),
      dark: readVariable(VARIABLES.darkRoute),
      // Translucent white reads on any photo; callers apply alpha when drawing.
      image: white,
    },
    fonts: resolveShareFonts(),
  }
}
