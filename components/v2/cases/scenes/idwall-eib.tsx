import { clamp, easeInOut, easeOut, lerp, ramp } from '../motion'
import { Callout, HandNote, MonoLabel } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { Marble, MarbleOnTrack, Route, Track, alongRoute } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'link', caption: 'The EIB sits beside the system the company already had.', ms: 2200 },
  { id: 'emit', caption: 'The backend sends UI schemas, not finished screens.', ms: 4600 },
  { id: 'report', caption: 'The client assembles the compliance report from them.', ms: 2600 },
  { id: 'compatible', caption: 'And it stays 100% compatible with the existing system.', ms: 2800 },
  { id: 'reset', caption: 'Rewind.', ms: 1400 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']
const EMIT_START = TIMELINE.steps[1].start / 1000

const SIZE: Vec2 = [640, 430]
const UNIT = 24
const PLATE_SIZE = { w: 14.4, d: 8.2 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 122)

const EIB = { x: 1.2, y: 1.4, w: 2.2, d: 2.2, h: 2.6 }
const LEGACY = { x: 8.0, y: 0.6, w: 2.6, d: 1.8, h: 2.0 }
const BASE = { x: 8.2, y: 5.4, w: 4.0, d: 1.0, h: 0.2 }
const PANEL = { x: 8.4, y: 5.65, z: 0.2, w: 3.6, d: 0.25, h: 3.0 }
const SCREEN_Y = PANEL.y + PANEL.d
const ROUTE: Route = [[EIB.x + EIB.w, 2.5], [6.4, 2.5], [6.4, 7.0], [7.9, 7.0]]

/** The report's parts, on the screen face: x along the screen, z up. Each arrives as one schema. */
interface Part {
  x: number
  z: number
  w: number
  h: number
  fill: string
}
const PARTS: Part[] = [
  { x: 8.65, z: 2.62, w: 3.1, h: 0.36, fill: TONES.lavender },
  { x: 8.65, z: 2.15, w: 1.9, h: 0.2, fill: '#ccd6f6' },
  { x: 8.65, z: 1.8, w: 1.9, h: 0.2, fill: '#ccd6f6' },
  { x: 8.65, z: 1.45, w: 1.4, h: 0.2, fill: '#ccd6f6' },
  { x: 10.8, z: 0.6, w: 0.95, h: 1.75, fill: 'chart' },
  { x: 8.65, z: 0.6, w: 1.1, h: 0.34, fill: TONES.teal },
]
const ROLL_S = 1.6
const HOP_S = 0.45
const POP_S = 0.35
const SCHEMAS = PARTS.map((part, i) => ({ part, emit: EMIT_START + 0.2 + i * 0.75 }))

const BEAM_FROM: Vec3 = [EIB.x + EIB.w / 2, EIB.y + EIB.d / 2, EIB.h]
const BEAM_TO: Vec3 = [LEGACY.x + LEGACY.w / 2, LEGACY.y + LEGACY.d / 2, LEGACY.h]
const BEAM_LIFT = 2.0
const PULSE_S = 1.6

/** A point on the handshake arc between the EIB and the existing system. */
function beamAt(p: number): Vec3 {
  const q = clamp(p)
  return [lerp(BEAM_FROM[0], BEAM_TO[0], q), lerp(BEAM_FROM[1], BEAM_TO[1], q), lerp(BEAM_FROM[2], BEAM_TO[2], q) + BEAM_LIFT * Math.sin(Math.PI * q)]
}

/** Values every part of the scene reads, derived once per frame. */
function derive(frame: Frame<Step>) {
  const at = frame.at
  const reset = at('reset')
  const out = 1 - easeInOut(reset)
  return {
    t: frame.elapsed / 1000,
    step: frame.step.id,
    beamDraw: easeInOut(ramp(at('link'), 0.1, 0.8)),
    beam: out,
    strong: easeInOut(ramp(at('compatible'), 0, 0.3)) * out,
    out,
    done: ramp(at('report'), 0.55, 0.8) * out,
    readout: ramp(at('compatible'), 0.15, 0.45) * out,
  }
}
type State = ReturnType<typeof derive>

/** How far a part has popped onto the screen, 0..1. */
function partIn(t: number, emit: number) {
  return easeOut(clamp((t - emit - ROLL_S - HOP_S) / POP_S))
}

export default function IdwallEibScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'compatible')
  const s = derive(frame)
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="BACKEND-DRIVEN UI" />
      <Shadow {...EIB} />
      <Shadow {...LEGACY} />
      <Shadow {...PANEL} />
      <Shadow {...BASE} />
      <Track route={ROUTE} />

      <Eib t={s.t} />
      <Legacy t={s.t} />
      <Schemas s={s} layer="behind" />
      <Client s={s} />
      <Schemas s={s} layer="front" />
      <Beam s={s} />

      <Readout s={s} />
      <Callout anchor={[EIB.x + 1.1, EIB.y, EIB.h]} dx={-30} dy={-40} title="EIB" sub="sends UI schemas" />
      <Callout anchor={[LEGACY.x + LEGACY.w, LEGACY.y, LEGACY.h]} dx={20} dy={-46} title="existing system" sub="years of work" ink="ice" />
      <Callout anchor={[PANEL.x + PANEL.w, SCREEN_Y - 0.1, PANEL.z + PANEL.h * 0.6]} dx={30} dy={24} title="client" sub="builds the report" ink="ice" />
      <Callout anchor={beamAt(0.5)} dx={24} dy={-44} title="handshake" sub="both ways" opacity={s.beamDraw * s.beam} />
    </IsoScene>
  )
}

/** The EIB: the amber hero, with status lights blinking on its front. */
function Eib({ t }: { t: number }) {
  const iso = useIso()
  const face = EIB.y + EIB.d
  const leds = []
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 4; j++) {
      const i = k * 4 + j
      const [lx, ly] = iso.at(EIB.x + 0.35 + j * 0.45, face, (EIB.h * (k + 0.6)) / 4)
      const on = Math.sin(t * 9 + i * 1.7) > 0
      leds.push(<ellipse key={i} cx={lx} cy={ly} rx={2.2} ry={1.8} fill={on ? TONES.teal : '#5c4a1a'} stroke={INK} strokeWidth={0.6} />)
    }
  return (
    <g>
      <IsoSlab {...EIB} color={TONES.amber} grooves={3} />
      {leds}
    </g>
  )
}

/** The system the company already had: older, slower lights, left as it is. */
function Legacy({ t }: { t: number }) {
  const iso = useIso()
  const face = LEGACY.y + LEGACY.d
  return (
    <g>
      <IsoSlab {...LEGACY} color={TONES.slate} grooves={4} />
      {[0, 1, 2, 3].map((j) => {
        const [lx, ly] = iso.at(LEGACY.x + 0.4 + j * 0.55, face, LEGACY.h * 0.75)
        const on = Math.sin(t * 2 + j * 2.1) > 0.3
        return <ellipse key={j} cx={lx} cy={ly} rx={2} ry={1.6} fill={on ? TONES.sky : '#2a3a5c'} stroke={INK} strokeWidth={0.6} />
      })}
    </g>
  )
}

/** The client: a monitor whose screen fills in, part by part, as schemas arrive. */
function Client({ s }: { s: State }) {
  const iso = useIso()
  const [gx, gy] = iso.at(PANEL.x + PANEL.w / 2, SCREEN_Y, PANEL.z + PANEL.h / 2)
  return (
    <g>
      <IsoBox {...BASE} color={TONES.sky} />
      <IsoBox {...PANEL} color={TONES.sky} />
      {s.done > 0 && <ellipse cx={gx} cy={gy} rx={64} ry={58} fill={TONES.teal} opacity={0.14 * s.done} filter={iso.ref('glow')} />}
      <IsoQuad
        face="left"
        x={PANEL.x + 0.1}
        y={SCREEN_Y}
        z={PANEL.z + 0.15}
        w={PANEL.w - 0.2}
        h={PANEL.h - 0.3}
        fill="#0b2545"
        stroke={s.done > 0 ? TONES.teal : INK}
        strokeWidth={0.8 + 1.2 * s.done}
      />
      {SCHEMAS.map(({ part, emit }, i) => {
        const p = partIn(s.t, emit) * s.out
        if (p <= 0) return null
        const flash = 1 - ramp(s.t - emit - ROLL_S - HOP_S, 0, 0.5)
        if (part.fill === 'chart') return <Chart key={i} part={part} p={p} />
        return (
          <IsoQuad
            key={i}
            face="left"
            x={part.x}
            y={SCREEN_Y}
            z={part.z}
            w={part.w * p}
            h={part.h}
            fill={flash > 0 && s.out === 1 ? shade(part.fill, 0.6 * flash) : part.fill}
            opacity={0.35 + 0.65 * p}
          />
        )
      })}
    </g>
  )
}

function Chart({ part, p }: { part: Part; p: number }) {
  const bars = [0.45, 0.8, 0.6]
  const bw = part.w / bars.length
  return (
    <g>
      {bars.map((b, i) => (
        <IsoQuad key={i} face="left" x={part.x + i * bw + 0.04} y={SCREEN_Y} z={part.z} w={bw - 0.08} h={part.h * b * p} fill={i === 1 ? TONES.teal : TONES.sky} />
      ))}
    </g>
  )
}

/**
 * Schema marbles: along the track, then a hop up onto the screen where their part appears.
 * Marbles on the track behind the monitor draw before it, the rest after it.
 */
function Schemas({ s, layer }: { s: State; layer: 'behind' | 'front' }) {
  return (
    <g>
      {SCHEMAS.map(({ part, emit }, i) => {
        const dt = s.t - emit
        if (dt < 0 || dt >= ROLL_S + HOP_S || s.step === 'reset') return null
        if (dt < ROLL_S) {
          const p = easeInOut(dt / ROLL_S)
          const behind = alongRoute(ROUTE, p)[1] < PANEL.y
          if (behind !== (layer === 'behind')) return null
          return <MarbleOnTrack key={i} route={ROUTE} p={p} tone="lavender" trail={0.025} />
        }
        if (layer === 'behind') return null
        const q = (dt - ROLL_S) / HOP_S
        const hop = (k: number): Vec3 => {
          const kk = clamp(k)
          const start = alongRoute(ROUTE, 1)
          const end: Vec3 = [part.x + part.w / 2, SCREEN_Y + 0.05, part.z + part.h / 2]
          return [lerp(start[0], end[0], kk), lerp(start[1], end[1], kk), lerp(start[2], end[2], easeOut(kk)) + 0.6 * Math.sin(Math.PI * kk)]
        }
        return <Marble key={i} at={hop(q)} trail={[0.12, 0.24].map((d) => hop(q - d))} tone="lavender" r={6} opacity={1 - ramp(q, 0.8, 1)} />
      })}
    </g>
  )
}

/** The handshake arc between the EIB and the existing system, with pulses travelling both ways. */
function Beam({ s }: { s: State }) {
  const iso = useIso()
  if (s.beamDraw <= 0 || s.beam <= 0) return null
  const samples = Array.from({ length: 33 }, (_, i) => beamAt((i / 32) * s.beamDraw))
  const d = iso.path(samples)
  const phase = (s.t / PULSE_S) % 1
  return (
    <g opacity={s.beam}>
      <path d={d} fill="none" stroke={TONES.teal} strokeWidth={6 + 6 * s.strong} opacity={0.18 + 0.25 * s.strong} filter={iso.ref('glow')} />
      <path d={d} fill="none" stroke={TONES.teal} strokeWidth={1.4 + 0.8 * s.strong} strokeDasharray={s.strong > 0.5 ? undefined : '5 4'} />
      {s.beamDraw >= 1 && (
        <>
          <Marble at={beamAt(phase)} tone="teal" r={4.5} opacity={Math.sin(Math.PI * phase)} />
          <Marble at={beamAt(1 - phase)} tone="sky" r={4.5} opacity={Math.sin(Math.PI * phase)} />
        </>
      )}
    </g>
  )
}

function Readout({ s }: { s: State }) {
  return (
    <g opacity={s.readout}>
      <MonoLabel x={612} y={36} anchor="end">
        compatibility
      </MonoLabel>
      <HandNote x={614} y={78} size={44} anchor="end" color={TONES.teal}>
        100%
      </HandNote>
    </g>
  )
}
