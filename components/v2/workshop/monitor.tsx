import { memo, useRef } from 'react'
import { MUTED, TONES } from '../cases/iso/palette'
import { GUTTER, LINES, LINE_H, SCREEN, TOKEN_H, TOP, codeAt } from './code'
import { DESK } from './furniture'
import { U, onFaceY } from './geometry'
import { STILL_T, useFrame } from './loop'
import { Box } from './shapes'

/** An ultrawide on its stand: this very site on the left, code streaming on the right. */
export const MON = { x: 5.3, y: 0.5, z: 2.5, w: 3.3, d: 0.2, h: 1.64 }
export const SCREEN_BG = '#0b1529'
const BEZEL = 0.1
/** Screen-local px: the site panel, a divider, then the code panel (SCREEN). */
const SITE = { w: (MON.w - BEZEL * 2) * U - SCREEN.w - 1.2, h: SCREEN.h }
const AMBER = TONES.amber

/** Lines laid out twice, so the scroll can wrap without a seam. */
const DOUBLED = LINES.concat(LINES)
const rowY = (i: number) => TOP + i * LINE_H + (LINE_H - TOKEN_H) / 2

const StaticCode = memo(function StaticCode() {
  return (
    <g>
      {DOUBLED.map((line, i) => (
        <g key={i}>
          {line.end > 0 && <rect x={1.2} y={rowY(i)} width={2.6} height={TOKEN_H} fill="#26375a" />}
          {line.tokens.map((tok, k) => (
            <rect key={k} x={tok.x} y={rowY(i)} width={tok.w} height={TOKEN_H} rx={0.6} fill={tok.c} opacity={0.92} />
          ))}
        </g>
      ))}
    </g>
  )
})

/** A thumbnail of this site's hero, room and all: the room is on the screen in the room. */
const SitePanel = memo(function SitePanel() {
  const { w, h } = SITE
  const line = (x: number, y: number, len: number, fill = MUTED, o = 0.55, t = 1) => <rect x={x} y={y} width={len} height={t} rx={t / 2} fill={fill} opacity={o} />
  // The tiny iso room, centred right of the hero text.
  const cx = w * 0.74
  const cy = h * 0.5
  const s = 8
  const isoP = (x: number, y: number, z: number) => [cx + (x - y) * s * 0.866, cy + (x + y) * s * 0.5 - z * s]
  const iso = (x: number, y: number, z: number) => isoP(x, y, z)
    .map((v) => v.toFixed(2))
    .join(',')
  const [lx, ly] = isoP(1.15, 0.2, 0.7)
  return (
    <g>
      <rect width={w} height={h} fill="#0a192f" />
      {/* Navbar. */}
      <rect width={w} height={4.2} fill="#0c1d36" />
      <circle cx={3} cy={2.1} r={1.2} fill="#ccd6f6" opacity={0.8} />
      {line(w * 0.36, 1.6, 3.4, MUTED, 0.6)}
      {line(w * 0.36 + 4.6, 1.6, 4.4, MUTED, 0.6)}
      <rect x={w - 6} y={1} width={4.4} height={2.2} rx={0.4} fill="none" stroke={AMBER} strokeWidth={0.4} />
      {/* Hero text: greeting, the amber name, tagline, paragraph, two buttons. */}
      {line(3, 10, 8, AMBER, 0.85, 0.9)}
      <rect x={3} y={12.6} width={20} height={3.2} rx={0.5} fill={AMBER} />
      {line(3, 17.8, 17, '#a8b2d1', 0.75, 1.4)}
      {line(3, 21.4, 21)}
      {line(3, 23.4, 19.5)}
      {line(3, 25.4, 16)}
      <rect x={3} y={29} width={7.6} height={3} rx={0.4} fill="none" stroke={AMBER} strokeWidth={0.5} />
      <rect x={11.8} y={29} width={7.6} height={3} rx={0.4} fill={AMBER} />
      {/* The room, cut away: two back walls with a top edge, the floor, a window, a desk and the lamp's glow. */}
      <polygon points={[iso(0, 0, 1.25), iso(1.7, 0, 1.25), iso(1.7, 0, 0), iso(1.7, 1.3, 0), iso(0, 1.3, 0), iso(0, 1.3, 1.25)].join(' ')} fill="#1d3561" />
      <polygon points={[iso(0, 0, 1.25), iso(0, 0, 0), iso(0, 1.3, 0), iso(0, 1.3, 1.25)].join(' ')} fill="#2b4677" />
      <polygon points={[iso(0, 0, 0), iso(1.7, 0, 0), iso(1.7, 1.3, 0), iso(0, 1.3, 0)].join(' ')} fill="#33548c" />
      <polyline points={[iso(0, 1.3, 1.25), iso(0, 0, 1.25), iso(1.7, 0, 1.25)].join(' ')} fill="none" stroke="#6f8fd0" strokeWidth={0.4} />
      <polygon points={[iso(0.2, 0, 1.0), iso(0.7, 0, 1.0), iso(0.7, 0, 0.5), iso(0.2, 0, 0.5)].join(' ')} fill="#4a6fb3" opacity={0.8} />
      <polygon points={[iso(0.9, 0, 0.45), iso(1.6, 0, 0.45), iso(1.6, 0.35, 0.45), iso(0.9, 0.35, 0.45)].join(' ')} fill="#7a5536" />
      <circle cx={lx} cy={ly} r={2.4} fill={AMBER} opacity={0.35} />
      <circle cx={lx} cy={ly} r={0.7} fill={AMBER} />
    </g>
  )
})

/** Monitor on its stand. The code half types line by line and scrolls. */
export function Monitor() {
  const scrollRef = useRef<SVGGElement>(null)
  const coverRef = useRef<SVGRectElement>(null)
  const cursorRef = useRef<SVGRectElement>(null)
  const first = codeAt(STILL_T)

  useFrame((t) => {
    const s = codeAt(t)
    const y = TOP + s.line * LINE_H
    scrollRef.current?.setAttribute('transform', `translate(0 ${(-s.scroll * LINE_H).toFixed(2)})`)
    const cover = coverRef.current
    if (cover) {
      cover.setAttribute('x', s.typed.toFixed(2))
      cover.setAttribute('y', y.toFixed(2))
    }
    const cursor = cursorRef.current
    if (cursor) {
      cursor.setAttribute('x', (s.typed + 0.6).toFixed(2))
      cursor.setAttribute('y', (y + 0.9).toFixed(2))
      cursor.setAttribute('opacity', s.typing || t % 1060 < 560 ? '1' : '0')
    }
  })

  const top = DESK.top
  const cx = MON.x + MON.w / 2
  const fullW = SITE.w + 1.2 + SCREEN.w
  return (
    <g>
      <Box x={cx - 0.5} y={0.3} z={top} w={1.0} d={0.6} h={0.07} color="#262a36" />
      <Box x={cx - 0.1} y={0.34} z={top + 0.07} w={0.2} d={0.14} h={MON.z - top + 0.2} color="#2a2f3d" />
      <Box {...MON} color="#22283a" edge="#050b18" />
      <g transform={onFaceY(MON.x + BEZEL, MON.y + MON.d, MON.z + MON.h - BEZEL)}>
        <SitePanel />
        <rect x={SITE.w} width={1.2} height={SCREEN.h} fill="#050b18" />
        <g transform={`translate(${(SITE.w + 1.2).toFixed(2)} 0)`}>
          <rect width={SCREEN.w} height={SCREEN.h} fill={SCREEN_BG} />
          <g clipPath="url(#ws-screen)">
            <g ref={scrollRef} transform={`translate(0 ${(-first.scroll * LINE_H).toFixed(2)})`}>
              <StaticCode />
              <rect ref={coverRef} x={first.typed} y={TOP + first.line * LINE_H} width={SCREEN.w} height={LINE_H * 1.02} fill={SCREEN_BG} />
              <rect ref={cursorRef} x={first.typed + 0.6} y={TOP + first.line * LINE_H + 0.9} width={1.6} height={LINE_H - 1.8} fill={AMBER} />
            </g>
          </g>
          <rect x={GUTTER - 1.8} y={0} width={0.5} height={SCREEN.h} fill="#1a2742" />
        </g>
        <rect width={fullW} height={SCREEN.h} fill="url(#ws-screen-glow)" />
        <rect width={fullW} height={SCREEN.h} fill="none" stroke="#050b18" strokeWidth={0.8} />
      </g>
      {/* A sticky note on the bezel. */}
      <g transform={onFaceY(MON.x + MON.w - 0.5, MON.y + MON.d + 0.005, MON.z + MON.h + 0.1)}>
        <g transform="rotate(7 7 7)">
          <rect width={13} height={12} fill={TONES.coral} stroke="#7a2f27" strokeWidth={0.6} />
          <rect width={13} height={3} fill="#e8796a" />
          <path d="M3,6.6 h6.5 M3,9 h4.5" stroke="#5a1f19" strokeWidth={0.9} strokeLinecap="round" />
        </g>
      </g>
    </g>
  )
}
