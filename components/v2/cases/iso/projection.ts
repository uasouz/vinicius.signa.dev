/**
 * World space: x runs down-right on screen, y runs down-left, z runs up.
 * One world unit is `unit` px of the viewBox. The world origin (0, 0, 0)
 * lands on `origin` in viewBox coordinates.
 */
export type Vec2 = readonly [number, number]
export type Vec3 = readonly [number, number, number]

const COS30 = Math.cos(Math.PI / 6)

export interface Projector {
  unit: number
  /** World point to viewBox point. */
  at: (x: number, y: number, z?: number) => Vec2
  /** World points to an SVG `points` attribute. */
  points: (list: readonly Vec3[]) => string
  /** World points to an SVG path `d` (open polyline). */
  path: (list: readonly Vec3[]) => string
}

export function makeProjector(unit: number, origin: Vec2): Projector {
  const at = (x: number, y: number, z = 0): Vec2 => [
    origin[0] + (x - y) * COS30 * unit,
    origin[1] + (x + y) * 0.5 * unit - z * unit,
  ]
  const fmt = (list: readonly Vec3[]) => list.map(([x, y, z]) => at(x, y, z).map((n) => n.toFixed(1)).join(','))
  return {
    unit,
    at,
    points: (list) => fmt(list).join(' '),
    path: (list) => 'M' + fmt(list).join(' L'),
  }
}

/**
 * Origin that centres a w×d plate horizontally in a viewBox `width` wide,
 * with its back corner `top` px below the top edge.
 */
export function plateOrigin(width: number, plate: { w: number; d: number }, unit: number, top: number): Vec2 {
  return [width / 2 - ((plate.w - plate.d) * COS30 * unit) / 2, top]
}

/** Radii of the ellipse a ground circle of radius r projects to. */
export function ellipseRadii(r: number, unit: number): Vec2 {
  return [r * Math.SQRT2 * COS30 * unit, r * Math.SQRT2 * 0.5 * unit]
}

/** Convex hull (monotone chain), used for shadow outlines. */
export function hull(input: readonly Vec2[]): Vec2[] {
  const p = [...input].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: Vec2[] = []
  const upper: Vec2[] = []
  for (const q of p) {
    while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop()
    lower.push(q)
  }
  for (const q of p.reverse()) {
    while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop()
    upper.push(q)
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}
