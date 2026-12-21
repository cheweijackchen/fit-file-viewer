import { DEFAULT_MAX_HEART_RATE, DEFAULT_RESTING_HEART_RATE } from '@/constants/heartRate'
import { HeartRateZoneAnalyzer } from '@/lib/heartRateZoneAnalyzer'

export const PULSE_ZONE_COUNT = 5

const ZONE_NAMES = ['zone1', 'zone2', 'zone3', 'zone4', 'zone5'] as const

// Mantine variable → CSS named color used only when the variable cannot be read (same convention as resolveVideoStyle).
const ZONE_VARIABLES = [
  ['--mantine-color-gray-5', 'darkgray'],
  ['--mantine-color-blue-4', 'cornflowerblue'],
  ['--mantine-color-green-5', 'mediumseagreen'],
  ['--mantine-color-orange-4', 'orange'],
  ['--mantine-color-red-5', 'tomato'],
] as const

const HEART_VARIABLE = ['--mantine-color-red-5', 'tomato'] as const
const PULSE_DOT_VARIABLE = ['--mantine-color-red-4', 'lightcoral'] as const

// Heart rates carry no profile in the share data, so zones use the app's defaults, like the FIT viewer without a profile.
const analyzer = new HeartRateZoneAnalyzer(DEFAULT_RESTING_HEART_RATE, DEFAULT_MAX_HEART_RATE)

/** Zone index 0..4 (Z1..Z5) of a heart rate; readings below the first zone count as Z1. */
export function heartRateZoneIndex(heartRate: number): number {
  if (!Number.isFinite(heartRate) || heartRate < 0) {
    return 0
  }
  const zone = analyzer.getZone(heartRate)
  const index = zone === null ? 0 : ZONE_NAMES.indexOf(zone)
  return Math.max(0, index)
}

/** Language-neutral zone code, e.g. `Z3`. */
export function zoneCode(index: number): string {
  return `Z${Math.min(PULSE_ZONE_COUNT - 1, Math.max(0, Math.round(index))) + 1}`
}

export interface PulseColors {
  zones: string[];
  heart: string;
  pulseDot: string;
}

function readVariable([name, fallback]: readonly [string, string]): string {
  if (typeof document === 'undefined') {
    return fallback
  }
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/** Resolves the zone / heart colors from Mantine CSS variables (browser only). */
export function resolvePulseColors(): PulseColors {
  return {
    zones: ZONE_VARIABLES.map(readVariable),
    heart: readVariable(HEART_VARIABLE),
    pulseDot: readVariable(PULSE_DOT_VARIABLE),
  }
}
