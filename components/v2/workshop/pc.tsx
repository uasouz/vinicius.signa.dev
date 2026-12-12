import { ReactNode, memo } from 'react'
import { DESK } from './furniture'
import { U, onFaceX, onFaceY, onTop } from './geometry'
import { Box, Contact } from './shapes'
import styles from './workshop.module.css'

/**
 * The real PC: a compact white mesh case (about 460 long, 350 tall, 205 deep) on the
 * right end of the desk, long side to the room, on low feet. Every panel is fine
 * perforated mesh in a recessed white frame; the orange ring fan glows through the side.
 */
const FEET = 0.06
export const PC = { x: 8.62, y: 0.1, z: DESK.top + FEET, w: 1.26, d: 0.56, h: 0.96 }
const WHITE = '#dde2ec'
const LED = '#ff8a3d'
const TOP = PC.z + PC.h

/** A mesh panel in local face px: a recessed frame, then the dot mesh over whatever glows behind it. */
function MeshPanel({ w, h, children }: { w: number; h: number; children?: ReactNode }) {
  return (
    <g>
      <rect x={2} y={2} width={w - 4} height={h - 4} rx={2.2} fill="#c3c9d8" stroke="#a2aabd" strokeWidth={0.5} />
      {children}
      <rect x={2} y={2} width={w - 4} height={h - 4} rx={2.2} fill="url(#ws-mesh)" />
      <rect x={2.6} y={2.6} width={w - 5.2} height={1} fill="#ffffff" opacity={0.35} />
    </g>
  )
}

/** The long side (facing +y): a diffuse orange bloom with the fan rings softly visible through the mesh. */
function MeshSide() {
  const W = PC.w * U
  const H = PC.h * U
  const fan = { a: W * 0.34, b: H * 0.44, r: 7.6 }
  return (
    <g transform={onFaceY(PC.x, PC.y + PC.d, TOP)}>
      <MeshPanel w={W} h={H}>
        <g className={styles.breathe}>
          <ellipse cx={fan.a} cy={fan.b} rx={W * 0.34} ry={H * 0.42} fill="url(#ws-pc-bloom)" />
          <circle cx={fan.a} cy={fan.b} r={fan.r} fill="none" stroke={LED} strokeWidth={3.6} opacity={0.55} filter="url(#ws-glow)" />
          <circle cx={fan.a} cy={fan.b} r={fan.r} fill="none" stroke={LED} strokeWidth={1.6} opacity={0.75} />
          <circle cx={fan.a} cy={fan.b} r={2.4} fill="#ffd2a8" opacity={0.55} />
          <circle cx={W * 0.12} cy={H * 0.38} r={3.2} fill="none" stroke={LED} strokeWidth={1} opacity={0.45} />
        </g>
      </MeshPanel>
    </g>
  )
}

export const DeskPC = memo(function DeskPC() {
  const D = PC.d * U
  const H = PC.h * U
  const feet: Array<[number, number]> = [
    [PC.x + 0.1, PC.y + 0.08],
    [PC.x + PC.w - 0.16, PC.y + 0.08],
    [PC.x + 0.1, PC.y + PC.d - 0.14],
    [PC.x + PC.w - 0.16, PC.y + PC.d - 0.14],
  ]
  return (
    <g>
      <Contact x={PC.x} y={PC.y} z={DESK.top} w={PC.w} d={PC.d} grow={0.1} opacity={0.5} />
      {feet.map(([fx, fy]) => (
        <Box key={`${fx},${fy}`} x={fx} y={fy} z={DESK.top} w={0.06} d={0.06} h={FEET} color="#2a2f3d" lw={0.5} />
      ))}
      <Box {...PC} color={WHITE} edge="#2a3042" />
      <MeshSide />
      {/* Front (facing +x): mesh, with the I/O along its top edge; cables run down from the back. */}
      <g transform={onFaceX(PC.x + PC.w, PC.y + PC.d, TOP)}>
        <MeshPanel w={D} h={H} />
        <rect x={3} y={2.6} width={D - 6} height={3} rx={0.8} fill="#e8ecf4" />
        <circle cx={5.4} cy={4.1} r={1} fill="#e8ecf4" stroke="#6b7385" strokeWidth={0.4} />
        <circle cx={5.4} cy={4.1} r={0.35} fill="#5ef2ff" />
        <rect x={8.4} y={3.4} width={1.6} height={1.2} rx={0.2} fill="#3a4152" />
        <rect x={11} y={3.4} width={1.6} height={1.2} rx={0.2} fill="#3a4152" />
        <circle cx={14.2} cy={4} r={0.6} fill="#3a4152" />
        <path d={`M${D - 1.2},6 C${D + 1},${H * 0.4} ${D - 1},${H * 0.7} ${D + 1},${H + 4}`} fill="none" stroke="#3a2a24" strokeWidth={0.9} />
        <path d={`M${D + 0.6},7 C${D + 2.4},${H * 0.45} ${D + 1},${H * 0.75} ${D + 2.6},${H + 5}`} fill="none" stroke="#14161c" strokeWidth={0.9} />
      </g>
      <g transform={onTop(PC.x, PC.y, TOP)}>
        <MeshPanel w={PC.w * U} h={D} />
      </g>
    </g>
  )
})
