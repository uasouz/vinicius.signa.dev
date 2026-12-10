import { ReactNode } from 'react'
import { Point } from './motion'

export type Tone = 'neutral' | 'bad' | 'good' | 'accent'

/** SVG needs raw colors, so these mirror the alt-* tokens in tailwind.config.js. */
export const COLOR = {
  neutral: '#233554',
  bad: '#ff6b6b',
  good: '#64ffda',
  accent: '#fcd34d',
  card: '#112240',
  light: '#ccd6f6',
  muted: '#8892b0',
} as const

export const TONE_CLASS: Record<Tone, string> = {
  neutral: 'text-alt-light',
  bad: 'text-alt-bad',
  good: 'text-alt-good',
  accent: 'text-alt-accent',
}

/**
 * Every scene uses a 440-unit-wide viewBox. On a 390px phone the scene is about
 * 314px wide (0.71x), so 15.5 units stays at or above 11px on screen.
 */
export const SCENE_WIDTH = 440
export const FONT_SIZE = 15.5
const LINE_HEIGHT = 18

interface SvgTextProps {
  x: number
  y: number
  children: ReactNode
  tone?: Tone | 'light' | 'muted'
  anchor?: 'start' | 'middle' | 'end'
  opacity?: number
}

export function SvgText({ x, y, children, tone = 'light', anchor = 'middle', opacity = 1 }: SvgTextProps) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill={COLOR[tone]} fontSize={FONT_SIZE} opacity={opacity}>
      {children}
    </text>
  )
}

interface NodeProps {
  x: number
  y: number
  w: number
  h: number
  label: string
  sub?: string
  tone?: Tone
  subTone?: Tone
  dashed?: boolean
  opacity?: number
}

export function Node({ x, y, w, h, label, sub, tone = 'neutral', subTone, dashed, opacity = 1 }: NodeProps) {
  const cx = x + w / 2
  const cy = y + h / 2
  const labelY = sub ? cy - LINE_HEIGHT / 2 + 5 : cy + 5
  return (
    <g opacity={opacity}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={8}
        fill={COLOR.card}
        stroke={COLOR[tone]}
        strokeWidth={tone === 'neutral' ? 1.5 : 2}
        strokeDasharray={dashed ? '5 4' : undefined}
      />
      <SvgText x={cx} y={labelY}>
        {label}
      </SvgText>
      {sub && (
        <SvgText x={cx} y={labelY + LINE_HEIGHT} tone={subTone ?? 'muted'}>
          {sub}
        </SvgText>
      )}
    </g>
  )
}

interface EdgeProps {
  from: Point
  to: Point
  tone?: Tone
  dashed?: boolean
  opacity?: number
}

export function Edge({ from, to, tone = 'neutral', dashed, opacity = 1 }: EdgeProps) {
  return (
    <line
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      stroke={COLOR[tone]}
      strokeWidth={2}
      strokeDasharray={dashed ? '4 4' : undefined}
      opacity={opacity}
    />
  )
}

interface PacketProps {
  at: Point
  tone?: Tone
  opacity?: number
  radius?: number
}

/** The moving dot: a request, a unit of work, a voice. */
export function Packet({ at, tone = 'accent', opacity = 1, radius = 7 }: PacketProps) {
  return (
    <g transform={`translate(${at.x} ${at.y})`} opacity={opacity}>
      <circle r={radius * 1.9} fill={COLOR[tone]} opacity={0.2} />
      <circle r={radius} fill={COLOR[tone]} />
    </g>
  )
}
