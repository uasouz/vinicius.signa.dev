import { Point, pointAlong } from '../motion'
import { INK, TONES, Tone } from './palette'
import { Vec2, Vec3 } from './projection'
import { useIso } from './scene'

/** A route is a polyline of world (x, y) points on the ground. */
export type Route = readonly Vec2[]

const MARBLE_Z = 0.28

/** World position at fraction p (0..1) of a route's length, lifted to height z. */
export function alongRoute(route: Route, p: number, z = MARBLE_Z): Vec3 {
  const pts: Point[] = route.map(([x, y]) => ({ x, y }))
  const { x, y } = pointAlong(pts, p)
  return [x, y, z]
}

/** A recessed groove on the ground that marbles roll along. */
export function Track({ route, z = 0, opacity = 1 }: { route: Route; z?: number; opacity?: number }) {
  const iso = useIso()
  const d = iso.path(route.map(([x, y]) => [x, y, z] as Vec3))
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={opacity}>
      <path d={d} stroke={INK} strokeWidth={11} />
      <path d={d} stroke="#243d63" strokeWidth={8} />
      <path d={d} stroke="#3d5a85" strokeWidth={1.5} strokeDasharray="2 7" />
    </g>
  )
}

interface MarbleProps {
  at: Vec3
  tone: Tone
  /** Earlier positions, newest first, drawn as a fading trail. */
  trail?: readonly Vec3[]
  r?: number
  opacity?: number
  /** Height of the surface under the marble that its shadow falls on. */
  ground?: number
  /** False when the ground point under the marble is covered by a solid, so the shadow would paint on its faces. */
  shadow?: boolean
}

/** A glossy marble: radial gradient, white highlight, soft glow, ground shadow. */
export function Marble({ at, tone, trail = [], r = 7, opacity = 1, ground = 0, shadow = true }: MarbleProps) {
  const iso = useIso()
  if (opacity <= 0) return null
  const [x, y, z] = at
  const [sx, sy] = iso.at(x, y, z)
  const [gx, gy] = iso.at(x, y, ground)
  const color = TONES[tone]
  return (
    <g opacity={opacity}>
      {shadow && <ellipse cx={gx + 2} cy={gy + 1} rx={r} ry={r * 0.45} fill={INK} opacity={0.45} />}
      {trail.map(([tx, ty, tz], i) => {
        const [cx, cy] = iso.at(tx, ty, tz)
        return <circle key={i} cx={cx} cy={cy} r={r * (0.85 - i * 0.14)} fill={color} opacity={0.32 - i * 0.06} />
      })}
      <circle cx={sx} cy={sy} r={r * 1.7} fill={color} opacity={0.35} filter={iso.ref('glow')} />
      <circle cx={sx} cy={sy} r={r} fill={iso.ref(`marble-${tone}`)} stroke={INK} strokeWidth={1.1} />
      <circle cx={sx - r * 0.35} cy={sy - r * 0.4} r={r * 0.22} fill="#ffffff" opacity={0.85} />
    </g>
  )
}

interface MarbleOnTrackProps {
  route: Route
  /** Fraction of the route travelled, 0..1. */
  p: number
  tone: Tone
  /** Trail length as a fraction of the route; 0 for none. */
  trail?: number
  z?: number
  opacity?: number
}

/** A marble rolling along a route, with a trail behind it in its direction of travel. */
export function MarbleOnTrack({ route, p, tone, trail = 0.03, z = MARBLE_Z, opacity = 1 }: MarbleOnTrackProps) {
  const behind = trail > 0 ? [1, 2, 3, 4].map((i) => alongRoute(route, p - trail * i, z)).filter((_, i) => p - trail * (i + 1) > 0) : []
  return <Marble at={alongRoute(route, p, z)} tone={tone} trail={behind} opacity={opacity} />
}
