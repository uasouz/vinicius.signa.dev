export interface Point {
  x: number
  y: number
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(Math.max(v, lo), hi)

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p

/** Maps p from [a, b] onto 0..1 and clamps it. */
export const ramp = (p: number, a: number, b: number) => clamp((p - a) / (b - a))

export const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

export const easeOut = (p: number) => 1 - Math.pow(1 - p, 3)

/**
 * Progress of the i-th of n staggered items, so items start one after another
 * but each still takes `span` of the whole 0..1 range.
 */
export function stagger(p: number, i: number, n: number, span = 0.4) {
  const start = n > 1 ? (i / (n - 1)) * (1 - span) : 0
  return ramp(p, start, start + span)
}

/** Point at fraction p (0..1) of the total length of a polyline. */
export function pointAlong(points: readonly Point[], p: number): Point {
  const lengths = points.slice(1).map((pt, i) => Math.hypot(pt.x - points[i].x, pt.y - points[i].y))
  const target = clamp(p) * lengths.reduce((sum, len) => sum + len, 0)
  let walked = 0
  for (let i = 0; i < lengths.length; i++) {
    if (target <= walked + lengths[i] || i === lengths.length - 1) {
      const local = lengths[i] === 0 ? 0 : (target - walked) / lengths[i]
      return { x: lerp(points[i].x, points[i + 1].x, local), y: lerp(points[i].y, points[i + 1].y, local) }
    }
    walked += lengths[i]
  }
  return points[0]
}
