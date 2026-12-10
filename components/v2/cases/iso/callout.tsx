import { ReactNode } from 'react'
import { HAND, ICE, MUTED } from './palette'
import { Vec3 } from './projection'
import { useIso } from './scene'

const HAND_FONT = 'var(--font-hand), "Caveat", cursive'
/** Caveat's small x-height needs a higher floor than mono to stay legible. */
const HAND_MIN_PX = 14
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace'

interface CalloutProps {
  /** World point the leader line starts from. */
  anchor: Vec3
  /** Label offset from the anchor in viewBox px. The label sits right of its elbow when dx >= 0, left otherwise. */
  dx: number
  dy: number
  title: string
  /** Tiny mono line under the title, hidden on phones. Keep it under ~24 characters. */
  sub?: string
  ink?: 'amber' | 'ice'
  opacity?: number
}

/** A handwritten label joined to a part by a thin elbowed leader line. */
export function Callout({ anchor, dx, dy, title, sub, ink = 'amber', opacity = 1 }: CalloutProps) {
  const iso = useIso()
  if (opacity <= 0) return null
  const color = ink === 'amber' ? HAND : ICE
  const [ax, ay] = iso.at(...anchor)
  const lx = ax + dx
  const ly = ay + dy
  const right = dx >= 0
  const elbow = right ? lx - 12 : lx + 12
  const tx = right ? lx + 5 : lx - 5
  const anchorSide = right ? 'start' : 'end'
  const titleSize = iso.text(21, HAND_MIN_PX)
  const subSize = iso.text(8.5)
  return (
    <g opacity={opacity}>
      <path d={`M${ax},${ay} L${elbow},${ly} L${lx},${ly}`} fill="none" stroke={color} strokeWidth={1} opacity={0.75} />
      <circle cx={ax} cy={ay} r={2.4} fill={color} />
      <text x={tx} y={ly + titleSize * 0.28} textAnchor={anchorSide} fontSize={titleSize} fontWeight={600} fill={color} style={{ fontFamily: HAND_FONT }}>
        {title}
      </text>
      {sub && !iso.compact && (
        <text
          x={tx}
          y={ly + titleSize * 0.28 + subSize * 1.45}
          textAnchor={anchorSide}
          fontSize={subSize}
          letterSpacing={0.8}
          fill={MUTED}
          style={{ fontFamily: MONO_FONT, textTransform: 'uppercase' }}
        >
          {sub}
        </text>
      )}
    </g>
  )
}

interface HandNoteProps {
  /** viewBox position of the text baseline. */
  x: number
  y: number
  size: number
  color?: string
  anchor?: 'start' | 'middle' | 'end'
  opacity?: number
  children: ReactNode
}

/** Free handwritten text, such as a live readout. */
export function HandNote({ x, y, size, color = HAND, anchor = 'start', opacity = 1, children }: HandNoteProps) {
  const iso = useIso()
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={iso.text(size, HAND_MIN_PX)} fontWeight={700} fill={color} opacity={opacity} style={{ fontFamily: HAND_FONT }}>
      {children}
    </text>
  )
}

/** Small uppercase mono text, the same style as a callout's sub-label. */
export function MonoLabel({ x, y, size = 8.5, color = MUTED, anchor = 'start', opacity = 1, children }: Omit<HandNoteProps, 'size'> & { size?: number }) {
  const iso = useIso()
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={iso.text(size)}
      letterSpacing={0.8}
      fill={color}
      opacity={opacity}
      style={{ fontFamily: MONO_FONT, textTransform: 'uppercase' }}
    >
      {children}
    </text>
  )
}
