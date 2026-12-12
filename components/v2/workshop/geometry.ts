import { Vec2, Vec3, makeProjector } from '../cases/iso/projection'

/**
 * The room in world units, same axes as the case kit: x runs down-right,
 * y runs down-left, z runs up. The back corner of the floor is (0, 0, 0).
 */
export const U = 32
export const COS30 = Math.cos(Math.PI / 6)
export const iso = makeProjector(U, [0, 0])
export const at = iso.at

export const ROOM = { w: 10, d: 7, h: 6.2, wall: 0.3, floor: 0.5 }

/** viewBox framing the room with room for callouts. */
export const VIEW = (() => {
  const minX = at(-ROOM.wall, ROOM.d)[0]
  const maxX = at(ROOM.w, -ROOM.wall)[0]
  const minY = at(-ROOM.wall, -ROOM.wall, ROOM.h)[1]
  const maxY = at(ROOM.w, ROOM.d, -ROOM.floor)[1]
  const left = 30
  const right = 48
  const top = 26
  const bottom = 24
  return { x: minX - left, y: minY - top, w: maxX - minX + left + right, h: maxY - minY + top + bottom }
})()

const f = (n: number) => n.toFixed(2)

/**
 * Transform for drawing flat 2D art on a plane facing +y (the right back wall,
 * a monitor screen). Local px: a runs along +x, b runs down; (0, 0) is world (x, y, z).
 */
export function onFaceY(x: number, y: number, z: number): string {
  const [ox, oy] = at(x, y, z)
  return `matrix(${f(COS30)},0.5,0,1,${f(ox)},${f(oy)})`
}

/**
 * Transform for a plane facing +x (the left back wall, book spines, the rack front).
 * Local px: a runs along -y (left to right on screen), b runs down; (0, 0) is world (x, y, z).
 */
export function onFaceX(x: number, y: number, z: number): string {
  const [ox, oy] = at(x, y, z)
  return `matrix(${f(COS30)},-0.5,0,1,${f(ox)},${f(oy)})`
}

/** Transform for flat art lying on a horizontal plane (a desk or shelf top). Local px: a runs along +x, b along +y. */
export function onTop(x: number, y: number, z: number): string {
  const [ox, oy] = at(x, y, z)
  return `matrix(${f(COS30)},0.5,${f(-COS30)},0.5,${f(ox)},${f(oy)})`
}

export const pts = (list: readonly Vec2[]) => list.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')

/** Screen-space bounds of some world points, padded. */
export function bounds(list: readonly Vec3[], pad = 4) {
  const p = list.map(([x, y, z]) => at(x, y, z))
  const xs = p.map((q) => q[0])
  const ys = p.map((q) => q[1])
  const x = Math.min(...xs) - pad
  const y = Math.min(...ys) - pad
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y }
}

/** The eight corners of a box, for bounds(). */
export function corners(x: number, y: number, z: number, w: number, d: number, h: number): Vec3[] {
  const out: Vec3[] = []
  for (const dx of [0, w]) for (const dy of [0, d]) for (const dz of [0, h]) out.push([x + dx, y + dy, z + dz])
  return out
}

/** Deterministic PRNG, so server and client draw the same books, stars and code. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Cheap stable hash of (n, seed) into 0..1. */
export function hash(n: number, seed: number) {
  const s = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453
  return s - Math.floor(s)
}
