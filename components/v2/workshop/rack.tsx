import { memo, useRef } from 'react'
import { INK, TONES } from '../cases/iso/palette'
import { U, hash, onFaceX } from './geometry'
import { useFrame } from './loop'
import { Box, Contact, Quad } from './shapes'

export const RACK = { x: 0, y: 4.15, w: 1.5, d: 1.6, h: 3.0 }
const BODY = '#2e3c60'
const FACE_W = RACK.d * U
const UNIT_FILL = '#16213a'

type LedKind = 'act' | 'disk' | 'beat' | 'on'
interface Led {
  a: number
  b: number
  kind: LedKind
  color: string
  seed: number
}

/** Rack units, top to bottom, in rack-face px (a across, b down from the rack top). */
const UNITS = [
  { b: 8, h: 11, kind: 'patch' as const },
  { b: 22, h: 11, kind: 'switch' as const },
  { b: 37, h: 15, kind: 'server' as const },
  { b: 55, h: 15, kind: 'server' as const },
  { b: 73, h: 17, kind: 'nas' as const },
]

const LEDS: Led[] = (() => {
  const out: Led[] = []
  let seed = 1
  const add = (a: number, b: number, kind: LedKind, color: string) => out.push({ a, b, kind, color, seed: seed++ })
  for (const u of UNITS) {
    if (u.kind === 'switch') for (let i = 0; i < 8; i++) add(9 + i * 4.1, u.b + 2.6, 'act', TONES.teal)
    if (u.kind === 'server') {
      add(FACE_W - 9, u.b + 4, 'beat', TONES.teal)
      add(FACE_W - 9, u.b + 9, 'disk', TONES.amber)
    }
    if (u.kind === 'nas') {
      for (let i = 0; i < 4; i++) add(10 + i * 8.2, u.b + 13.2, i === 3 ? 'disk' : 'act', i === 3 ? TONES.amber : TONES.teal)
      add(FACE_W - 7, u.b + 4, 'on', TONES.teal)
    }
  }
  return out
})()

/** Whether an LED is lit at time t: switch ports flicker in traffic bursts, disks chatter, servers keep a heartbeat. */
function ledOn(led: Led, t: number): number {
  switch (led.kind) {
    case 'act': {
      const traffic = 0.3 + 0.32 * Math.sin(t / 2100 + led.seed * 1.7) + 0.22 * Math.sin(t / 640 + led.seed * 0.6)
      return hash(Math.floor(t / 75), led.seed) < traffic ? 1 : 0.12
    }
    case 'disk': {
      const busy = Math.sin(t / 2900 + led.seed) > 0.45
      return hash(Math.floor(t / 110), led.seed) < (busy ? 0.65 : 0.05) ? 1 : 0.12
    }
    case 'beat': {
      const p = ((t + led.seed * 377) % 2400) / 2400
      return p < 0.08 || (p > 0.16 && p < 0.22) ? 1 : 0.35
    }
    default:
      return 1
  }
}

const RackBody = memo(function RackBody() {
  const { x, y, w, d, h } = RACK
  return (
    <g>
      <Contact x={x} y={y} w={w} d={d} opacity={0.5} />
      <Box x={x} y={y} w={w} d={d} h={h} color={BODY} />
      <g transform={onFaceX(x + w, y + d, h)}>
        <rect x={2} y={3} width={3} height={h * U - 6} fill="#232f4d" />
        <rect x={FACE_W - 5} y={3} width={3} height={h * U - 6} fill="#232f4d" />
        {UNITS.map((u, i) => (
          <g key={i}>
            <rect x={6} y={u.b} width={FACE_W - 12} height={u.h} fill={UNIT_FILL} stroke={INK} strokeWidth={0.7} />
            {u.kind === 'patch' &&
              Array.from({ length: 9 }, (_, k) => <rect key={k} x={8.5 + k * 3.6} y={u.b + 4} width={2.4} height={2.6} fill="#0a1020" />)}
            {u.kind === 'patch' &&
              [1, 3, 4, 7].map((k, j) => (
                <path
                  key={`c${k}`}
                  d={`M${9.7 + k * 3.6},${u.b + 6.6} q${j % 2 ? 2 : -2},4 ${j % 2 ? 1 : -1},9`}
                  fill="none"
                  stroke={[TONES.lavender, TONES.sky, TONES.coral, TONES.lavender][j]}
                  strokeWidth={1}
                  opacity={0.75}
                />
              ))}
            {u.kind === 'switch' && Array.from({ length: 8 }, (_, k) => <rect key={k} x={8 + k * 4.1} y={u.b + 5} width={2.6} height={3.4} fill="#0a1020" />)}
            {u.kind === 'server' && (
              <g stroke="#2a3a5e" strokeWidth={0.8}>
                {Array.from({ length: 6 }, (_, k) => (
                  <line key={k} x1={10 + k * 4} y1={u.b + 3.5} x2={10 + k * 4} y2={u.b + u.h - 3.5} />
                ))}
              </g>
            )}
            {u.kind === 'nas' &&
              Array.from({ length: 4 }, (_, k) => <rect key={k} x={8 + k * 8.2} y={u.b + 2.5} width={7} height={9} fill="#202c48" stroke="#0a1020" strokeWidth={0.6} />)}
          </g>
        ))}
      </g>
      {/* Vents on the side panel. */}
      {[0.6, 0.95, 1.3, 1.65, 2.0, 2.35].map((z) => (
        <Quad key={z} face="left" x={0.3} y={y + d} z={z} w={0.9} h={0.09} fill="#1c2845" />
      ))}
    </g>
  )
})

/** Homelab rack against the left wall, its LEDs blinking with fake traffic. */
export function Rack() {
  const refs = useRef<Array<SVGGElement | null>>([])
  const last = useRef<number[]>([])
  useFrame((t) => {
    LEDS.forEach((led, i) => {
      const v = ledOn(led, t)
      if (last.current[i] === v) return
      last.current[i] = v
      refs.current[i]?.setAttribute('opacity', String(v))
    })
  })
  return (
    <g>
      <RackBody />
      <g transform={onFaceX(RACK.x + RACK.w, RACK.y + RACK.d, RACK.h)}>
        {LEDS.map((led, i) => (
          <g
            key={i}
            ref={(el) => {
              refs.current[i] = el
            }}
          >
            <circle cx={led.a + 1} cy={led.b + 0.8} r={2.6} fill={led.color} opacity={0.35} filter="url(#ws-led)" />
            <rect x={led.a} y={led.b} width={2.1} height={1.6} fill={led.color} />
          </g>
        ))}
      </g>
    </g>
  )
}
