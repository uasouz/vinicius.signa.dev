import { useRef } from 'react'
import { HAND, INK, TONES, shade } from '../cases/iso/palette'
import { Vec2 } from '../cases/iso/projection'
import { D20_AT } from './bookshelf'
import { at, hash } from './geometry'
import { useFrame } from './loop'
import styles from './workshop.module.css'

/** The d20 on the bookcase, in screen px: its resting base and the middle of its silhouette. */
const R = 8
const BASE = at(D20_AT.x, D20_AT.y, D20_AT.z)
export const DIE_CENTER: Vec2 = [BASE[0], BASE[1] - R * 0.92]
export const DIE_BOX = { x: DIE_CENTER[0] - 13, y: DIE_CENTER[1] - 14, w: 26, h: 26 }
const ROLL_MS = 760
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'

const [cx, cy] = DIE_CENTER
const P = (x: number, y: number): Vec2 => [cx + x * R, cy + y * R]
const V = [P(0, -1), P(0.866, -0.5), P(0.866, 0.5), P(0, 1), P(-0.866, 0.5), P(-0.866, -0.5)]
const A = P(0, -0.42)
const B = P(0.46, 0.34)
const C = P(-0.46, 0.34)
const CORAL = TONES.coral
/** Facets of the classic d20 silhouette: a hexagon around a central triangle. */
const FACES: Array<[Vec2[], string]> = [
  [[V[5], V[0], A], shade(CORAL, 0.25)],
  [[V[0], V[1], A], shade(CORAL, 0.12)],
  [[V[1], B, A], shade(CORAL, -0.15)],
  [[V[1], V[2], B], shade(CORAL, -0.35)],
  [[V[2], V[3], B], shade(CORAL, -0.45)],
  [[V[3], C, B], shade(CORAL, -0.3)],
  [[V[3], V[4], C], shade(CORAL, -0.25)],
  [[V[4], V[5], C], shade(CORAL, -0.05)],
  [[V[5], A, C], shade(CORAL, 0.05)],
  [[A, B, C], CORAL],
]
const EDGE = shade(CORAL, -0.72)
const f = (p: Vec2[]) => p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ')

interface DieProps {
  /** The face showing, 1 to 20. */
  value: number
  /** Increments on each roll; 0 means never rolled. */
  roll: number
  /** A natural 20 just landed: flash amber. */
  nat: boolean
  reduced: boolean
}

/**
 * The rollable d20. A roll hops and spins it with numbers flickering on its face,
 * then it settles with a small wobble on the new value. Under reduced motion the
 * number just changes.
 */
export function Die({ value, roll, nat, reduced }: DieProps) {
  const spinRef = useRef<SVGGElement>(null)
  const faceRef = useRef<SVGTextElement>(null)
  const blurRef = useRef<SVGTextElement>(null)
  const anim = useRef({ roll, start: -1, done: true })
  if (anim.current.roll !== roll) anim.current = { roll, start: -1, done: reduced }

  useFrame((t) => {
    const a = anim.current
    if (a.done) return
    if (a.start < 0) a.start = t
    const p = Math.min(1, (t - a.start) / ROLL_MS)
    const e = 1 - Math.pow(1 - p, 3)
    const wobble = p > 0.72 ? 7 * Math.sin(((p - 0.72) / 0.28) * Math.PI * 2) * (1 - p) * 3.6 : 0
    const angle = (1 - e) * 620 + wobble
    const hop = p < 0.62 ? -11 * Math.sin((p / 0.62) * Math.PI) : p < 0.8 ? -2.4 * Math.sin(((p - 0.62) / 0.18) * Math.PI) : 0
    spinRef.current?.setAttribute('transform', `translate(0 ${hop.toFixed(2)}) rotate(${angle.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`)
    const tumbling = p < 0.78
    const blur = blurRef.current
    if (blur) {
      blur.textContent = String(1 + Math.floor(hash(Math.floor(t / 70), a.roll) * 20))
      blur.setAttribute('opacity', tumbling ? '1' : '0')
    }
    faceRef.current?.setAttribute('opacity', tumbling ? '0' : '1')
    if (p >= 1) {
      a.done = true
      spinRef.current?.setAttribute('transform', '')
    }
  })

  const text = { x: cx, y: cy + R * 0.2, textAnchor: 'middle' as const, fontWeight: 800, fill: shade(CORAL, -0.75), style: { fontFamily: MONO } }
  return (
    <g>
      <ellipse cx={BASE[0] + 1} cy={BASE[1]} rx={R * 0.95} ry={R * 0.4} fill={INK} opacity={0.45} filter="url(#ws-soft)" />
      <circle cx={cx} cy={cy} r={R * 1.5} fill={TONES.amber} className={styles.halo} filter="url(#ws-glow)" />
      {nat && <circle key={roll} cx={cx} cy={cy} r={R * 1.6} fill={HAND} opacity={0} className={styles.flash} style={{ animationDelay: `${ROLL_MS * 0.8}ms` }} filter="url(#ws-glow)" />}
      <g ref={spinRef}>
        <g stroke={EDGE} strokeWidth={0.55} strokeLinejoin="round">
          {FACES.map(([p, fill], i) => (
            <polygon key={i} points={f(p)} fill={fill} />
          ))}
        </g>
        <polygon points={f(V)} fill="none" stroke={EDGE} strokeWidth={0.9} strokeLinejoin="round" />
        <text ref={faceRef} {...text} fontSize={value >= 10 ? 3.8 : 4.4}>
          {value}
        </text>
        <text ref={blurRef} {...text} fontSize={3.8} opacity={0} aria-hidden="true" />
      </g>
    </g>
  )
}
