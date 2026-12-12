import { memo, useRef } from 'react'
import { Vec2 } from '../cases/iso/projection'
import { at, pts } from './geometry'
import { useFrame } from './loop'

/** Floor cable from the rack to the desk, the case kit's track in domestic form. */
const ROUTE: Vec2[] = [
  [1.5, 4.55],
  [3.1, 4.55],
  [3.1, 1.65],
  [4.15, 1.65],
]
const SCREEN = ROUTE.map(([x, y]) => at(x, y, 0.02))
const LENGTHS = SCREEN.slice(1).map((p, i) => Math.hypot(p[0] - SCREEN[i][0], p[1] - SCREEN[i][1]))
const TOTAL = LENGTHS.reduce((a, b) => a + b, 0)

function along(p: number): Vec2 {
  let d = p * TOTAL
  for (let i = 0; i < LENGTHS.length; i++) {
    if (d <= LENGTHS[i] || i === LENGTHS.length - 1) {
      const k = Math.min(1, d / LENGTHS[i])
      return [SCREEN[i][0] + (SCREEN[i + 1][0] - SCREEN[i][0]) * k, SCREEN[i][1] + (SCREEN[i + 1][1] - SCREEN[i][1]) * k]
    }
    d -= LENGTHS[i]
  }
  return SCREEN[SCREEN.length - 1]
}

const PERIOD = 5200
const TRAVEL = 2300

const CableLine = memo(function CableLine() {
  const d = pts(SCREEN)
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <polyline points={d} stroke="#020c1b" strokeWidth={3.6} opacity={0.55} />
      <polyline points={d} stroke="#22325a" strokeWidth={2} />
    </g>
  )
})

/** The cable, and a packet that runs along it from the rack to the desk every few seconds. */
export function Cable() {
  const ref = useRef<SVGGElement>(null)
  useFrame((t) => {
    const el = ref.current
    if (!el) return
    const local = t % PERIOD
    if (local > TRAVEL) {
      el.setAttribute('opacity', '0')
      return
    }
    const raw = local / TRAVEL
    const p = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2
    const [x, y] = along(p)
    el.setAttribute('opacity', String(Math.min(1, Math.min(raw, 1 - raw) * 8)))
    el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`)
  })
  return (
    <g>
      <CableLine />
      <g ref={ref} opacity={0}>
        <circle r={6} fill="#64ffda" opacity={0.35} filter="url(#ws-glow)" />
        <circle cy={-1.5} r={2.8} fill="url(#ws-marble)" stroke="#0b3d33" strokeWidth={0.6} />
      </g>
    </g>
  )
}
