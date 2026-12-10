import { SVGProps } from 'react'
import { GRID, INK, PLATE, faces } from './palette'
import { Vec2, Vec3, ellipseRadii, hull } from './projection'
import { useIso } from './scene'

export interface BoxGeometry {
  x: number
  y: number
  z?: number
  w: number
  d: number
  h: number
}

interface SolidProps extends BoxGeometry {
  color: string
  opacity?: number
}

/** A solid block: top, left (+y) and right (+x) faces in three tones, outlined in a darker shade. */
export function IsoBox({ x, y, z = 0, w, d, h, color, opacity = 1 }: SolidProps) {
  const iso = useIso()
  const f = faces(color)
  const top: Vec3[] = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]
  const right: Vec3[] = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]
  const left: Vec3[] = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]
  return (
    <g opacity={opacity} stroke={f.edge} strokeWidth={1} strokeLinejoin="round">
      <polygon points={iso.points(left)} fill={f.left} />
      <polygon points={iso.points(right)} fill={f.right} />
      <polygon points={iso.points(top)} fill={f.top} />
    </g>
  )
}

/** A low box with `grooves` lines scored around its front faces, like stacked platters or rows. */
export function IsoSlab({ grooves = 2, ...props }: SolidProps & { grooves?: number }) {
  const iso = useIso()
  const { x, y, z = 0, w, d, h, color, opacity = 1 } = props
  const edge = faces(color).edge
  return (
    <g opacity={opacity}>
      <IsoBox {...props} opacity={1} />
      {Array.from({ length: grooves }, (_, i) => {
        const gz = z + (h * (i + 1)) / (grooves + 1)
        return (
          <polyline
            key={i}
            points={iso.points([[x, y + d, gz], [x + w, y + d, gz], [x + w, y, gz]])}
            fill="none"
            stroke={edge}
            strokeWidth={0.8}
            opacity={0.6}
          />
        )
      })}
    </g>
  )
}

interface CylinderProps {
  /** Centre of the base circle. */
  x: number
  y: number
  z?: number
  r: number
  h: number
  color: string
  opacity?: number
}

/** An upright cylinder: lit left half, dark right half, light elliptical top. */
export function IsoCylinder({ x, y, z = 0, r, h, color, opacity = 1 }: CylinderProps) {
  const iso = useIso()
  const f = faces(color)
  const [rx, ry] = ellipseRadii(r, iso.unit)
  const [bx, by] = iso.at(x, y, z)
  const [, ty] = iso.at(x, y, z + h)
  const half = (side: 1 | -1) =>
    `M${bx},${ty} L${bx + side * rx},${ty} L${bx + side * rx},${by} A${rx},${ry} 0 0 ${side === 1 ? 1 : 0} ${bx},${by + ry} Z`
  return (
    <g opacity={opacity} stroke={f.edge} strokeWidth={1} strokeLinejoin="round">
      <path d={half(-1)} fill={f.left} stroke="none" />
      <path d={half(1)} fill={f.right} stroke="none" />
      <path d={`M${bx - rx},${ty} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${bx + rx},${ty}`} fill="none" />
      <ellipse cx={bx} cy={ty} rx={rx} ry={ry} fill={f.top} />
    </g>
  )
}

type QuadProps = Omit<SVGProps<SVGPolygonElement>, 'points' | 'd' | 'x' | 'y'> &
  (
    | { face: 'top'; x: number; y: number; z: number; w: number; d: number }
    | { face: 'left'; x: number; y: number; z: number; w: number; h: number }
    | { face: 'right'; x: number; y: number; z: number; d: number; h: number }
  )

/**
 * A flat rectangle drawn on one face plane: 'top' (z = const), 'left' (the +y
 * face, y = const) or 'right' (the +x face, x = const). Use it for screens, rows and labels.
 */
export function IsoQuad(props: QuadProps) {
  const iso = useIso()
  let corners: Vec3[]
  let rest: SVGProps<SVGPolygonElement>
  if (props.face === 'top') {
    const { face: _f, x, y, z, w, d, ...r } = props
    corners = [[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]]
    rest = r
  } else if (props.face === 'left') {
    const { face: _f, x, y, z, w, h, ...r } = props
    corners = [[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]]
    rest = r
  } else {
    const { face: _f, x, y, z, d, h, ...r } = props
    corners = [[x, y, z], [x, y + d, z], [x, y + d, z + h], [x, y, z + h]]
    rest = r
  }
  return <polygon points={iso.points(corners)} {...rest} />
}

/** Soft long shadow a box casts on the ground plane (z = 0), falling to the right. */
export function Shadow({ x, y, z = 0, w, d, h, length = 0.9, opacity = 0.45 }: BoxGeometry & { length?: number; opacity?: number }) {
  const iso = useIso()
  const height = z + h
  if (height <= 0 || opacity <= 0) return null
  const dx = height * length
  const dy = -height * length * 0.3
  const foot: Vec2[] = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]
  const all = foot.concat(foot.map(([a, b]) => [a + dx, b + dy] as Vec2)).map(([a, b]) => iso.at(a, b, 0))
  return (
    <polygon
      points={hull(all).map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}
      fill={INK}
      opacity={opacity}
      filter={iso.ref('soft')}
    />
  )
}

interface PlateProps {
  w: number
  d: number
  thickness?: number
  /** Short title for the FIG. caption printed on the plate's front-left edge, such as 'SEARCH PATH'. */
  caption: string
}

/**
 * The navy ground plate every scene stands on: a slab from z = -thickness to 0,
 * a faint grid on top, a shadow beneath, and the FIG. caption on its edge.
 */
export function Plate({ w, d, thickness = 0.7, caption }: PlateProps) {
  const iso = useIso()
  const lines: Array<[Vec3, Vec3]> = []
  for (let i = 1; i < w; i++) lines.push([[i, 0, 0], [i, d, 0]])
  for (let j = 1; j < d; j++) lines.push([[0, j, 0], [w, j, 0]])
  return (
    <g>
      <Shadow x={0} y={0} z={-thickness} w={w} d={d} h={thickness} length={0.5} opacity={0.6} />
      <IsoBox x={0} y={0} z={-thickness} w={w} d={d} h={thickness} color={PLATE} />
      <g stroke={GRID} strokeWidth={0.6} opacity={0.07}>
        {lines.map(([a, b], i) => {
          const [x1, y1] = iso.at(...a)
          const [x2, y2] = iso.at(...b)
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
        })}
      </g>
      <FigCaption plate={{ w, d, thickness }} caption={caption} />
    </g>
  )
}

/** "FIG. n · CAPTION" in mono, printed along the plate's front-left (+y) edge. */
export function FigCaption({ plate, caption }: { plate: { w: number; d: number; thickness: number }; caption: string }) {
  const iso = useIso()
  // The plate edge is too thin for 11px text on phones, so the caption keeps a 9px floor.
  const size = iso.text(9, 9)
  const [px, py] = iso.at(0.45, plate.d, -plate.thickness / 2)
  const cos30 = Math.cos(Math.PI / 6)
  return (
    <text
      transform={`matrix(${cos30},0.5,0,1,${px.toFixed(1)},${(py + size * 0.35).toFixed(1)})`}
      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      fontSize={size}
      letterSpacing={1.4}
      fill="#8fa3c7"
    >
      {`FIG. ${iso.figure} · ${caption}`}
    </text>
  )
}
