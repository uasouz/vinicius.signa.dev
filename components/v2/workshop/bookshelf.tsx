import { ReactNode, memo, useRef } from 'react'
import { INK, TONES, shade } from '../cases/iso/palette'
import { Vec2 } from '../cases/iso/projection'
import { U, at, hash, onFaceX, onTop, seeded } from './geometry'
import { useFrame } from './loop'
import { Box, Contact, Cyl, Quad } from './shapes'
import styles from './workshop.module.css'

/**
 * A tall, narrow wooden bookcase against the left wall, filled like the real one:
 * colourful spines and a rainbow boxed set, a row of big-headed figures, a blue
 * gamepad, a swordsman figure. Plus the nods: a D&D handbook and the d20 (the stage
 * makes it rollable), a cyberpunk corner (neon spines, a Neuromancer paperback, a tiny
 * CRT tuned to a dead channel) and the CV, which is the résumé link. On top: a board
 * game box, a wooden hand throwing horns, and a small tricolour flag.
 */

export const SHELF = { x: 0, y: 0.55, w: 0.95, d: 2.0, h: 4.9 }
const WOOD = '#7a5536'
const BACK = '#2a1c13'
const BOARD = 0.1
const GAP = 0.832
const LEVELS = Array.from({ length: 5 }, (_, i) => {
  const z0 = 0.22 + i * (GAP + BOARD)
  return { z0, z1: z0 + GAP }
})
const BOOK_COLORS = ['#23262f', '#2c3140', '#5b3f8c', '#2f6f73', '#a8843c', '#7a2e35', '#cfc6b0', '#4b5874', '#2f5e45', '#23262f']
const RAINBOW = ['#d9534a', '#f08a3c', '#f2c94c', '#6bbf59', '#3b82f6', '#6c5ce7', '#b05cc4'].map((c) => shade(c, -0.18))
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'
const NEON_PINK = '#ff5ad1'
const NEON_CYAN = '#5ef2ff'

export interface BookGeo {
  x: number
  y: number
  z: number
  w: number
  d: number
  h: number
  color: string
}

type SpecialKind = 'handbook' | 'd20' | 'neonPink' | 'neonCyan' | 'neuro' | 'cv' | 'cube' | 'crt' | 'figures' | 'swordsman' | 'rainbow' | 'gamepad'
interface Special {
  kind: SpecialKind
  y0: number
  y1: number
}

/** The CV book: middle shelf, pale and a little proud of the others. */
export const CV_BOOK: BookGeo = { x: 0.1, y: 1.5, z: LEVELS[2].z0, w: 0.84, d: 0.4, h: 0.74, color: '#e4eaf8' }
/** Where the d20 rests, in world units; the stage draws it there through the d20 slot. */
export const D20_AT = { x: 0.76, y: 1.98, z: LEVELS[1].z0 }

/** Fixed pieces per level (y ranges along the shelf); the rest fills with plain books. */
const LAYOUT: Special[][] = [
  [{ kind: 'crt', y0: 1.7, y1: 2.22 }],
  [
    { kind: 'handbook', y0: 0.72, y1: 1.12 },
    { kind: 'd20', y0: 1.86, y1: 2.43 },
  ],
  [
    { kind: 'neonPink', y0: 0.7, y1: 0.84 },
    { kind: 'neonCyan', y0: 0.855, y1: 0.995 },
    { kind: 'neuro', y0: 1.01, y1: 1.15 },
    { kind: 'cube', y0: 1.2, y1: 1.42 },
    { kind: 'cv', y0: CV_BOOK.y, y1: CV_BOOK.y + CV_BOOK.d },
  ],
  [{ kind: 'figures', y0: 1.22, y1: 2.14 }],
  [
    { kind: 'swordsman', y0: 0.67, y1: 0.96 },
    { kind: 'rainbow', y0: 0.99, y1: 1.56 },
    { kind: 'gamepad', y0: 1.59, y1: 2.43 },
  ],
]

type Item = { kind: 'book'; b: BookGeo } | Special

const ITEMS: Item[][] = (() => {
  const rand = seeded(23)
  return LEVELS.map((lvl, li) => {
    const out: Item[] = []
    const specials = LAYOUT[li]
    let y = SHELF.y + 0.13
    const end = SHELF.y + SHELF.d - 0.13
    while (y < end - 0.1) {
      const here = specials.find((s) => y >= s.y0 - 0.001 && y < s.y1)
      if (here) {
        out.push(here)
        y = here.y1 + 0.015
        continue
      }
      const next = specials.find((s) => s.y0 > y)
      const limit = Math.min(end, next ? next.y0 - 0.015 : end)
      if (limit - y < 0.09) {
        y = next ? next.y0 : end
        continue
      }
      const d = Math.min(0.1 + rand() * 0.12, limit - y)
      const h = GAP * (0.66 + rand() * 0.26)
      const depth = 0.62 + rand() * 0.16
      out.push({ kind: 'book', b: { x: 0.78 - depth + 0.1, y, z: lvl.z0, w: depth, d, h, color: BOOK_COLORS[Math.floor(rand() * BOOK_COLORS.length)] } })
      y += d + 0.01
    }
    return out
  })
})()

function Book({ b }: { b: BookGeo }) {
  return (
    <g>
      <Box {...b} lw={0.7} />
      {b.d > 0.16 && b.h > 0.5 && (
        <Quad face="right" x={b.x + b.w} y={b.y + 0.04} z={b.z + b.h * 0.72} d={b.d - 0.08} h={0.06} fill={shade(b.color, 0.35)} opacity={0.7} />
      )}
    </g>
  )
}

/** Spine art: a group in the spine's plane, local px with (0, 0) at its top-left. */
function Spine({ b, children }: { b: BookGeo; children: ReactNode }) {
  return <g transform={onFaceX(b.x + b.w, b.y + b.d, b.z + b.h)}>{children}</g>
}

function Handbook({ s, z0, gap }: { s: Special; z0: number; gap: number }) {
  const b: BookGeo = { x: 0.1, y: s.y0, z: z0, w: 0.82, d: s.y1 - s.y0, h: gap * 0.93, color: '#9b3a34' }
  const W = b.d * U
  const H = b.h * U
  const ink = '#e9d8b9'
  return (
    <g>
      <Box {...b} lw={0.8} />
      <Spine b={b}>
        <rect x={0} y={3} width={W} height={1.3} fill={ink} opacity={0.85} />
        <rect x={0} y={5.4} width={W} height={0.6} fill={ink} opacity={0.6} />
        <rect x={0} y={H - 5} width={W} height={1.3} fill={ink} opacity={0.85} />
        <polygon points={`${W / 2},${H * 0.4 - 3.2} ${W / 2 + 2.4},${H * 0.4} ${W / 2},${H * 0.4 + 3.2} ${W / 2 - 2.4},${H * 0.4}`} fill="none" stroke={ink} strokeWidth={0.8} />
        <circle cx={W / 2} cy={H * 0.4} r={0.8} fill={ink} />
      </Spine>
    </g>
  )
}

function NeonBook({ s, z0, gap, neon }: { s: Special; z0: number; gap: number; neon: 'pink' | 'cyan' }) {
  const pink = neon === 'pink'
  const b: BookGeo = { x: 0.14, y: s.y0, z: z0, w: 0.76, d: s.y1 - s.y0, h: gap * (pink ? 0.8 : 0.88), color: pink ? '#3b1d4a' : '#123843' }
  const W = b.d * U
  const H = b.h * U
  const glow = pink ? NEON_PINK : NEON_CYAN
  return (
    <g>
      <Box {...b} lw={0.7} />
      <Spine b={b}>
        <rect x={W * 0.38} y={2.5} width={1} height={H - 5} fill={glow} opacity={0.75} />
        {pink ? (
          <g>
            <rect x={0.6} y={H * 0.42} width={W * 0.55} height={1.1} fill={glow} />
            <rect x={W * 0.35} y={H * 0.42 + 1.6} width={W * 0.55} height={0.8} fill={NEON_CYAN} opacity={0.8} />
          </g>
        ) : (
          // The lit edge: flickers like a sign that needs a new transformer.
          <g className={styles.neon}>
            <rect x={-0.3} y={1} width={1.1} height={H - 2} fill={glow} filter="url(#ws-led)" opacity={0.9} />
            <rect x={-0.1} y={1} width={0.7} height={H - 2} fill="#d9fdff" />
          </g>
        )}
      </Spine>
    </g>
  )
}

/** Grey levels for TV static. */
const STATIC = ['#4a5266', '#7d869c', '#a9b1c3', '#cdd3df', '#eef1f6']

/** The Neuromancer paperback: a grey spine of TV static and its title in tiny mono. */
function NeuroBook({ s, z0, gap, noise }: { s: Special; z0: number; gap: number; noise: (el: SVGRectElement | null) => void }) {
  const b: BookGeo = { x: 0.22, y: s.y0, z: z0, w: 0.64, d: s.y1 - s.y0, h: gap * 0.74, color: '#7b8399' }
  const W = b.d * U
  const H = b.h * U
  const rand = seeded(77)
  return (
    <g>
      <Box {...b} lw={0.7} />
      <Spine b={b}>
        {/* A band of static at the head of the spine: the sky above the port. */}
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} ref={noise} x={(i % 4) * (W / 4)} y={0.8 + Math.floor(i / 4) * 1.1} width={W / 4 + 0.05} height={1.15} fill={STATIC[Math.floor(rand() * STATIC.length)]} />
        ))}
        <text transform={`translate(${W / 2 + 0.95} ${H - 1.5}) rotate(-90)`} fontSize={2.6} letterSpacing={0.1} fontWeight={700} fill="#111827" style={{ fontFamily: MONO }}>
          NEUROMANCER
        </text>
      </Spine>
    </g>
  )
}

/** A tiny CRT, tuned to a dead channel. */
function Crt({ s, z0, noise }: { s: Special; z0: number; noise: (el: SVGRectElement | null) => void }) {
  const g = { x: 0.34, y: s.y0, z: z0, w: 0.56, d: s.y1 - s.y0, h: 0.5 }
  const W = g.d * U
  const H = g.h * U
  const [ax, ay] = at(g.x + g.w * 0.4, g.y + g.d / 2, g.z + g.h)
  const [sx0, sy0] = at(g.x + g.w + 0.25, g.y + g.d / 2, g.z + 0.05)
  const cols = 10
  const rows = 7
  const sx = 3.2
  const sy = 2.6
  const sw = (W - sx * 2 - 4.5) / cols
  const sh = (H - sy * 2) / rows
  return (
    <g>
      <g stroke="#c3cce0" strokeWidth={1} strokeLinecap="round">
        <line x1={ax} y1={ay} x2={ax - 7} y2={ay - 9} />
        <line x1={ax} y1={ay} x2={ax + 5} y2={ay - 9.5} />
      </g>
      <circle cx={ax} cy={ay} r={1.4} fill="#56607d" />
      <Box {...g} color="#8a93a8" lw={0.8} />
      <g transform={onFaceX(g.x + g.w, g.y + g.d, g.z + g.h)}>
        <rect x={sx - 1} y={sy - 1} width={W - sx * 2 - 4.5 + 2} height={H - sy * 2 + 2} rx={2.4} fill="#1b2133" />
        <g>
          {Array.from({ length: cols * rows }, (_, i) => (
            <rect key={i} ref={noise} x={sx + (i % cols) * sw} y={sy + Math.floor(i / cols) * sh} width={sw + 0.05} height={sh + 0.05} fill={STATIC[i % STATIC.length]} />
          ))}
        </g>
        <rect x={sx} y={sy} width={W - sx * 2 - 4.5} height={H - sy * 2} rx={1.8} fill="#ffffff" opacity={0.12} />
        {/* Knobs on the right of the screen. */}
        <circle cx={W - 4.6} cy={H * 0.32} r={1.2} fill="#2b3142" />
        <circle cx={W - 4.6} cy={H * 0.62} r={1.2} fill="#2b3142" />
      </g>
      {/* The static's cold light. */}
      <ellipse cx={sx0} cy={sy0} rx={12} ry={7} fill="#cdd3df" opacity={0.12} filter="url(#ws-glow)" />
    </g>
  )
}

/** A small chrome cube with a holographic top. */
function Trinket({ s, z0 }: { s: Special; z0: number }) {
  const g = { x: 0.6, y: s.y0, z: z0, w: s.y1 - s.y0, d: s.y1 - s.y0, h: s.y1 - s.y0 }
  return (
    <g>
      <Box {...g} color="#c6cee2" lw={0.7} />
      <Quad face="right" x={g.x + g.w} y={g.y + 0.04} z={g.z + 0.04} d={g.d - 0.08} h={g.h - 0.08} fill="url(#ws-holo)" opacity={0.8} />
    </g>
  )
}

/** A boxed set: matching spines in rainbow order under one sleeve. */
function Rainbow({ s, z0 }: { s: Special; z0: number }) {
  const n = RAINBOW.length
  const d = (s.y1 - s.y0) / n
  const h = GAP * 0.82
  return (
    <g>
      {RAINBOW.map((c, i) => {
        const b: BookGeo = { x: 0.14, y: s.y0 + i * d, z: z0, w: 0.6, d, h, color: c }
        return (
          <g key={i}>
            <Box {...b} lw={0.6} />
            <Spine b={b}>
              <rect x={0} y={2.4} width={d * U} height={1.2} fill="#f4ecd8" opacity={0.7} />
              <rect x={d * U * 0.3} y={h * U * 0.45} width={d * U * 0.4} height={4} fill="#f4ecd8" opacity={0.45} />
            </Spine>
          </g>
        )
      })}
    </g>
  )
}

/** Four big-headed collectible figures in a row, on little bases. Generic faces, different hair. */
function Figures({ s, z0 }: { s: Special; z0: number }) {
  const kinds = [
    { hair: '#cfd3da', body: '#7d808c', beard: true },
    { hair: '#e8c872', body: '#5e7a3e', beard: false },
    { hair: '#3a2a22', body: '#4a3b5c', beard: false },
    { hair: '#8a5a3a', body: '#7a4a2c', beard: true },
  ]
  const step = (s.y1 - s.y0) / kinds.length
  return (
    <g>
      {kinds.map((k, i) => {
        const [x, y] = at(0.7, s.y0 + step * (i + 0.5), z0)
        return (
          <g key={i} stroke={INK} strokeWidth={0.5}>
            <ellipse cx={x} cy={y} rx={4.4} ry={2.2} fill="#1b1f2a" />
            <rect x={x - 2.8} y={y - 8} width={5.6} height={7.6} rx={1.2} fill={k.body} />
            <circle cx={x} cy={y - 12.5} r={5} fill="#efd2b4" />
            <path d={`M${x - 5.2},${y - 12} C${x - 5.4},${y - 19} ${x + 5.4},${y - 19} ${x + 5.2},${y - 12} C${x + 3},${y - 14.6} ${x - 3},${y - 14.6} ${x - 5.2},${y - 12} Z`} fill={k.hair} />
            {k.beard && <path d={`M${x - 3.4},${y - 10.6} C${x - 3},${y - 6.4} ${x + 3},${y - 6.4} ${x + 3.4},${y - 10.6} Z`} fill={k.hair} />}
            <circle cx={x - 1.8} cy={y - 12} r={0.75} fill="#05070b" stroke="none" />
            <circle cx={x + 1.8} cy={y - 12} r={0.75} fill="#05070b" stroke="none" />
          </g>
        )
      })}
    </g>
  )
}

/** A small anime-style figure: spiky hair, long coat, a sword held up across the body. */
function Swordsman({ s, z0 }: { s: Special; z0: number }) {
  const [x, y] = at(0.76, (s.y0 + s.y1) / 2, z0)
  return (
    <g stroke={INK} strokeWidth={0.5} strokeLinejoin="round" transform={`translate(${x} ${y}) scale(0.82) translate(${-x} ${-y})`}>
      <ellipse cx={x} cy={y} rx={5} ry={2.4} fill="#1b1f2a" />
      <path d={`M${x - 3.5},${y - 1} L${x - 2.2},${y - 12} L${x + 2.2},${y - 12} L${x + 3.8},${y - 1} Z`} fill="#2b2f45" />
      <rect x={x - 2.4} y={y - 17} width={4.8} height={6} rx={1} fill="#3a3f5c" />
      <circle cx={x} cy={y - 19.6} r={2.6} fill="#efd2b4" />
      <path d={`M${x - 3.2},${y - 19.4} L${x - 4.4},${y - 23} L${x - 1.6},${y - 21.6} L${x - 0.6},${y - 24.8} L${x + 1},${y - 21.8} L${x + 3.6},${y - 23.6} L${x + 3},${y - 19.6} Z`} fill="#f2d16b" />
      {/* The sword: a long thin blade from the hands, up and to the left. */}
      <line x1={x + 2} y1={y - 11} x2={x - 9} y2={y - 26} stroke="#dfe6f2" strokeWidth={1.1} />
      <line x1={x + 0.6} y1={y - 12.8} x2={x + 3.4} y2={y - 10.6} stroke="#8a6a3a" strokeWidth={1.4} />
    </g>
  )
}

/** A blue gamepad lying on the shelf; its little light bar blinks now and then. */
function Gamepad({ s, z0 }: { s: Special; z0: number }) {
  const led = useRef<SVGRectElement>(null)
  useFrame((t) => {
    const p = t % 5200
    const on = (p > 4400 && p < 4520) || (p > 4680 && p < 4800)
    led.current?.setAttribute('opacity', on ? '1' : '0.25')
  })
  const blue = '#2f5fd0'
  // Drawn 11 wide and 17 long, then swapped so its length points into the room (+x).
  const body = 'M1,3 C1,1 2.5,0 4.5,0 L4.5,17 C2.5,17 1,16 1,14 Z M4,0 L8,0 C10.5,0 11,2 11,4 L11,5 C11,6.5 9.5,6.5 9,6 L9,11 C9.5,10.5 11,10.5 11,12 L11,13 C11,15 10.5,17 8,17 L4,17 Z'
  return (
    <g>
      <g transform={`translate(0 2.2) ${onTop(0.36, s.y0 + 0.02, z0)} matrix(0 1 1 0 0 0)`}>
        <path d={body} fill="#0f1d4a" />
      </g>
      <g transform={`${onTop(0.36, s.y0 + 0.02, z0 + 0.07)} matrix(0 1 1 0 0 0)`}>
        <path d={body} fill={blue} stroke="#0b1640" strokeWidth={0.5} strokeLinejoin="round" />
        <rect x={5.6} y={2.4} width={1.2} height={3.6} fill="#13214f" />
        <rect x={4.6} y={3.6} width={3.2} height={1.2} fill="#13214f" />
        {[
          [5.4, 11.6],
          [7.4, 12.8],
          [5.4, 14],
          [3.4, 12.8],
        ].map(([a, b], i) => (
          <circle key={i} cx={a} cy={b} r={0.7} fill="#c9d4f2" opacity={0.8} />
        ))}
        <circle cx={8.2} cy={7} r={1.4} fill="#13214f" />
        <circle cx={8.2} cy={10} r={1.4} fill="#13214f" />
        <rect ref={led} x={1.6} y={6.4} width={1} height={4.2} rx={0.4} fill={TONES.teal} opacity={0.25} />
      </g>
    </g>
  )
}

/** On top of the bookcase: an upright board game box with a hex-tile cover. */
function GameBox() {
  const g = { x: 0.1, y: SHELF.y + 0.12, z: SHELF.h, w: 0.24, d: 0.92, h: 1.0 }
  const W = g.d * U
  const H = g.h * U
  const hex = (cx: number, cy: number, r: number, fill: string) => (
    <polygon
      key={`${cx},${cy}`}
      points={Array.from({ length: 6 }, (_, k) => `${(cx + r * Math.cos((k * Math.PI) / 3 + Math.PI / 6)).toFixed(2)},${(cy + r * Math.sin((k * Math.PI) / 3 + Math.PI / 6)).toFixed(2)}`).join(' ')}
      fill={fill}
      stroke="#3a120e"
      strokeWidth={0.4}
    />
  )
  const r = 3.4
  const dx = r * Math.sqrt(3)
  const tiles: Array<[number, number, string]> = [
    [W / 2 - dx, H * 0.58, '#d9b26a'],
    [W / 2, H * 0.58, '#5e8c4a'],
    [W / 2 + dx, H * 0.58, '#c9c2a8'],
    [W / 2 - dx / 2, H * 0.58 + r * 1.5, '#a8432d'],
    [W / 2 + dx / 2, H * 0.58 + r * 1.5, '#d9b26a'],
    [W / 2 - dx / 2, H * 0.58 - r * 1.5, '#5e8c4a'],
    [W / 2 + dx / 2, H * 0.58 - r * 1.5, '#8a8f99'],
  ]
  return (
    <g>
      <Box {...g} color="#a83a30" lw={0.8} />
      <g transform={onFaceX(g.x + g.w, g.y + g.d, g.z + g.h)}>
        <rect x={2} y={2} width={W - 4} height={H * 0.24} fill="#7a1f19" />
        <rect x={W * 0.2} y={4.2} width={W * 0.6} height={2.4} rx={0.6} fill="#f2c94c" opacity={0.9} />
        <rect x={W * 0.3} y={H * 0.24 - 2.4} width={W * 0.4} height={0.9} fill="#f4ecd8" opacity={0.6} />
        {tiles.map(([cx, cy, c]) => hex(cx, cy, r, c))}
      </g>
    </g>
  )
}

/** A small wooden artist's hand on a stand, throwing the horns. */
function RockHand() {
  const [x, y] = at(0.58, 1.76, SHELF.h + 0.05)
  const wood = '#c49a6c'
  const edge = '#5a3b22'
  return (
    <g>
      <Cyl x={0.58} y={1.76} z={SHELF.h} r={0.14} h={0.05} color="#a87e52" />
      <line x1={x} y1={y} x2={x} y2={y - 6} stroke={edge} strokeWidth={1.4} />
      <g fill={wood} stroke={edge} strokeWidth={0.6} strokeLinejoin="round">
        <rect x={x - 2.2} y={y - 9} width={4.4} height={3.6} rx={1} />
        <path d={`M${x - 3.6},${y - 15} L${x + 3.4},${y - 15} L${x + 3},${y - 8.6} L${x - 3.2},${y - 8.6} Z`} />
        {/* Index and pinky up, middle and ring folded, thumb across. */}
        <rect x={x - 3.6} y={y - 22} width={1.7} height={7.4} rx={0.85} />
        <rect x={x + 1.7} y={y - 20.6} width={1.6} height={6} rx={0.8} />
        <rect x={x - 1.6} y={y - 16.8} width={1.5} height={2.6} rx={0.75} />
        <rect x={x + 0.1} y={y - 16.8} width={1.5} height={2.6} rx={0.75} />
        <path d={`M${x + 3.2},${y - 11} C${x + 5},${y - 12} ${x + 4.6},${y - 14} ${x + 2},${y - 14.2}`} fill="none" strokeWidth={1.4} stroke={edge} />
        <path d={`M${x + 3.2},${y - 11} C${x + 5},${y - 12} ${x + 4.6},${y - 14} ${x + 2},${y - 14.2}`} fill="none" strokeWidth={0.8} stroke={wood} />
      </g>
    </g>
  )
}

/** A tiny green, white and orange flag on a thin pole. */
function Flag() {
  const p = { x: 0.55, y: 2.36 }
  const [bx, by] = at(p.x, p.y, SHELF.h)
  const poleTop = SHELF.h + 1.22
  const [tx, ty] = at(p.x, p.y, poleTop)
  const stripe = 3.9
  return (
    <g>
      <Cyl x={p.x} y={p.y} z={SHELF.h} r={0.08} h={0.04} color="#56607d" />
      <line x1={bx} y1={by} x2={tx} y2={ty - 1} stroke="#c3cce0" strokeWidth={0.9} />
      <g transform={onFaceX(p.x, p.y - 0.02, poleTop - 0.02)} stroke={INK} strokeWidth={0.35}>
        <rect x={0} y={0} width={stripe} height={7.8} fill="#169b62" />
        <rect x={stripe} y={0} width={stripe} height={7.8} fill="#f4f4f0" />
        <rect x={stripe * 2} y={0} width={stripe} height={7.8} fill="#ff883e" />
      </g>
      <circle cx={tx} cy={ty - 1} r={0.9} fill="#f2c94c" />
    </g>
  )
}

interface BookshelfProps {
  /** The CV book, drawn in its place (painter's order) by the stage, inside a link. */
  cv: ReactNode
  /** The d20, drawn in its place by the stage, inside a button. */
  d20: ReactNode
  /** Hovering the Neuromancer paperback shows a callout. */
  onPeek: (id: 'neuro' | null) => void
}

export function Bookshelf({ cv, d20, onPeek }: BookshelfProps) {
  const { x, y, w, d, h } = SHELF
  const noise = useRef<SVGRectElement[]>([])
  const collect = (el: SVGRectElement | null) => {
    if (el && !noise.current.includes(el)) noise.current.push(el)
  }
  // TV static: each pixel picks a new grey every ~90 ms.
  const last = useRef(-1)
  useFrame((t) => {
    const step = Math.floor(t / 90)
    if (step === last.current) return
    last.current = step
    noise.current.forEach((el, i) => el.setAttribute('fill', STATIC[Math.floor(hash(step, i + 1) * STATIC.length)]))
  })

  return (
    <g>
      <Contact x={x} y={y} w={w} d={d} opacity={0.5} />
      <Quad face="right" x={0.04} y={y} z={0} d={d} h={h} fill={BACK} />
      <Box x={x} y={y} w={w} d={0.12} h={h} color={WOOD} />
      {LEVELS.map((lvl, li) => {
        return (
          <g key={li}>
            <Box x={x} y={y + 0.12} z={lvl.z0 - (li === 0 ? lvl.z0 : BOARD)} w={w} d={d - 0.24} h={li === 0 ? lvl.z0 : BOARD} color={WOOD} lw={0.8} />
            {ITEMS[li].map((it, i) => {
              switch (it.kind) {
                case 'book':
                  return <Book key={i} b={it.b} />
                case 'cv':
                  return <g key={i}>{cv}</g>
                case 'd20':
                  return <g key={i}>{d20}</g>
                case 'handbook':
                  return <Handbook key={i} s={it} z0={lvl.z0} gap={GAP} />
                case 'neonPink':
                case 'neonCyan':
                  return <NeonBook key={i} s={it} z0={lvl.z0} gap={GAP} neon={it.kind === 'neonPink' ? 'pink' : 'cyan'} />
                case 'neuro':
                  return (
                    <g key={i} className={styles.peek} onPointerEnter={() => onPeek('neuro')} onPointerLeave={() => onPeek(null)}>
                      <NeuroBook s={it} z0={lvl.z0} gap={GAP} noise={collect} />
                    </g>
                  )
                case 'cube':
                  return <Trinket key={i} s={it} z0={lvl.z0} />
                case 'crt':
                  return <Crt key={i} s={it} z0={lvl.z0} noise={collect} />
                case 'figures':
                  return <Figures key={i} s={it} z0={lvl.z0} />
                case 'swordsman':
                  return <Swordsman key={i} s={it} z0={lvl.z0} />
                case 'rainbow':
                  return <Rainbow key={i} s={it} z0={lvl.z0} />
                case 'gamepad':
                  return <Gamepad key={i} s={it} z0={lvl.z0} />
              }
            })}
          </g>
        )
      })}
      <Box x={x} y={y + 0.12} z={h - 0.12} w={w} d={d - 0.24} h={0.12} color={WOOD} />
      <Box x={x} y={y + d - 0.12} w={w} d={0.12} h={h} color={WOOD} />
      <g pointerEvents="none">
        <GameBox />
        <RockHand />
        <Flag />
      </g>
    </g>
  )
}

/** Where the Neuromancer paperback's spine top is, for its callout. */
export const NEURO_ANCHOR = at(0.86, 1.08, LEVELS[2].z0 + GAP * 0.74)

/** CV book, drawn by the stage inside a link. */
export function CvBook() {
  const b = CV_BOOK
  const spineW = b.d * U
  const spineH = b.h * U
  return (
    <g>
      <Box {...b} lw={0.8} />
      <Spine b={b}>
        <rect x={0} y={3} width={spineW} height={2.2} fill={TONES.coral} opacity={0.85} />
        <rect x={0} y={spineH - 5.2} width={spineW} height={2.2} fill={TONES.coral} opacity={0.85} />
        <text x={spineW / 2} y={spineH * 0.46} textAnchor="middle" fontSize={8.6} fontWeight={800} fill={INK} style={{ fontFamily: MONO }}>
          C
        </text>
        <text x={spineW / 2} y={spineH * 0.46 + 8.4} textAnchor="middle" fontSize={8.6} fontWeight={800} fill={INK} style={{ fontFamily: MONO }}>
          V
        </text>
      </Spine>
    </g>
  )
}

