import { ReactNode, memo } from 'react'
import { HAND, ICE, INK, TONES, shade } from '../cases/iso/palette'
import { Vec2, hull } from '../cases/iso/projection'
import { U, at, onFaceY, pts } from './geometry'
import { Box, Contact, Cyl, FloorEllipse, Quad } from './shapes'
import styles from './workshop.module.css'

export const DESK = { x: 4.0, y: 0, w: 5.9, d: 2.1, top: 1.95 }
/** Dark walnut top on a black steel frame. */
const WOOD = '#5a3f2f'
const STEEL = '#1b1e27'

/* ------------------------------------------------------------------ rug, chair, plant */

export const Rug = memo(function Rug() {
  return (
    <g>
      <FloorEllipse x={5.7} y={4.35} r={2.05} fill="#202a58" stroke="#0b1230" strokeWidth={1} />
      <FloorEllipse x={5.7} y={4.35} r={1.75} fill="none" stroke={TONES.lavender} strokeWidth={1} opacity={0.22} strokeDasharray="2 3" />
      <FloorEllipse x={5.7} y={4.35} r={1.05} fill="#273368" opacity={0.8} />
    </g>
  )
})

/** A white ergonomic mesh chair: five-star base, armrests, a tall mesh back and a headrest. */
export const Chair = memo(function Chair() {
  const frame = '#d9dee8'
  const seat = '#aeb6c6'
  const c = { x: 6.43, y: 3.24 }
  const [hx, hy] = at(c.x, c.y, 0.14)
  const legs = [0, 72, 144, 216, 288].map((deg) => {
    const a = ((deg + 18) * Math.PI) / 180
    return at(c.x + Math.cos(a) * 0.62, c.y + Math.sin(a) * 0.62, 0.1)
  })
  return (
    <g>
      <Contact x={5.75} y={2.7} w={1.3} d={1.2} opacity={0.4} />
      <g strokeLinecap="round">
        {legs.map(([lx, ly], i) => (
          <g key={i}>
            <line x1={hx} y1={hy} x2={lx} y2={ly} stroke={INK} strokeWidth={4.2} />
            <line x1={hx} y1={hy} x2={lx} y2={ly} stroke={frame} strokeWidth={2.6} />
            <circle cx={lx} cy={ly + 2} r={1.8} fill="#3a4150" stroke={INK} strokeWidth={0.6} />
          </g>
        ))}
      </g>
      <Cyl x={c.x} y={c.y} z={0.15} r={0.08} h={0.95} color="#c7cdd8" />
      <Box x={5.8} y={2.62} z={1.08} w={1.26} d={1.2} h={0.22} color={seat} />
      {/* Armrests: posts and pads on both sides. */}
      {[5.78, 6.94].map((ax) => (
        <g key={ax}>
          <Box x={ax} y={3.36} z={1.3} w={0.1} d={0.12} h={0.42} color={frame} lw={0.8} />
          <Box x={ax - 0.03} y={2.78} z={1.72} w={0.16} d={0.72} h={0.08} color="#b9c0cd" lw={0.8} />
        </g>
      ))}
      <Box x={6.36} y={3.78} z={1.25} w={0.14} d={0.1} h={0.3} color={frame} />
      {/* Mesh back in a white frame, then the headrest on its stem. */}
      <Box x={5.85} y={3.84} z={1.5} w={1.16} d={0.16} h={1.5} color={frame} />
      <Quad face="left" x={5.95} y={4.0} z={1.6} w={0.96} h={1.3} fill="#8d97ab" stroke="#5c6579" strokeWidth={0.7} />
      <g stroke="#b7bfcf" strokeWidth={0.5} opacity={0.45}>
        {[0.25, 0.5, 0.75].map((k) => {
          const [ax0, ay0] = at(5.95 + 0.96 * k, 4.0, 1.6)
          const [ax1, ay1] = at(5.95 + 0.96 * k, 4.0, 2.9)
          return <line key={k} x1={ax0} y1={ay0} x2={ax1} y2={ay1} />
        })}
      </g>
      <Box x={6.38} y={3.9} z={3.0} w={0.1} d={0.08} h={0.22} color={frame} />
      <Box x={6.06} y={3.86} z={3.18} w={0.74} d={0.16} h={0.36} color="#c3cad6" />
    </g>
  )
})

/** One hexagonal dumbbell lying on the floor along x: black heads with an orange ring, chrome handle. */
function Dumbbell({ x, y }: { x: number; y: number }) {
  const r = 0.27
  const len = 1.0
  const head = 0.24
  const zc = r * Math.sin(Math.PI / 3)
  const hex = (hx: number): Vec2[] => Array.from({ length: 6 }, (_, k) => at(hx, y + r * Math.cos((k * Math.PI) / 3), zc + r * Math.sin((k * Math.PI) / 3)))
  const ring = (hx: number): Vec2[] => Array.from({ length: 6 }, (_, k) => at(hx, y + r * 0.6 * Math.cos((k * Math.PI) / 3), zc + r * 0.6 * Math.sin((k * Math.PI) / 3)))
  const prism = (x0: number) => {
    const back = hex(x0)
    const front = hex(x0 + head)
    return (
      <g stroke={INK} strokeWidth={0.8} strokeLinejoin="round">
        <polygon points={pts(hull([...back, ...front]))} fill="#262a33" />
        <polygon points={pts(front)} fill="#14171e" />
        <polygon points={pts(ring(x0 + head))} fill="none" stroke="#e8743b" strokeWidth={1.4} />
      </g>
    )
  }
  const [a0, a1] = [at(x + head, y, zc), at(x + len - head, y, zc)]
  return (
    <g>
      <Contact x={x} y={y - r} w={len} d={r * 2} grow={0.08} opacity={0.5} />
      {prism(x)}
      <line x1={a0[0]} y1={a0[1]} x2={a1[0]} y2={a1[1]} stroke={INK} strokeWidth={3.6} strokeLinecap="round" />
      <line x1={a0[0]} y1={a0[1]} x2={a1[0]} y2={a1[1]} stroke="#a9b2c4" strokeWidth={2.2} strokeLinecap="round" />
      {prism(x + len - head)}
    </g>
  )
}

/** A pair of hex dumbbells in the right corner, where a plant used to be. */
export const Dumbbells = memo(function Dumbbells() {
  return (
    <g>
      <Dumbbell x={8.6} y={3.05} />
      <Dumbbell x={8.45} y={3.75} />
    </g>
  )
})

/* ------------------------------------------------------------------ desk and things on it */

export const Desk = memo(function Desk({ lamp }: { lamp: number }) {
  const { x, y, w, d, top } = DESK
  const leg = 0.12
  const legs: Array<[number, number]> = [
    [x + 0.12, y + 0.08],
    [x + w - 0.24, y + 0.08],
    [x + 0.12, y + d - 0.22],
    [x + w - 0.24, y + d - 0.22],
  ]
  return (
    <g>
      <Contact x={x} y={y} w={w} d={d} opacity={0.5} grow={0.25} />
      {/* Black steel frame: four legs, side rails low down, and a shelf rail at the back. */}
      <Box x={x + 0.12} y={y + 0.1} z={0.35} w={w - 0.36} d={0.08} h={0.08} color={STEEL} lw={0.8} />
      {legs.slice(0, 2).map(([lx, ly], i) => (
        <Box key={i} x={lx} y={ly} w={leg} d={leg} h={top - 0.12} color={STEEL} lw={0.8} />
      ))}
      <Box x={x + 0.14} y={y + 0.12} z={0.35} w={0.08} d={d - 0.3} h={0.08} color={STEEL} lw={0.8} />
      <Box x={x + w - 0.22} y={y + 0.12} z={0.35} w={0.08} d={d - 0.3} h={0.08} color={STEEL} lw={0.8} />
      {legs.slice(2).map(([lx, ly], i) => (
        <Box key={i} x={lx} y={ly} w={leg} d={leg} h={top - 0.12} color={STEEL} lw={0.8} />
      ))}
      <Box x={x} y={y} z={top - 0.12} w={w} d={d} h={0.12} color={WOOD} top="#6b4a36" edge="#1a0f0a" />
      {/* Grain on the walnut top. */}
      <g stroke="#2e1d14" strokeWidth={0.6} opacity={0.35}>
        {[0.45, 0.95, 1.5].map((gy) => {
          const [a0, a1] = [at(x + 0.2, y + gy, top), at(x + w - 0.3, y + gy + 0.05, top)]
          return <line key={gy} x1={a0[0]} y1={a0[1]} x2={a1[0]} y2={a1[1]} />
        })}
      </g>
      {/* Lamp pool on the desk top, clipped to it. */}
      <g clipPath="url(#ws-desk-top)" opacity={lamp}>
        <FloorEllipse x={LAMP.pool[0]} y={LAMP.pool[1]} z={top} r={1.5} fill="url(#ws-pool)" />
        <FloorEllipse x={LAMP.pool[0] + 0.6} y={LAMP.pool[1] - 0.25} z={top} r={1.25} fill="url(#ws-pool)" opacity={0.45} />
      </g>
    </g>
  )
})

/** Lamp geometry: base on the desk, elbow, head joint, and where the light lands. */
const LAMP = { base: [4.45, 0.42] as Vec2, elbow: [4.1, 1.25, 4.3] as const, head: [4.95, 1.15, 3.6] as const, pool: [5.75, 1.55] as Vec2 }
const ARM = '#4a5d88'

function lampHead() {
  const [hx, hy] = at(...LAMP.head)
  const [px, py] = at(LAMP.pool[0], LAMP.pool[1], DESK.top)
  const len = Math.hypot(px - hx, py - hy)
  const ax = (px - hx) / len
  const ay = (py - hy) / len
  const L = 17
  return { hx, hy, ax, ay, nx: -ay, ny: ax, px, py, mouth: [hx + ax * L, hy + ay * L] as Vec2, wide: 12 }
}

export const LampBack = memo(function LampBack() {
  const [bx, by] = at(LAMP.base[0], LAMP.base[1], DESK.top + 0.12)
  const [ex, ey] = at(...LAMP.elbow)
  const arm = `M${bx},${by} L${ex},${ey}`
  return (
    <g>
      <Cyl x={LAMP.base[0]} y={LAMP.base[1]} z={DESK.top} r={0.34} h={0.12} color="#3a4a70" />
      <path d={arm} fill="none" stroke={INK} strokeWidth={4.6} strokeLinecap="round" />
      <path d={arm} fill="none" stroke={ARM} strokeWidth={2.6} strokeLinecap="round" />
      <circle cx={bx} cy={by} r={2.6} fill={ARM} stroke={INK} strokeWidth={0.8} />
    </g>
  )
})

/** The lamp's shade and its light cone; drawn after everything on the desk. */
export const LampHead = memo(function LampHead({ lamp }: { lamp: number }) {
  const { hx, hy, ax, ay, nx, ny, px, py, mouth, wide } = lampHead()
  const [ex, ey] = at(...LAMP.elbow)
  const back = 4.2
  const shadeP: Vec2[] = [
    [hx + nx * back - ax * 3, hy + ny * back - ay * 3],
    [mouth[0] + nx * wide, mouth[1] + ny * wide],
    [mouth[0] - nx * wide, mouth[1] - ny * wide],
    [hx - nx * back - ax * 3, hy - ny * back - ay * 3],
  ]
  const angle = (Math.atan2(ny, nx) * 180) / Math.PI
  const rx = 66
  const ry = rx * 0.58
  const cone = `M${mouth[0] + nx * wide},${mouth[1] + ny * wide} L${px + rx},${py} A${rx},${ry} 0 0 1 ${px - rx},${py} L${mouth[0] - nx * wide},${mouth[1] - ny * wide} Z`
  return (
    <g>
      <defs>
        <linearGradient id="ws-cone" gradientUnits="userSpaceOnUse" x1={mouth[0]} y1={mouth[1]} x2={px} y2={py + ry}>
          <stop offset="0" stopColor={HAND} stopOpacity={0.42} />
          <stop offset="0.7" stopColor={TONES.amber} stopOpacity={0.1} />
          <stop offset="1" stopColor={TONES.amber} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={cone} fill="url(#ws-cone)" opacity={0.35 + 0.65 * lamp} style={{ mixBlendMode: 'screen' }} />
      <path d={`M${ex},${ey} L${hx},${hy}`} fill="none" stroke={INK} strokeWidth={4.6} strokeLinecap="round" />
      <path d={`M${ex},${ey} L${hx},${hy}`} fill="none" stroke={ARM} strokeWidth={2.6} strokeLinecap="round" />
      <path d={`M${ex + 1},${ey - 2.4} L${hx + 1},${hy - 2.4}`} fill="none" stroke="#8a9cc7" strokeWidth={0.8} opacity={0.7} />
      <circle cx={ex} cy={ey} r={3} fill={ARM} stroke={INK} strokeWidth={0.8} />
      <circle cx={hx} cy={hy} r={2.6} fill={ARM} stroke={INK} strokeWidth={0.8} />
      <polygon points={pts(shadeP)} fill="#52669a" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
      <polygon points={pts([shadeP[0], shadeP[1], mouth, [hx - ax * 3, hy - ay * 3]])} fill="#7086ba" />
      <circle cx={mouth[0]} cy={mouth[1]} r={16} fill={TONES.amber} opacity={0.25 + 0.3 * lamp} filter="url(#ws-glow)" />
      <ellipse cx={mouth[0]} cy={mouth[1]} rx={wide} ry={4} transform={`rotate(${angle.toFixed(2)} ${mouth[0]} ${mouth[1]})`} fill={HAND} stroke={INK} strokeWidth={0.9} />
      <ellipse cx={mouth[0] - ax * 1.2} cy={mouth[1] - ay * 1.2} rx={wide * 0.45} ry={2} transform={`rotate(${angle.toFixed(2)} ${mouth[0]} ${mouth[1]})`} fill="#fffbea" />
    </g>
  )
})

/** A dark laptop open in front of the monitor, its screen faintly lit. */
export const Laptop = memo(function Laptop() {
  const b = { x: 5.95, y: 1.18, w: 1.3, d: 0.74, h: 0.05 }
  const z = DESK.top + b.h
  const lidTop = z + 0.72
  const lid: Vec2[] = [at(b.x, b.y, z), at(b.x + b.w, b.y, z), at(b.x + b.w, b.y - 0.16, lidTop), at(b.x, b.y - 0.16, lidTop)]
  const inset = (u: number, v: number): Vec2 => {
    // u across the lid (0..1), v up it (0..1).
    const p0 = at(b.x + b.w * u, b.y - 0.16 * v, z + 0.72 * v)
    return p0
  }
  const screen: Vec2[] = [inset(0.06, 0.1), inset(0.94, 0.1), inset(0.94, 0.92), inset(0.06, 0.92)]
  const keys: Vec2[] = [at(b.x + 0.1, b.y + 0.08, z), at(b.x + b.w - 0.1, b.y + 0.08, z), at(b.x + b.w - 0.1, b.y + 0.42, z), at(b.x + 0.1, b.y + 0.42, z)]
  const pad: Vec2[] = [at(b.x + 0.48, b.y + 0.5, z), at(b.x + 0.82, b.y + 0.5, z), at(b.x + 0.82, b.y + 0.68, z), at(b.x + 0.48, b.y + 0.68, z)]
  return (
    <g>
      <Contact x={b.x} y={b.y} z={DESK.top} w={b.w} d={b.d} grow={0.08} opacity={0.4} />
      <polygon points={pts(lid)} fill="#1f2330" stroke={INK} strokeWidth={0.9} strokeLinejoin="round" />
      <polygon points={pts(screen)} fill="#14223c" />
      <g stroke="#5e78a8" strokeWidth={0.9} opacity={0.55}>
        {[0.3, 0.45, 0.6, 0.75].map((v, i) => {
          const [p0, p1] = [inset(0.14, v), inset(i % 2 ? 0.5 : 0.7, v)]
          return <line key={v} x1={p0[0]} y1={p0[1]} x2={p1[0]} y2={p1[1]} />
        })}
      </g>
      <Box {...b} z={DESK.top} color="#2a2f3d" />
      <polygon points={pts(keys)} fill="#171a24" />
      <polygon points={pts(pad)} fill="#353b4b" />
    </g>
  )
})

const MUG = { x: 7.75, y: 1.62 }
export const Mug = memo(function Mug() {
  const top = DESK.top + 0.48
  const [mx, my] = at(MUG.x, MUG.y, top)
  const [hx, hy] = at(MUG.x + 0.24, MUG.y - 0.1, DESK.top + 0.24)
  return (
    <g>
      <Contact x={MUG.x - 0.25} y={MUG.y - 0.25} z={DESK.top} w={0.5} d={0.5} grow={0.06} opacity={0.45} />
      <path d={`M${hx - 1},${hy - 6} C${hx + 8},${hy - 8} ${hx + 8},${hy + 5} ${hx - 1},${hy + 3}`} fill="none" stroke={INK} strokeWidth={3.6} />
      <path d={`M${hx - 1},${hy - 6} C${hx + 8},${hy - 8} ${hx + 8},${hy + 5} ${hx - 1},${hy + 3}`} fill="none" stroke="#9fb0d4" strokeWidth={2} />
      <Cyl x={MUG.x} y={MUG.y} z={DESK.top} r={0.25} h={0.48} color="#d6e0f5" />
      <ellipse cx={mx} cy={my + 0.6} rx={9} ry={5} fill="#2a1d18" />
      <g stroke={ICE} strokeWidth={1.4} strokeLinecap="round" fill="none">
        {[-3.5, 0.5, 4].map((dx, i) => (
          <path
            key={i}
            className={styles.steam}
            style={{ animationDelay: `${-i * 1.1}s` }}
            d={`M${mx + dx},${my - 3} c-3,-4 3,-7 0,-11 c-3,-4 3,-7 0,-11`}
          />
        ))}
      </g>
    </g>
  )
})

/** Letter holder with an envelope standing in it. The envelope is the stage's "say hi" link. */
export const ENVELOPE = { x: 4.34, y: 1.5, z: DESK.top + 0.08, w: 0.74, h: 0.56 }
export const LetterTray = memo(function LetterTray({ children }: { children: ReactNode }) {
  return (
    <g>
      <Contact x={4.26} y={1.28} z={DESK.top} w={0.9} d={0.44} grow={0.06} opacity={0.45} />
      <Box x={4.26} y={1.3} z={DESK.top} w={0.9} d={0.16} h={0.3} color="#2b2f3b" />
      {children}
      <Box x={4.26} y={1.6} z={DESK.top} w={0.9} d={0.08} h={0.24} color="#353a48" />
    </g>
  )
})

export function Envelope() {
  const e = ENVELOPE
  const W = e.w * U
  const H = e.h * U
  return (
    <g transform={onFaceY(e.x, e.y, e.z + e.h)}>
      <rect x={0} y={0} width={W} height={H} fill="#eef2fb" stroke={INK} strokeWidth={0.9} />
      <path d={`M0,0 L${W / 2},${H * 0.55} L${W},0`} fill="#d3dcef" stroke="#7d8db0" strokeWidth={0.8} strokeLinejoin="round" />
      <circle cx={W / 2} cy={H * 0.55} r={2.6} fill={TONES.coral} stroke={shade(TONES.coral, -0.5)} strokeWidth={0.6} />
      <rect x={W * 0.56} y={H * 0.68} width={W * 0.3} height={1.3} fill="#9aa8c6" />
      <rect x={W * 0.56} y={H * 0.68 + 3} width={W * 0.22} height={1.3} fill="#9aa8c6" />
    </g>
  )
}

