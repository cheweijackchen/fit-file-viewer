import {
  DEFAULT_MAX_HEART_RATE,
  DEFAULT_RESTING_HEART_RATE,
  MAX_MAX_HEART_RATE,
  MAX_RESTING_HEART_RATE,
  MIN_MAX_HEART_RATE,
  MIN_RESTING_HEART_RATE
} from '@/constants/heartRate'
import { HeartRateZoneAnalyzer } from '@/lib/heartRateZoneAnalyzer'
import type { ShareHeartRateSettings } from '../../shareImage/types'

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

// One analyzer per settings pair; frames ask for the same settings thousands of times.
let cachedAnalyzer: { resting: number; max: number; analyzer: HeartRateZoneAnalyzer; } | null = null

/** Valid settings are used as given; a missing or unusable value falls back to the app default, like the FIT viewer. */
export function resolvePulseHeartRateSettings(settings?: Partial<ShareHeartRateSettings>): ShareHeartRateSettings {
  const max = isInRange(settings?.maxHeartRate, MIN_MAX_HEART_RATE, MAX_MAX_HEART_RATE) ? settings.maxHeartRate : DEFAULT_MAX_HEART_RATE
  const resting = isInRange(settings?.restingHeartRate, MIN_RESTING_HEART_RATE, MAX_RESTING_HEART_RATE) && settings.restingHeartRate < max
    ? settings.restingHeartRate
    : DEFAULT_RESTING_HEART_RATE
  return {
    restingHeartRate: resting,
    maxHeartRate: max 
  }
}

function isInRange(value: number | undefined, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function analyzerFor(settings?: Partial<ShareHeartRateSettings>): HeartRateZoneAnalyzer {
  const { restingHeartRate, maxHeartRate } = resolvePulseHeartRateSettings(settings)
  if (cachedAnalyzer?.resting !== restingHeartRate || cachedAnalyzer.max !== maxHeartRate) {
    cachedAnalyzer = {
      resting: restingHeartRate,
      max: maxHeartRate,
      analyzer: new HeartRateZoneAnalyzer(restingHeartRate, maxHeartRate) 
    }
  }
  return cachedAnalyzer.analyzer
}

/** Zone index 0..4 (Z1..Z5) of a heart rate; readings below the first zone count as Z1. */
export function heartRateZoneIndex(heartRate: number, settings?: Partial<ShareHeartRateSettings>): number {
  if (!Number.isFinite(heartRate) || heartRate < 0) {
    return 0
  }
  const zone = analyzerFor(settings).getZone(heartRate)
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
