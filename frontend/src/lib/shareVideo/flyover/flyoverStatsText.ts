import { withAlpha } from '../../shareImage/color'
import type { StatReservation } from '../liveStats'
import { measureFixedText } from '../templates/fixedWidthText'
import type { ShareVideoOptions, VideoContext2D } from '../types'

export function setFont(ctx: VideoContext2D, weight: number, size: number, family: string) {
  ctx.font = `${weight} ${size}px ${family}`
}

/** Widths of the value slot (widest digits) and of the unit for a stat at value font size `valueSize`. */
export function fitFixedStatWidth(ctx: VideoContext2D, options: ShareVideoOptions, reserve: StatReservation, valueSize: number) {
  setFont(ctx, 700, valueSize, options.fonts.numeric)
  const slot = measureFixedText(ctx, reserve.value)
  setFont(ctx, 700, Math.round(valueSize / 2), options.fonts.numeric)
  const unit = reserve.unit ? ctx.measureText(` ${reserve.unit}`).width : 0
  return {
    slot,
    unit 
  }
}

/** Overlay text has its own color (white) over the map; the dark background color makes the scrim and the shadow. */
export function overlayTextColor(options: ShareVideoOptions): string {
  return options.overlayTextColor
}

export function overlayShadeColor(options: ShareVideoOptions, alpha: number): string {
  return withAlpha(options.backgroundColors.dark, alpha)
}
