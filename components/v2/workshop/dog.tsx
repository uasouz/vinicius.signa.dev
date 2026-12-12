import { memo, useRef } from 'react'
import { ICE, INK } from '../cases/iso/palette'
import { at, hash } from './geometry'
import { useFrame } from './loop'
import { FloorEllipse } from './shapes'
import styles from './workshop.module.css'

/** The dog's bed, on the rug beside the chair. */
export const BED = { x: 4.55, y: 5.05, r: 1.12, h: 0.24 }
const CUSHION_Z = 0.13
const [DX, DY] = at(BED.x, BED.y, CUSHION_Z)
const SCALE = 1.06

/** German Shepherd coat: tan and red-tan, a black saddle and mask, cream underside, dark ear backs. */
const FUR = {
  tan: '#c98a4b',
  face: '#c47a3e',
  cheek: '#d99a5c',
  cream: '#e6c08c',
  saddle: '#1e1814',
  fade: '#4a3424',
  mask: '#231a14',
  earBack: '#2a1f18',
  earIn: '#c98f58',
  stroke: '#7a4a24',
  edge: '#1a120c',
}
const HAND_FONT = 'var(--font-hand), "Caveat", cursive'
/** Pivots, in the dog's own px: the tail root, and the near ear's base in head coordinates. */
const TAIL = { x: 22, y: -8.5 }
const EAR = { x: -1, y: -6.4 }
/** The head's place: resting on the front paws, or lifted on a raised neck. */
const HEAD_DOWN = 'translate(-20 -1) scale(0.88)'
const HEAD_UP = 'translate(-18.5 -13.5) rotate(-8) scale(0.88)'

export const DOG_HEAD = at(BED.x - 0.15, BED.y + 0.55, 0.75)

const Bed = memo(function Bed() {
  return (
    <g>
      <FloorEllipse x={BED.x} y={BED.y} r={BED.r + 0.18} fill={INK} opacity={0.4} filter="url(#ws-soft)" />
      <FloorEllipse x={BED.x} y={BED.y} r={BED.r} fill="#27305a" stroke="#0b1230" strokeWidth={1} />
      <FloorEllipse x={BED.x} y={BED.y} z={BED.h * 0.5} r={BED.r} fill="#2f3a6a" />
      <FloorEllipse x={BED.x} y={BED.y} z={BED.h} r={BED.r} fill="#4b5a92" stroke="#151c3a" strokeWidth={1} />
      <FloorEllipse x={BED.x} y={BED.y} z={CUSHION_Z} r={BED.r * 0.74} fill="#36427a" stroke="#1d2650" strokeWidth={0.8} />
      <FloorEllipse x={BED.x} y={BED.y} z={CUSHION_Z} r={BED.r * 0.74} fill="none" stroke="#5a6aa8" strokeWidth={0.7} strokeDasharray="2 2.5" opacity={0.6} />
    </g>
  )
})

/**
 * A German Shepherd asleep in his bed, drawn in side view and lit from the desk lamp
 * (warm on the upper right, cool below). He breathes, twitches an ear now and then,
 * thumps his tail lazily when hovered, and wakes (neck up, ears forward, tail sweeping)
 * when clicked.
 */
export function Dog({ awake, hovered }: { awake: boolean; hovered: boolean }) {
  const bodyRef = useRef<SVGGElement>(null)
  const tailRef = useRef<SVGGElement>(null)
  const earRef = useRef<SVGGElement>(null)
  const state = useRef({ awake, hovered, hoverSince: 0 })
  if (hovered && !state.current.hovered) state.current.hoverSince = -1
  state.current.awake = awake
  state.current.hovered = hovered

  useFrame((t) => {
    const s = state.current
    if (s.hoverSince < 0) s.hoverSince = t
    // The rib cage rises and falls; the ground line stays put.
    const breath = (1 - Math.cos((t / (s.awake ? 1700 : 4600)) * Math.PI * 2)) / 2
    bodyRef.current?.setAttribute('transform', `translate(0 2) scale(${(1 + 0.008 * breath).toFixed(4)} ${(1 + 0.045 * breath).toFixed(4)}) translate(0 -2)`)

    let tail = 0
    if (s.awake) tail = 10 * Math.sin(t / 105) + 3
    else if (s.hovered) {
      // Two lazy thumps, then still.
      const k = (t - s.hoverSince) / 560
      tail = k < 2 ? 9 * Math.pow(Math.sin(k * Math.PI), 2) : 0
    }
    tailRef.current?.setAttribute('transform', `rotate(${(-tail).toFixed(2)} ${TAIL.x} ${TAIL.y})`)

    // An ear twitch at a random moment in each ~6 s window.
    const n = Math.floor(t / 6200)
    const f = (t - n * 6200 - (1200 + hash(n, 11) * 4000)) / 260
    const twitch = !s.awake && f > 0 && f < 1 ? Math.sin(f * Math.PI * 2) * 12 : 0
    earRef.current?.setAttribute('transform', `rotate(${twitch.toFixed(2)} ${EAR.x} ${EAR.y})`)
  })

  const fur = (d: string, key: string | number, color = FUR.stroke, o = 0.7) => <path key={key} d={d} fill="none" stroke={color} strokeWidth={0.55} strokeLinecap="round" opacity={o} />
  const torso = 'M-12,-6 C-12,-12 -9,-14.5 -5,-15 C3,-15 13,-12.5 20,-9.5 C25,-7.5 26,-2 22,1.5 L10,1.5 C4,2.5 -4,2.5 -9,1.5 C-12.5,0.5 -13,-3 -12,-6 Z'
  const neck = awake
    ? 'M-17.6,-18.4 C-13.6,-21.4 -9,-17 -5,-15 L-6,-7 C-8,-3 -11,0.5 -15,1 C-18.6,-3 -20.6,-10 -17.6,-18.4 Z'
    : 'M-19.2,-5.6 C-16,-10 -11,-14 -5,-15 L-6,-8 C-9,-3 -12,0.5 -16,1 C-18,0.6 -19.6,-2 -19.2,-5.6 Z'
  return (
    <g>
      <Bed />
      <defs>
        <linearGradient id="ws-dog-light" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd08a" stopOpacity={0.3} />
          <stop offset="0.42" stopColor="#ffd08a" stopOpacity={0} />
          <stop offset="0.58" stopColor="#16204a" stopOpacity={0} />
          <stop offset="1" stopColor="#16204a" stopOpacity={0.38} />
        </linearGradient>
      </defs>
      <g transform={`translate(${DX.toFixed(1)} ${(DY - 2).toFixed(1)}) scale(${SCALE})`}>
        <ellipse cx={-2} cy={2} rx={30} ry={5.5} fill={INK} opacity={0.35} filter="url(#ws-soft)" />

        {/* Far front leg, stretched forward under the chin. */}
        <path d="M-10,-2.6 L-29,-1.2 C-31.4,-1.1 -31.8,1.1 -29.8,1.4 L-10,1 Z" fill={FUR.tan} stroke={FUR.edge} strokeWidth={0.7} strokeLinejoin="round" />
        <path d="M-29.8,1.4 C-31.8,1.1 -31.4,-1.1 -29,-1.2" fill={FUR.cream} />

        <g ref={bodyRef}>
          <path d={torso} fill={FUR.tan} stroke={FUR.edge} strokeWidth={0.9} strokeLinejoin="round" />
          {/* Deep chest and belly, lighter underneath. */}
          <path d="M-11,0.2 C-6,2 3,2.2 10,1.2 C4,-1 -4,-1.6 -11,-1.8 Z" fill={FUR.cream} opacity={0.75} />
          {/* Haunch: the folded hind leg, with lighter breeches at the back. */}
          <path d="M8,-6 C9,-11.5 18,-12.5 22.5,-8.6 C26.5,-5 25.6,0.6 21.5,1.8 L10,1.8 C7.5,-0.6 7.2,-3.4 8,-6 Z" fill={FUR.tan} stroke={FUR.edge} strokeWidth={0.6} strokeOpacity={0.55} />
          <path d="M22.5,-6 C25,-3.4 24.6,0.6 21.5,1.8 L18.5,1.8 C21,0 21.8,-3 22.5,-6 Z" fill={FUR.cream} opacity={0.8} />
          {/* The saddle: black from the withers over the back, fading down the sides and toward the tail. */}
          <path d="M-7,-12.5 C-6.6,-14.4 -5.6,-15 -5,-15 C3,-15 13,-12.5 20,-9.5 C22.4,-8.5 23.4,-7.2 22,-6.4 C17,-8 11,-8.6 4,-8.8 C-1,-9 -5,-10 -7,-12.5 Z" fill={FUR.saddle} />
          <path d="M-5,-10.4 C0,-8.8 8,-8.4 15,-7.8 C11,-6.4 3,-6.6 -3,-7.6 C-4.4,-8.4 -5,-9.4 -5,-10.4 Z" fill={FUR.fade} opacity={0.55} />
          <path d={torso} fill="url(#ws-dog-light)" />
          {fur('M1,-13.8 l4,0.3', 'b1', '#4d3a2c', 0.9)}
          {fur('M9,-12.6 l4,0.9', 'b2', '#4d3a2c', 0.9)}
          {fur('M13,-5.4 q3,-1.2 5.4,0.6', 'h1')}
          {fur('M15.6,-2 q2.4,-0.4 3.6,1.6', 'h2')}
        </g>

        {/* Hind foot, folded forward under the haunch. */}
        <path d="M12,-0.4 C8,0 4.4,0.2 1.8,0.6 C0.2,0.9 0.2,2.7 1.8,2.8 L12,2.7 Z" fill={FUR.tan} stroke={FUR.edge} strokeWidth={0.7} strokeLinejoin="round" />
        <path d="M1.8,2.8 C0.2,2.7 0.2,0.9 1.8,0.6 L3.6,0.5 L3.6,2.8 Z" fill={FUR.cream} />
        {fur('M2.2,1.3 h1.2 M2.2,2.1 h1.2', 'hf', FUR.edge, 0.5)}

        {/* Bushy tail, draped around the rump and forward along the bed: dark on top, cream beneath, dark tip. */}
        <g ref={tailRef}>
          <path d="M21,-9.5 C26.5,-9 30,-4 29.2,0.5 C28.6,4.2 24,6.4 17,6.6 C12,6.8 7,6.2 3.5,5.2 C7,4.4 12,4.4 16,4 C21.5,3.4 24.6,1.4 24.8,-1.6 C25,-4.6 23.4,-7.2 20.5,-7.6 Z" fill={FUR.tan} stroke={FUR.edge} strokeWidth={0.8} strokeLinejoin="round" />
          <path d="M21.4,-9.3 C26.5,-8.8 29.6,-4.4 29,-0.2" fill="none" stroke={FUR.saddle} strokeWidth={2.4} strokeLinecap="round" opacity={0.9} />
          <path d="M28.6,1.6 C27.6,4.6 24,6.2 19,6.5" fill="none" stroke={FUR.saddle} strokeWidth={1.2} strokeLinecap="round" opacity={0.45} />
          <path d="M24.5,-1.2 C24,1.6 21,3.4 16,4.1" fill="none" stroke={FUR.cream} strokeWidth={1.4} strokeLinecap="round" opacity={0.85} />
          <path d="M3.5,5.2 C5.5,4.6 7,4.5 8.6,4.4 L8.6,6.5 C6.5,6.3 5,5.9 3.5,5.2 Z" fill={FUR.saddle} opacity={0.85} />
          {fur('M29.6,-3 l1,-0.6 M29.2,2.6 l1,0.2 M25,5.6 l0.8,0.8 M13,6.6 l0.3,0.8', 'tf', FUR.edge, 0.6)}
        </g>

        {/* Neck and ruff, then the cream bib and a thin, muted collar. */}
        <path d={neck} fill={FUR.tan} stroke={FUR.edge} strokeWidth={0.8} strokeLinejoin="round" />
        <path d={neck} fill="url(#ws-dog-light)" />
        {/* The saddle's black runs up the back of the neck. */}
        <path
          d={awake ? 'M-16.8,-19.4 C-12.6,-20.6 -9,-17.2 -5,-15 C-8.4,-14.8 -11.4,-15.8 -14.6,-17.2 Z' : 'M-18.2,-7.4 C-15.4,-10.8 -11,-14 -5,-15 C-8,-13 -12,-10.8 -15.6,-7.6 Z'}
          fill={FUR.saddle}
          opacity={0.85}
        />
        <path d={awake ? 'M-15,1 C-16,-4 -16,-8 -14.6,-10 C-12,-7 -10,-3 -11,1.2 Z' : 'M-16,1 C-14,-2 -11,-4 -9,-3.5 C-9,-1 -10,1 -12,1.6 Z'} fill={FUR.cream} opacity={0.85} />
        {awake ? (
          <g>
            {fur('M-14.4,-14 l1.6,-1.4 M-12.6,-11 l1.8,-1.2 M-10.6,-14.6 l1.6,-0.8', 'r')}
            <path d="M-15.8,-15.2 C-13.8,-12.4 -12.8,-9.4 -13.2,-6.4" fill="none" stroke="#8a5d58" strokeWidth={1.1} strokeLinecap="round" />
            <circle cx={-13.2} cy={-6} r={0.8} fill={ICE} opacity={0.85} />
          </g>
        ) : (
          <g>
            {fur('M-14,-9 l2,-1.5 M-12,-6 l2,-1.5 M-10.5,-11 l2,-1', 'r')}
            <path d="M-15.6,-8.8 C-14.2,-6 -13.2,-3 -13.6,0.4" fill="none" stroke="#8a5d58" strokeWidth={1.1} strokeLinecap="round" />
            <circle cx={-13.6} cy={0.8} r={0.8} fill={ICE} opacity={0.85} />
          </g>
        )}

        {/* Near front leg, under the chin. */}
        <path d="M-9,-1.2 L-30,0.6 C-32.6,0.8 -33,3.2 -30.8,3.4 L-9,3 Z" fill={FUR.tan} stroke={FUR.edge} strokeWidth={0.7} strokeLinejoin="round" />
        <path d="M-9,1.6 L-30,2.2 C-31.4,2.4 -31.6,3.3 -30.8,3.4 L-9,3 Z" fill={FUR.cream} opacity={0.85} />
        {fur('M-31.4,1.6 h1.4 M-31.6,2.5 h1.4', 'pf', FUR.edge, 0.5)}

        {/* Head: a long wedge with a defined stop, black mask, red-tan cheeks. */}
        <g transform={awake ? HEAD_UP : HEAD_DOWN} className={styles.headMove}>
          <path d={awake ? 'M-5.8,-6.2 L-6.6,-16 L-2.6,-6.8 Z' : 'M-4.6,-6.4 L1.8,-13 L-1,-6.2 Z'} fill={FUR.earBack} stroke={FUR.edge} strokeWidth={0.6} strokeLinejoin="round" />
          <path
            d="M3,-1 C3.6,-3.6 2.4,-6 -0.5,-6.6 C-3.5,-7.3 -7.2,-6.9 -9.6,-5.6 C-10.6,-5 -11.2,-4.6 -12.4,-4.3 L-18.4,-3.2 C-19.6,-3 -20,-1.8 -19.2,-0.9 L-17.5,-0.2 C-14,0.4 -10,1 -6.5,1.8 C-2.5,2.4 1.8,1.6 3,-1 Z"
            fill={FUR.face}
            stroke={FUR.edge}
            strokeWidth={0.8}
            strokeLinejoin="round"
          />
          <ellipse cx={-3.4} cy={-1.2} rx={3.6} ry={2.1} fill={FUR.cheek} opacity={0.65} />
          <path d="M-12.4,-4.3 L-18.4,-3.2 C-19.6,-3 -20,-1.8 -19.2,-0.9 L-17.5,-0.2 C-14,0.4 -10,1 -6.5,1.8 C-7.5,0 -8,-2 -9.2,-3.4 C-10,-4 -11,-4.4 -12.4,-4.3 Z" fill={FUR.mask} />
          <ellipse cx={-8.2} cy={-3.7} rx={2.5} ry={1.5} fill={FUR.mask} opacity={0.85} />
          <path d="M-1,-6.5 C-4,-6.4 -6.5,-6 -8.4,-5.2 C-6,-5.5 -3,-5.5 -0.8,-5.3 Z" fill={FUR.saddle} opacity={0.6} />
          <ellipse cx={-19} cy={-2} rx={1.35} ry={1.05} fill="#0a0705" />
          <circle cx={-19.3} cy={-2.4} r={0.35} fill="#ffffff" opacity={0.45} />
          <path d="M-17.6,-0.2 C-14,0.2 -11,0.6 -9.4,0.9" fill="none" stroke={FUR.edge} strokeWidth={0.5} opacity={0.7} />
          {awake ? (
            <g>
              <path d="M-9.6,-3.7 Q-8.2,-4.9 -6.7,-3.9 Q-8.2,-3 -9.6,-3.7 Z" fill="#120c08" />
              <circle cx={-7.7} cy={-4.1} r={0.32} fill="#ffffff" opacity={0.9} />
            </g>
          ) : (
            <path d="M-9.6,-3.6 Q-8.1,-2.7 -6.7,-3.6" fill="none" stroke="#0d0906" strokeWidth={0.75} strokeLinecap="round" />
          )}
          {fur('M0.6,-4.6 l1.4,1.6 M1.4,-2.2 l1.2,1.2', 'c', FUR.stroke, 0.6)}
          {/* Near ear: large and triangular, set high; erect and forward when awake, laid back in sleep. */}
          <g ref={earRef}>
            <path d={awake ? 'M-3.4,-6.6 L-2.8,-16.6 C-1.4,-15 0.6,-11 1.6,-6 Z' : 'M-2.8,-6.4 L4.8,-13.4 C4.4,-11 3.6,-8 2.2,-5.2 Z'} fill={FUR.earBack} stroke={FUR.edge} strokeWidth={0.7} strokeLinejoin="round" />
            <path d={awake ? 'M-2.5,-7.2 L-2.3,-14.2 L0.3,-7 Z' : 'M-1.3,-6.3 L3.7,-11.5 L1.6,-5.7 Z'} fill={FUR.earIn} />
          </g>
        </g>

        {!awake && !hovered && (
          <g fill={ICE} style={{ fontFamily: HAND_FONT }} fontWeight={700}>
            {[6, 7.5, 9].map((size, i) => (
              <text key={i} x={-30} y={-14} transform={`translate(${-i * 3.5} ${-i * 7})`} fontSize={size} className={styles.zzz} style={{ animationDelay: `${i * 1.3}s` }}>
                z
              </text>
            ))}
          </g>
        )}
        {awake && (
          <text x={-34} y={-30} fontSize={16} fill="#fde68a" fontWeight={700} textAnchor="end" style={{ fontFamily: HAND_FONT }} className={styles.pop}>
            woof?
          </text>
        )}
      </g>
    </g>
  )
}
