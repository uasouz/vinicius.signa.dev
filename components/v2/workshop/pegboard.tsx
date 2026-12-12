import { memo } from 'react'
import { ICE, INK, shade } from '../cases/iso/palette'
import { U, onFaceY } from './geometry'

/**
 * Two black slotted pegboards on the back wall above the desk, drawn flat in the
 * wall's plane. Things stand out from the wall along local (-1, +1): one unit of
 * depth toward the viewer moves a point left and down by the same amount.
 * Decoration only.
 */
const LEFT = { x0: 4.25, x1: 5.55, z1: 5.95, h: 1.6 }
const RIGHT = { x0: 5.85, x1: 8.2, z1: 5.8, h: 1.4 }
const BOARD = '#171b25'
const SLOT = '#2b3e68'
const HOLDER = '#0d1017'

type P = [number, number]
const poly = (list: P[]) => list.map(([a, b]) => `${a.toFixed(2)},${b.toFixed(2)}`).join(' ')

/** A rounded black board with rows of vertical slots, standing slightly off the wall. */
function Board({ w, h }: { w: number; h: number }) {
  const slots: P[] = []
  for (let row = 0, b = 4; b < h - 4; row++, b += 5.2) for (let a = 4 + (row % 2) * 2.2; a < w - 3; a += 4.4) slots.push([a, b])
  return (
    <g>
      <rect x={1.6} y={2.6} width={w} height={h} rx={3.5} fill={INK} opacity={0.45} />
      <rect width={w} height={h} rx={3.5} fill={BOARD} stroke="#07090e" strokeWidth={1} />
      <path d={slots.map(([a, b]) => `M${a},${b}v2.2`).join('')} stroke={SLOT} strokeWidth={1} strokeLinecap="round" />
    </g>
  )
}

/** A small black shelf sticking out of the board: top face, then front. */
function Ledge({ a0, a1, b, t = 4 }: { a0: number; a1: number; b: number; t?: number }) {
  return (
    <g stroke="#05070b" strokeWidth={0.5} strokeLinejoin="round">
      <polygon points={poly([[a0, b], [a1, b], [a1 - t, b + t], [a0 - t, b + t]])} fill="#262b38" />
      <polygon points={poly([[a0 - t, b + t], [a1 - t, b + t], [a1 - t, b + t + 1.6], [a0 - t, b + t + 1.6]])} fill={HOLDER} />
    </g>
  )
}

/** A box of size s (front square) and depth t, sitting with its back-bottom-left corner at (a, b). */
function Cube({ a, b, s, t, front, top, right }: { a: number; b: number; s: number; t: number; front: string; top: string; right: string }) {
  const fx = a - t
  const fy = b + t - s
  return (
    <g stroke="#05070b" strokeWidth={0.45} strokeLinejoin="round">
      <polygon points={poly([[fx, fy], [fx + s, fy], [a + s, b - s], [a, b - s]])} fill={top} />
      <polygon points={poly([[fx + s, fy], [a + s, b - s], [a + s, b], [fx + s, fy + s]])} fill={right} />
      <rect x={fx} y={fy} width={s} height={s} fill={front} />
    </g>
  )
}

/** A puzzle cube: the front face is a 3×3 grid of stickers. */
function PuzzleCube({ a, b, seed }: { a: number; b: number; seed: number }) {
  const s = 6
  const colors = ['#e2483d', '#f2c94c', '#3f9e5c', '#3b82f6', '#f08a3c', '#eef1f6']
  const cell = s / 3
  return (
    <g>
      <Cube a={a} b={b} s={s} t={3} front="#11141b" top={colors[(seed + 3) % 6]} right={shade(colors[(seed + 1) % 6], -0.35)} />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={a - 3 + (i % 3) * cell + 0.25} y={b + 3 - s + Math.floor(i / 3) * cell + 0.25} width={cell - 0.5} height={cell - 0.5} fill={colors[(i * 5 + seed) % 6]} />
      ))}
    </g>
  )
}

/** Left board: a blue console box mounted upright in black holders, two grey cartridges below. */
function LeftBoard() {
  const w = (LEFT.x1 - LEFT.x0) * U
  const h = LEFT.h * U
  const box = { a: 11, b: 30, s: 18, hgt: 25, t: 3.2 }
  const blue = '#2d55c8'
  return (
    <g transform={onFaceY(LEFT.x0, 0, LEFT.z1)}>
      <Board w={w} h={h} />
      {/* The console: tall front, thin top and right side. */}
      <g stroke="#0b1640" strokeWidth={0.6} strokeLinejoin="round">
        <polygon points={poly([[box.a - box.t, box.b + box.t - box.hgt], [box.a - box.t + box.s, box.b + box.t - box.hgt], [box.a + box.s, box.b - box.hgt], [box.a, box.b - box.hgt]])} fill={shade(blue, 0.3)} />
        <polygon points={poly([[box.a - box.t + box.s, box.b + box.t - box.hgt], [box.a + box.s, box.b - box.hgt], [box.a + box.s, box.b], [box.a - box.t + box.s, box.b + box.t]])} fill={shade(blue, -0.35)} />
        <rect x={box.a - box.t} y={box.b + box.t - box.hgt} width={box.s} height={box.hgt} fill={blue} />
      </g>
      <rect x={box.a - box.t + 1.4} y={box.b + box.t - box.hgt + 1.4} width={box.s - 2.8} height={1} fill="#ffffff" opacity={0.18} />
      {/* A plain emblem: a ring and an orbiting dot. */}
      <g transform={`translate(${box.a - box.t + box.s / 2} ${box.b + box.t - box.hgt / 2})`}>
        <circle r={4} fill="none" stroke={ICE} strokeWidth={0.9} opacity={0.85} />
        <circle cx={2.9} cy={-2.8} r={1} fill={ICE} />
        <rect x={-4} y={7} width={8} height={0.7} fill={ICE} opacity={0.5} />
      </g>
      {/* Black holders gripping it. */}
      <rect x={box.a - box.t - 1.2} y={box.b + box.t - box.hgt - 1} width={4} height={3.4} rx={0.8} fill={HOLDER} />
      <rect x={box.a - box.t + box.s - 2.8} y={box.b + box.t - box.hgt - 1} width={4} height={3.4} rx={0.8} fill={HOLDER} />
      <rect x={box.a - box.t - 1.4} y={box.b + box.t - 3} width={box.s + 2.8} height={3.6} rx={0.8} fill={HOLDER} />
      {/* Cartridges on a ledge. */}
      <Ledge a0={7} a1={37} b={44} />
      {[8.5, 18.5].map((a) => (
        <g key={a}>
          <Cube a={a} b={44} s={8} t={2.4} front="#8e95a4" top="#b4bac6" right="#666d7c" />
          <rect x={a - 2.4 + 1.2} y={44 + 2.4 - 8 + 1.6} width={5.6} height={4.4} fill="#3d4456" />
          <rect x={a - 2.4 + 1.2} y={44 + 2.4 - 8 + 1.6} width={5.6} height={1} fill={a < 10 ? '#e2483d' : '#3b82f6'} opacity={0.85} />
        </g>
      ))}
    </g>
  )
}

/** Right board: a black cloth over the top, colourful straps, puzzle cubes, a tiny shelf with a figure and a book. */
function RightBoard() {
  const w = (RIGHT.x1 - RIGHT.x0) * U
  const h = RIGHT.h * U
  const straps: Array<[number, number, string]> = [
    [7, 27, '#f2c94c'],
    [10.6, 31, '#f08a3c'],
    [14.2, 25, '#3f9e5c'],
    [17.8, 29, '#d9534a'],
    [21.4, 23, '#f2c94c'],
  ]
  return (
    <g transform={onFaceY(RIGHT.x0, 0, RIGHT.z1)}>
      <Board w={w} h={h} />
      {/* Straps looped over a peg rail. */}
      <rect x={4} y={7} width={22} height={1.6} rx={0.8} fill={HOLDER} />
      {straps.map(([a, len, c], i) => (
        <g key={i} transform={`rotate(${(i % 2 ? 2 : -2).toFixed(1)} ${a} 8)`}>
          <rect x={a - 1.6} y={7} width={3.2} height={len} rx={1.2} fill={c} stroke={shade(c, -0.55)} strokeWidth={0.5} />
          <rect x={a - 0.4} y={9} width={0.8} height={len - 4} fill={shade(c, -0.25)} opacity={0.6} />
        </g>
      ))}
      {/* A small shelf with a big-headed figure and a book. */}
      <Ledge a0={36} a1={60} b={24} />
      <g>
        <rect x={39} y={16.5} width={4.6} height={7} rx={1} fill="#7a4fbf" stroke="#05070b" strokeWidth={0.45} />
        <circle cx={41.3} cy={13.4} r={4.2} fill="#f1d2b6" stroke="#05070b" strokeWidth={0.45} />
        <path d="M37.2,13 C37.4,8.6 45,8.4 45.4,12.6 C43,11.2 40,11.4 37.2,13 Z" fill="#3a2a22" />
        <circle cx={39.9} cy={14} r={0.55} fill="#05070b" />
        <circle cx={42.7} cy={14} r={0.55} fill="#05070b" />
      </g>
      <Cube a={51} b={24} s={9.5} t={2} front="#3b7ddb" top="#e9edf5" right="#e9edf5" />
      <rect x={50.2} y={16.5} width={6} height={1.2} fill="#f2c94c" />
      <rect x={50.2} y={19} width={4} height={3.4} fill="#d6c1a0" />
      {/* Puzzle cubes on a lower ledge. */}
      <Ledge a0={31} a1={50} b={39} />
      <PuzzleCube a={35} b={39} seed={0} />
      <PuzzleCube a={44} b={39} seed={2} />
      {/* A black cloth draped along the top, knotted past the right edge. */}
      <path
        d={`M-3,-1 C10,3 18,6 30,4 C42,2 52,6 64,4 C70,3 ${w + 2},2 ${w + 6},-1 L${w + 6},-5 C60,-3 40,-4 22,-3 C10,-3 2,-4 -3,-5 Z`}
        fill="#0e1118"
        stroke="#05070b"
        strokeWidth={0.7}
        strokeLinejoin="round"
      />
      <path d={`M${w + 3},-5 C${w + 10},-9 ${w + 14},-4 ${w + 12},1 C${w + 10},5 ${w + 5},3 ${w + 3},-1 Z`} fill="#0e1118" stroke="#05070b" strokeWidth={0.7} />
      <path d={`M${w + 9},0 C${w + 11},6 ${w + 9},12 ${w + 11},17 L${w + 8},17 C${w + 7},11 ${w + 8},6 ${w + 6.5},2 Z`} fill="#0e1118" stroke="#05070b" strokeWidth={0.6} />
      <path d="M8,3.6 C18,6.2 26,5.4 32,3.8" fill="none" stroke="#2a3040" strokeWidth={0.6} />
    </g>
  )
}

export const Pegboards = memo(function Pegboards() {
  return (
    <g pointerEvents="none">
      <LeftBoard />
      <RightBoard />
    </g>
  )
})
