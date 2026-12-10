/**
 * Object colours, tuned to read on the navy site. Amber is reserved for the
 * one hero object of each scene.
 */
export const TONES = {
  amber: '#fcd34d',
  teal: '#64ffda',
  coral: '#ff8a7a',
  lavender: '#a5b4fc',
  sky: '#7dd3fc',
  slate: '#5b7399',
} as const

export type Tone = keyof typeof TONES

export const TONE_NAMES = Object.keys(TONES) as Tone[]

/** Outline ink, the navy plate, and the two callout inks. */
export const INK = '#020c1b'
export const PLATE = '#1b3156'
export const GRID = '#ccd6f6'
export const HAND = '#fde68a'
export const ICE = '#d6e4ff'
export const MUTED = '#8892b0'

/** Mixes a hex colour toward white (amt > 0) or black (amt < 0). */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16)
  const target = amt < 0 ? 0 : 255
  const k = Math.abs(amt)
  const mix = (c: number) => Math.round(c + (target - c) * k)
  const r = mix(n >> 16)
  const g = mix((n >> 8) & 255)
  const b = mix(n & 255)
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)
}

export interface Faces {
  top: string
  left: string
  right: string
  edge: string
}

/** Three-tone shading: top light, left (the +y face) mid, right (the +x face) dark, plus a darker outline. */
export function faces(color: string): Faces {
  return { top: color, left: shade(color, -0.25), right: shade(color, -0.45), edge: shade(color, -0.78) }
}
