import { memo, useRef } from 'react'
import { INK } from '../cases/iso/palette'
import { Vec2 } from '../cases/iso/projection'
import { ROOM, U, at, onFaceY, pts, seeded } from './geometry'
import { Box, Quad } from './shapes'
import { Look, Phase } from './time'
import { useFrame, useParallax } from './loop'
import styles from './workshop.module.css'

const { w: W, d: D, h: H, wall: T, floor: FT } = ROOM

/** The window on the right back wall (plane y = 0). */
export const WIN = { x0: 0.45, x1: 3.95, z0: 2.05, z1: 5.6 }
const WIN_W = (WIN.x1 - WIN.x0) * U
const WIN_H = (WIN.z1 - WIN.z0) * U
/** Black steel frame, like the real one. */
const TRIM = '#141823'
/** The zebra blind is pulled down over this fraction of the window; the sky shows below it and through its sheer bands. */
const BLIND = 0.42
const BLIND_H = WIN_H * BLIND
const SLAT = { solid: 4.4, sheer: 2.8 }

/** Floor, two back walls cut away at the top, baseboards, planks and the light washes on them. */
export const Shell = memo(function Shell({ look, lamp }: { look: Look; lamp: number }) {
  const planks: Array<[Vec2, Vec2]> = []
  for (let y = 0.62; y < D; y += 0.62) planks.push([at(0, y), at(W, y)])
  const joints: Array<[Vec2, Vec2]> = []
  const rand = seeded(9)
  for (let y = 0; y < D - 0.6; y += 0.62) {
    const x = 0.8 + rand() * (W - 1.6)
    joints.push([at(x, y), at(x, y + 0.62)])
  }
  const floorTop = pts([at(0, 0), at(W, 0), at(W, D), at(0, D)])
  const wallRFace = pts([at(0, 0), at(W, 0), at(W, 0, H), at(0, 0, H)])
  const wallLFace = pts([at(0, 0), at(0, D), at(0, D, H), at(0, 0, H)])
  return (
    <g>
      <Box x={-T} y={-T} z={-FT} w={W + T} d={D + T} h={FT} color="#1a3058" top={look.floor} left="#132648" right="#0d1c38" edge="#050e20" />
      <g stroke="#cfe0ff" strokeWidth={0.7} opacity={0.05}>
        {planks.map(([a, b], i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
        ))}
        {joints.map(([a, b], i) => (
          <line key={`j${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
        ))}
      </g>
      <Box x={-T} y={-T} w={W + T} d={T} h={H} color="#2b4677" top="#2e4a7c" left={look.wallR} right="#0e1d3a" edge="#050e20" />
      <Box x={-T} y={0} w={T} d={D} h={H} color="#2b4677" top="#2a4474" right={look.wallL} left="#0c1a33" edge="#050e20" />
      <Quad face="left" x={0} y={0} z={0} w={W} h={0.2} fill="#0d1a34" />
      <Quad face="right" x={0} y={0} z={0} d={D} h={0.2} fill="#0a162d" />

      {/* Falloff away from the lamp: the far corners of the room sit in shadow. */}
      <g fill="url(#ws-vignette)" opacity={look.shade}>
        <polygon points={floorTop} />
        <polygon points={wallRFace} />
        <polygon points={wallLFace} />
      </g>

      {/* Warm wash of the lamp and the screen on the wall behind the desk, and on the floor below it. */}
      <g opacity={lamp}>
        <g transform={onFaceY(0, 0, H)} clipPath="url(#ws-wall-r)">
          <ellipse cx={5.2 * U} cy={(H - 3.1) * U} rx={150} ry={105} fill="url(#ws-warm)" />
          <ellipse cx={6.4 * U} cy={(H - 3.3) * U} rx={78} ry={50} fill="url(#ws-warm)" opacity={0.7} />
        </g>
        <polygon points={floorTop} fill="url(#ws-floor-warm)" />
      </g>

      <WindowSpill look={look} />
    </g>
  )
})

/** The window's light on the floor: four panes, split by the mullion shadows. */
function WindowSpill({ look }: { look: Look }) {
  const slope = 0.9
  const skew = 0.14
  const panes: Vec2[][] = []
  const third = (WIN.x1 - WIN.x0) / 3
  const zTop = WIN.z1 - (WIN.z1 - WIN.z0) * BLIND
  const hit = (x: number, z: number): Vec2 => {
    const y = z * slope
    return at(x + y * skew + 0.2, y)
  }
  for (let k = 0; k < 3; k++) {
    const xa = WIN.x0 + third * k + 0.05
    const xb = WIN.x0 + third * (k + 1) - 0.05
    panes.push([hit(xa, WIN.z0), hit(xb, WIN.z0), hit(xb, zTop), hit(xa, zTop)])
  }
  return (
    <g fill={look.spill} opacity={look.spillOpacity} filter="url(#ws-soft)" className={styles.fade}>
      {panes.map((p, i) => (
        <polygon key={i} points={pts(p)} />
      ))}
    </g>
  )
}

const STARS = (() => {
  const rand = seeded(3)
  return Array.from({ length: 20 }, () => ({
    a: 3 + rand() * (WIN_W - 6),
    b: 3 + rand() * WIN_H * 0.55,
    r: 0.45 + rand() * 0.75,
    delay: -rand() * 5,
    dur: 2.6 + rand() * 3.5,
  }))
})()

interface Building {
  x: number
  w: number
  top: number
  lights: Array<{ a: number; b: number; blink: boolean }>
}

function skyline(seed: number, top: [number, number], withLights: boolean): Building[] {
  const rand = seeded(seed)
  const out: Building[] = []
  let x = -10
  while (x < WIN_W + 10) {
    const w = 7 + rand() * 11
    const t = top[0] + rand() * (top[1] - top[0])
    const lights: Building['lights'] = []
    if (withLights) {
      for (let b = t + 3; b < WIN_H - 2; b += 4) {
        for (let a = x + 2; a < x + w - 2.5; a += 3.2) if (rand() < 0.22) lights.push({ a, b, blink: rand() < 0.15 })
      }
    }
    out.push({ x, w, top: t, lights })
    x += w + (rand() < 0.3 ? 1.5 : 0)
  }
  return out
}

const FAR = skyline(5, [WIN_H * 0.58, WIN_H * 0.74], false)
const NEAR = skyline(8, [WIN_H * 0.68, WIN_H * 0.86], true)

const buildingPath = (list: Building[]) =>
  'M-12,' + (WIN_H + 4) + ' ' + list.map((b) => `L${b.x.toFixed(1)},${b.top.toFixed(1)} L${(b.x + b.w).toFixed(1)},${b.top.toFixed(1)}`).join(' ') + ` L${WIN_W + 12},${WIN_H + 4} Z`

/** The window: frame, sill, and the visitor's sky behind the glass, with a skyline. */
export function Window({ look, phase }: { look: Look | null; phase: Phase | null }) {
  const skyRef = useRef<SVGGElement>(null)
  const p = useParallax()
  useFrame(() => {
    const el = skyRef.current
    if (!el) return
    const v = `translate(${(-p.x * 4).toFixed(1)} ${(-p.y * 2.5).toFixed(1)})`
    if (el.getAttribute('transform') !== v) el.setAttribute('transform', v)
  })
  return (
    <g>
      <g transform={onFaceY(WIN.x0, 0, WIN.z1)}>
        <rect x={-4.5} y={-4.5} width={WIN_W + 9} height={WIN_H + 9} fill={TRIM} stroke={INK} strokeWidth={1} />
        <rect x={0} y={0} width={WIN_W} height={WIN_H} fill="#0a1530" />
        <g clipPath="url(#ws-window)">
          {look && phase && (
            <g key={phase} className={styles.fadeIn}>
              <g ref={skyRef}>
                <rect x={-10} y={-10} width={WIN_W + 20} height={WIN_H + 20} fill={`url(#ws-sky-${phase})`} />
                {look.stars > 0 &&
                  STARS.map((s, i) => (
                    <circle
                      key={i}
                      cx={s.a}
                      cy={s.b}
                      r={s.r}
                      fill="#eef3ff"
                      opacity={look.stars}
                      className={styles.twinkle}
                      style={{ animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }}
                    />
                  ))}
                {look.moon > 0 && <Moon />}
                {look.sun && (
                  <g>
                    <circle cx={WIN_W * 0.34} cy={look.sun.y * WIN_H} r={22} fill={look.sun.color} opacity={0.35} filter="url(#ws-glow)" />
                    <circle cx={WIN_W * 0.34} cy={look.sun.y * WIN_H} r={10} fill={look.sun.color} />
                  </g>
                )}
                {look.cloud > 0 && (
                  <g transform={`translate(0 ${(BLIND_H - 6).toFixed(1)})`}>
                    <Cloud opacity={look.cloud} />
                  </g>
                )}
                <path d={buildingPath(FAR)} fill={look.far} />
                <path d={buildingPath(NEAR)} fill={look.near} />
                {look.lit > 0 &&
                  NEAR.flatMap((b, i) =>
                    b.lights.map((l, j) => (
                      <rect
                        key={`${i}-${j}`}
                        x={l.a}
                        y={l.b}
                        width={1.5}
                        height={1.9}
                        fill="#fde68a"
                        opacity={look.lit * 0.85}
                        className={l.blink ? styles.blinkSlow : undefined}
                        style={l.blink ? { animationDelay: `${-(i * 1.7 + j)}s` } : undefined}
                      />
                    )),
                  )}
              </g>
            </g>
          )}
          {/* Glass: two faint reflections. */}
          <polygon points={`12,0 26,0 2,${WIN_H * 0.45} -6,${WIN_H * 0.45}`} fill="#ffffff" opacity={0.05} />
          <polygon points={`32,0 37,0 9,${WIN_H * 0.62} 4,${WIN_H * 0.62}`} fill="#ffffff" opacity={0.04} />
        </g>
        <Blind />
        {[1, 2].map((k) => (
          <rect key={k} x={(WIN_W * k) / 3 - 1.5} y={0} width={3} height={WIN_H} fill={TRIM} stroke={INK} strokeWidth={0.6} />
        ))}
        <rect x={0} y={0} width={WIN_W} height={WIN_H} fill="none" stroke={INK} strokeWidth={0.8} opacity={0.8} />
      </g>
      <Box x={WIN.x0 - 0.16} y={0} z={WIN.z0 - 0.14} w={WIN.x1 - WIN.x0 + 0.32} d={0.2} h={0.12} color="#1c212d" edge={INK} />
    </g>
  )
}

/** Zebra blind: alternating solid and sheer bands under a roller, pulled part way down. */
const Blind = memo(function Blind() {
  const bands: number[] = []
  for (let b = 5; b < BLIND_H - SLAT.solid; b += SLAT.solid + SLAT.sheer) bands.push(b)
  return (
    <g>
      <rect x={0} y={0} width={WIN_W} height={BLIND_H} fill="#c9d4ea" opacity={0.08} />
      {bands.map((b) => (
        <rect key={b} x={0} y={b} width={WIN_W} height={SLAT.solid} fill="#10141e" opacity={0.93} />
      ))}
      <rect x={0} y={BLIND_H - 2} width={WIN_W} height={2.4} fill="#1d2230" stroke={INK} strokeWidth={0.5} />
      <rect x={-1} y={0} width={WIN_W + 2} height={5} fill="#1a1f2b" stroke={INK} strokeWidth={0.6} />
      <rect x={WIN_W * 0.82} y={BLIND_H} width={0.6} height={10} fill="#5c6478" />
      <circle cx={WIN_W * 0.82 + 0.3} cy={BLIND_H + 10.5} r={0.9} fill="#5c6478" />
    </g>
  )
})

function Moon() {
  const cx = WIN_W * 0.7
  const cy = WIN_H * 0.5
  const r = 6.5
  return (
    <g>
      <circle cx={cx} cy={cy} r={15} fill="#d6e4ff" opacity={0.12} filter="url(#ws-glow)" />
      <path d={`M${cx + 1},${cy - r} A${r},${r} 0 1 0 ${cx + 1},${cy + r} A${r * 0.78},${r} 0 1 1 ${cx + 1},${cy - r} Z`} fill="#eef3ff" />
    </g>
  )
}

function Cloud({ opacity }: { opacity: number }) {
  return (
    <g opacity={opacity * 0.9} className={styles.drift}>
      <g fill="#f5f9ff">
        <ellipse cx={0} cy={26} rx={11} ry={4.5} />
        <circle cx={-4} cy={23} r={4.5} />
        <circle cx={3} cy={21.5} r={5.5} />
      </g>
      <g fill="#f5f9ff" opacity={0.75} transform="translate(46 14) scale(0.7)">
        <ellipse cx={0} cy={26} rx={11} ry={4.5} />
        <circle cx={-4} cy={23} r={4.5} />
        <circle cx={3} cy={21.5} r={5.5} />
      </g>
    </g>
  )
}

/** "FIG. 0 · THE WORKSHOP · 23:41 YOUR TIME", printed on the floor slab's front-left edge like the case scenes. */
export function FigCaption({ label, size, compact }: { label: string | null; size: number; compact: boolean }) {
  return (
    <text
      transform={onFaceY(0.5, D, -FT / 2)}
      y={size * 0.36}
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      fontSize={size}
      letterSpacing={1.4}
      fill="#8fa3c7"
    >
      {compact ? `FIG. 0${label ? ` · ${label} YOUR TIME` : ' · THE WORKSHOP'}` : `FIG. 0 · THE WORKSHOP${label ? ` · ${label} YOUR TIME` : ''}`}
    </text>
  )
}

