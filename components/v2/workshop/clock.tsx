import { useRef } from 'react'
import { INK, TONES } from '../cases/iso/palette'
import { onFaceX } from './geometry'
import { useFrame } from './loop'
import styles from './workshop.module.css'

/** On the left wall, above the homelab rack. */
const CLOCK = { y: 5.0, z: 4.35, r: 19 }

/** Analog wall clock on the left wall, showing the visitor's time. The second hand ticks with a small overshoot. */
export function WallClock({ offsetMs }: { offsetMs: number | null }) {
  const hRef = useRef<SVGLineElement>(null)
  const mRef = useRef<SVGLineElement>(null)
  const sRef = useRef<SVGGElement>(null)
  const offset = useRef(0)
  offset.current = offsetMs ?? 0

  useFrame((_, now) => {
    const d = new Date(now + offset.current)
    const ms = d.getMilliseconds()
    const sec = d.getSeconds()
    const min = d.getMinutes() + sec / 60
    const hour = (d.getHours() % 12) + min / 60
    // Tick: ease into each second over 160 ms with a slight overshoot.
    const k = Math.min(1, ms / 160)
    const back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)
    const secAngle = (sec - 1 + back) * 6
    hRef.current?.setAttribute('transform', `rotate(${(hour * 30).toFixed(2)})`)
    mRef.current?.setAttribute('transform', `rotate(${(min * 6).toFixed(2)})`)
    sRef.current?.setAttribute('transform', `rotate(${secAngle.toFixed(2)})`)
  })

  const r = CLOCK.r
  return (
    <g transform={onFaceX(0, CLOCK.y, CLOCK.z)}>
      <circle cx={2.5} cy={3.5} r={r + 1} fill={INK} opacity={0.4} filter="url(#ws-soft)" />
      <circle r={r} fill="#34497a" stroke={INK} strokeWidth={1} />
      <circle r={r - 3} fill="#dfe7f7" stroke="#1d2a47" strokeWidth={0.8} />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} y1={-(r - 5)} y2={-(r - (i % 3 === 0 ? 8.5 : 7))} stroke="#33415f" strokeWidth={i % 3 === 0 ? 1.6 : 0.9} transform={`rotate(${i * 30})`} />
      ))}
      <g className={offsetMs === null ? styles.hidden : styles.shown}>
        <line ref={hRef} y1={1.5} y2={-7.5} stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        <line ref={mRef} y1={1.5} y2={-11.5} stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
        <g ref={sRef}>
          <line y1={3.5} y2={-12.5} stroke={TONES.coral} strokeWidth={0.8} strokeLinecap="round" />
        </g>
        <circle r={1.5} fill={TONES.coral} />
      </g>
    </g>
  )
}
