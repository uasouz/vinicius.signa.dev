import { SVGProps } from 'react'
import { INK, faces } from '../cases/iso/palette'
import { Vec2, Vec3, ellipseRadii } from '../cases/iso/projection'
import { U, at, iso, pts } from './geometry'

/**
 * The case kit's solids, redrawn against the workshop's fixed projector
 * (the kit's IsoScene is tied to a case study, so its context is not reusable here).
 */

export interface BoxGeo {
  x: number
  y: number
  z?: number
  w: number
  d: number
  h: number
}

interface BoxProps extends BoxGeo {
  color: string
  /** Override single faces, e.g. a wall whose inner face has its own tone. */
  top?: string
  left?: string
  right?: string
  edge?: string
  lw?: number
}

/** Solid block in three tones: top light, left (+y) mid, right (+x) dark, outlined. */
export function Box({ x, y, z = 0, w, d, h, color, top, left, right, edge, lw = 1 }: BoxProps) {
  const f = faces(color)
  const t: Vec3[] = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]
  const r: Vec3[] = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]
  const l: Vec3[] = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]
  return (
    <g stroke={edge ?? f.edge} strokeWidth={lw} strokeLinejoin="round">
      <polygon points={iso.points(l)} fill={left ?? f.left} />
      <polygon points={iso.points(r)} fill={right ?? f.right} />
      <polygon points={iso.points(t)} fill={top ?? f.top} />
    </g>
  )
}

type QuadProps = Omit<SVGProps<SVGPolygonElement>, 'points' | 'd' | 'x' | 'y'> &
  (
    | { face: 'top'; x: number; y: number; z: number; w: number; d: number }
    | { face: 'left'; x: number; y: number; z: number; w: number; h: number }
    | { face: 'right'; x: number; y: number; z: number; d: number; h: number }
  )

/** Flat rectangle on a face plane: 'top' (z const), 'left' (+y face, y const), 'right' (+x face, x const). */
export function Quad(props: QuadProps) {
  let c: Vec3[]
  let rest: SVGProps<SVGPolygonElement>
  if (props.face === 'top') {
    const { face: _f, x, y, z, w, d, ...r } = props
    c = [[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]]
    rest = r
  } else if (props.face === 'left') {
    const { face: _f, x, y, z, w, h, ...r } = props
    c = [[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]]
    rest = r
  } else {
    const { face: _f, x, y, z, d, h, ...r } = props
    c = [[x, y, z], [x, y + d, z], [x, y + d, z + h], [x, y, z + h]]
    rest = r
  }
  return <polygon points={iso.points(c)} {...rest} />
}

interface CylProps {
  x: number
  y: number
  z?: number
  r: number
  h: number
  color: string
  edge?: string
}

/** Upright cylinder: lit left half, dark right half, light elliptical top. */
export function Cyl({ x, y, z = 0, r, h, color, edge }: CylProps) {
  const f = faces(color)
  const [rx, ry] = ellipseRadii(r, U)
  const [bx, by] = at(x, y, z)
  const ty = at(x, y, z + h)[1]
  const half = (side: 1 | -1) =>
    `M${bx},${ty} L${bx + side * rx},${ty} L${bx + side * rx},${by} A${rx},${ry} 0 0 ${side === 1 ? 1 : 0} ${bx},${by + ry} Z`
  return (
    <g stroke={edge ?? f.edge} strokeWidth={1} strokeLinejoin="round">
      <path d={half(-1)} fill={f.left} stroke="none" />
      <path d={half(1)} fill={f.right} stroke="none" />
      <path d={`M${bx - rx},${ty} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${bx + rx},${ty}`} fill="none" />
      <ellipse cx={bx} cy={ty} rx={rx} ry={ry} fill={f.top} />
    </g>
  )
}

/** Soft contact shadow: the footprint at height z, grown a little and blurred. */
export function Contact({ x, y, z = 0, w, d, grow = 0.18, opacity = 0.45 }: { x: number; y: number; z?: number; w: number; d: number; grow?: number; opacity?: number }) {
  const foot: Vec2[] = [
    at(x - grow * 0.4, y - grow * 0.4, z),
    at(x + w + grow, y - grow * 0.4, z),
    at(x + w + grow, y + d + grow, z),
    at(x - grow * 0.4, y + d + grow, z),
  ]
  return <polygon points={pts(foot)} fill={INK} opacity={opacity} filter="url(#ws-soft)" />
}

/** Ellipse lying on a z plane, as a ground circle of radius r. */
export function FloorEllipse({ x, y, z = 0, r, ...rest }: { x: number; y: number; z?: number; r: number } & Omit<SVGProps<SVGEllipseElement>, 'x' | 'y' | 'r'>) {
  const [cx, cy] = at(x, y, z)
  const [rx, ry] = ellipseRadii(r, U)
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} {...rest} />
}
