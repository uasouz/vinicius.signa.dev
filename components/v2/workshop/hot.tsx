import { KeyboardEvent, ReactNode } from 'react'
import { HAND } from '../cases/iso/palette'
import { Vec2 } from '../cases/iso/projection'
import styles from './workshop.module.css'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

interface HotProps {
  id: string
  label: string
  /** A link (opens in a new tab) or an action. */
  href?: string
  onActivate?: () => void
  /** Screen rect: hit area and focus ring. */
  box: Rect
  /** Where the touch hint dot sits, and its radius in viewBox px. */
  hint: Vec2
  hintR: number
  active: boolean
  onHover: (id: string | null) => void
  /**
   * 'up' lifts the object; 'out' slides it toward the viewer along +x, like a book pulled from a shelf;
   * 'none' leaves it in place, for objects that animate inside (Chrome clips SVG content that moves
   * inside a CSS-transformed group); such objects draw their own hover state with the .halo class.
   */
  move?: 'up' | 'out' | 'none'
  children: ReactNode
}

/** A clickable object in the room: keyboard focusable, lifts and brightens on hover or focus. */
export function Hot({ id, label, href, onActivate, box, hint, hintR, active, onHover, move = 'up', children }: HotProps) {
  const common = {
    className: `${styles.hot} ${active ? styles.on : ''}`,
    'aria-label': label,
    onPointerEnter: () => onHover(id),
    onPointerLeave: () => onHover(null),
    onFocus: () => onHover(id),
    onBlur: () => onHover(null),
  }
  const content = (
    <>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="transparent" />
      <g className={move === 'out' ? styles.slide : move === 'none' ? undefined : styles.lift}>{children}</g>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={7} className={styles.ring} fill="none" stroke={HAND} strokeWidth={1.4} strokeDasharray="4 3" />
      <g className={styles.hint} transform={`translate(${hint[0].toFixed(1)} ${hint[1].toFixed(1)})`}>
        <circle r={hintR * 2.6} fill={HAND} opacity={0.3} className={styles.hintPulse} />
        <circle r={hintR} fill={HAND} stroke="#020c1b" strokeWidth={hintR * 0.3} />
      </g>
    </>
  )
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...common}>
        {content}
      </a>
    )
  }
  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onActivate?.()
    }
  }
  return (
    <g role="button" tabIndex={0} onClick={onActivate} onKeyDown={onKeyDown} {...common}>
      {content}
    </g>
  )
}

const HAND_FONT = 'var(--font-hand), "Caveat", cursive'
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace'
/** A navy halo behind label text, so it reads over the busy room. */
const HALO = { stroke: '#0a192f', strokeWidth: 4, strokeLinejoin: 'round' as const, strokeOpacity: 0.85 }

interface CalloutProps {
  anchor: Vec2
  dx: number
  dy: number
  title: string
  sub?: string
  /** Which side of the elbow the text sits; defaults to the side dx points to. */
  side?: 'left' | 'right'
  show: boolean
  /** viewBox px per CSS px correction, from the stage's measured scale. */
  titleSize: number
  subSize: number
  compact: boolean
}

/** Handwritten label with an elbowed leader, like the case kit's Callout, fading in on hover. */
export function Callout({ anchor, dx, dy, title, sub, side, show, titleSize, subSize, compact }: CalloutProps) {
  const [ax, ay] = anchor
  const lx = ax + dx
  const ly = ay + dy
  const right = side ? side === 'right' : dx >= 0
  const elbow = right ? lx - 12 : lx + 12
  const tx = right ? lx + 5 : lx - 5
  const align = right ? 'start' : 'end'
  return (
    <g className={`${styles.callout} ${show ? styles.calloutOn : ''}`} aria-hidden="true">
      <path d={`M${ax},${ay} L${elbow},${ly} L${lx},${ly}`} fill="none" stroke={HAND} strokeWidth={1} opacity={0.8} />
      <circle cx={ax} cy={ay} r={2.4} fill={HAND} />
      <text x={tx} y={ly + titleSize * 0.28} textAnchor={align} fontSize={titleSize} fontWeight={700} fill={HAND} {...HALO} style={{ fontFamily: HAND_FONT, paintOrder: 'stroke' }}>
        {title}
      </text>
      {sub && !compact && (
        <text
          x={tx}
          y={ly + titleSize * 0.28 + subSize * 1.5}
          textAnchor={align}
          fontSize={subSize}
          letterSpacing={0.8}
          fill="#a3b0cf"
          {...HALO}
          style={{ fontFamily: MONO_FONT, textTransform: 'uppercase', paintOrder: 'stroke' }}
        >
          {sub}
        </text>
      )}
    </g>
  )
}
