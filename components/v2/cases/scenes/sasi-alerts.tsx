import { clamp, easeInOut, easeOut, lerp, ramp } from '../motion'
import { Callout, HandNote } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, ellipseRadii, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoCylinder, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { Marble, MarbleOnTrack, Route, Track } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'flow', caption: 'Live events stream past the rules engine.', ms: 2600 },
  { id: 'match', caption: 'One event matches a rule, and the engine lights up.', ms: 1400 },
  { id: 'alert', caption: 'Alerts fan out to devices and channels at once.', ms: 2200 },
  { id: 'again', caption: 'Another match alerts just as fast.', ms: 3200 },
  { id: 'calm', caption: 'Ordinary events pass straight through.', ms: 2600 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']
const START = Object.fromEntries(TIMELINE.steps.map((s) => [s.id, s.start / 1000])) as Record<Step, number>
const END = Object.fromEntries(TIMELINE.steps.map((s) => [s.id, s.end / 1000])) as Record<Step, number>

const SIZE: Vec2 = [640, 450]
const UNIT = 27
const PLATE_SIZE = { w: 13.4, d: 8.0 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 112)

const LANE_Y = 2.3
const SOURCE = { x: 0.4, y: 1.5, w: 1.5, d: 1.6, h: 1.3 }
const STREAM: Route = [[SOURCE.x + SOURCE.w, LANE_Y], [PLATE_SIZE.w - 0.15, LANE_Y]]
const GATE_X = 6.2
const PILLAR = { x: 5.5, w: 1.4, d: 0.42, h: 1.55 }
const BACK_PILLAR = { ...PILLAR, y: LANE_Y - 1.05 }
const FRONT_PILLAR = { ...PILLAR, y: LANE_Y + 0.63 }
const LINTEL = { x: 5.4, y: LANE_Y - 1.15, z: PILLAR.h, w: 1.6, d: 2.3, h: 0.62 }
const ALERT_FROM: Vec3 = [GATE_X, LANE_Y, LINTEL.z + LINTEL.h + 0.15]

/*
 * The stream is periodic: one ordinary event every SPACING_S seconds, a whole
 * number of them per loop, so the stream has no seam at the wrap. Two matching
 * events are timed to cross the gate during 'match' and 'again'; ordinary
 * events that would crowd them at the gate are dropped.
 */
const LOOP = TIMELINE.total / 1000
const SPACING_S = 0.6
const TRAVEL_S = 4.4
const GATE_P = (GATE_X - STREAM[0][0]) / (STREAM[1][0] - STREAM[0][0])
const GATE_AT = GATE_P * TRAVEL_S
const MATCHES = [START.match + 0.8, START.again + 0.9]
const FAN_DELAY = 0.2
const FLY_S = 0.85
const wrapped = (n: number) => ((n % LOOP) + LOOP) % LOOP

interface StreamEvent {
  emit: number
  match: boolean
}

const EVENTS: StreamEvent[] = [
  ...Array.from({ length: Math.round(LOOP / SPACING_S) }, (_, k) => ({ emit: k * SPACING_S, match: false })).filter(
    (e) => MATCHES.every((m) => Math.abs(wrapped(e.emit + GATE_AT - m + LOOP / 2) - LOOP / 2) > 0.4),
  ),
  ...MATCHES.map((m) => ({ emit: wrapped(m - GATE_AT), match: true })),
]

type ReceiverKind = 'phone' | 'laptop' | 'chat' | 'beacon'
interface Receiver {
  kind: ReceiverKind
  /** Base centre on the plate. */
  at: Vec2
  /** Height of the point alerts land on. */
  top: number
}
const RECEIVERS: Receiver[] = [
  { kind: 'phone', at: [3.4, 5.5], top: 1.35 },
  { kind: 'laptop', at: [6.2, 6.5], top: 1.1 },
  { kind: 'chat', at: [8.9, 6.1], top: 1.05 },
  { kind: 'beacon', at: [11.5, 5.2], top: 0.95 },
]
const landTime = (m: number, r: number) => m + FAN_DELAY + r * 0.06 + FLY_S

function derive(frame: Frame<Step>) {
  const t = frame.elapsed / 1000
  const sinceMatch = MATCHES.map((m) => t - m)
  // The engine stays lit from the first match to the end of 'alert', so the still frame shows it.
  const holdUntil = [END.alert, MATCHES[1] + 1.6]
  const gate = Math.max(
    0,
    ...MATCHES.map((m, i) => (t >= m ? 1 - ramp(t, holdUntil[i], holdUntil[i] + 0.5) : 0)),
  )
  const badges = RECEIVERS.map((_, r) => (t >= landTime(MATCHES[0], r) ? 1 - easeInOut(ramp(frame.at('calm'), 0.25, 0.75)) : 0))
  const rings = RECEIVERS.map((_, r) => Math.max(0, ...MATCHES.map((m) => {
    const k = (t - landTime(m, r)) / 0.7
    return k >= 0 && k < 1 ? 1 - k : 0
  })))
  return { t, sinceMatch, gate, badges, rings }
}
type State = ReturnType<typeof derive>

export default function SasiAlertsScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'alert')
  const s = derive(frame)
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="ALERT PATH" />
      <Shadow {...SOURCE} />
      <Shadow {...LINTEL} z={0} h={LINTEL.z + LINTEL.h} />
      {RECEIVERS.map((r) => (
        <Shadow key={r.kind} x={r.at[0] - 0.5} y={r.at[1] - 0.4} w={1} d={0.8} h={r.top} opacity={0.35} />
      ))}

      <Track route={STREAM} />
      <IsoBox {...SOURCE} color={TONES.sky} />
      <SourceVents />
      <IsoBox {...BACK_PILLAR} color={TONES.amber} />
      <Scanner s={s} />
      <StreamMarbles t={s.t} />
      <IsoBox {...FRONT_PILLAR} color={TONES.amber} />
      <Lintel s={s} />

      <Phone r={0} s={s} />
      <Laptop r={1} s={s} />
      <Chat r={2} s={s} />
      <Beacon r={3} s={s} />
      <AlertMarbles t={s.t} />
      <Badges s={s} />

      <MatchNote s={s} />
      <Callout anchor={[SOURCE.x + 0.75, SOURCE.y, SOURCE.h]} dx={-18} dy={-46} title="event stream" sub="live events" ink="ice" />
      <Callout anchor={[LINTEL.x + LINTEL.w, LINTEL.y + 0.5, LINTEL.z + LINTEL.h]} dx={36} dy={-46} title="rules engine" sub="checks every event" />
      <Callout anchor={[RECEIVERS[3].at[0], RECEIVERS[3].at[1] + 0.35, 0.3]} dx={-24} dy={54} title="devices and channels" sub="alerted at once" ink="ice" />
    </IsoScene>
  )
}

function StreamMarbles({ t }: { t: number }) {
  return (
    <g>
      {EVENTS.map((e) => {
        const age = wrapped(t - e.emit)
        if (age >= TRAVEL_S) return null
        const p = age / TRAVEL_S
        const tone = e.match && age >= GATE_AT ? 'coral' : 'sky'
        const opacity = ramp(p, 0, 0.04) * (1 - ramp(p, 0.93, 1))
        return <MarbleOnTrack key={e.emit} route={STREAM} p={p} tone={tone} trail={e.match && age >= GATE_AT ? 0.025 : 0} opacity={opacity} />
      })}
    </g>
  )
}

/** A light curtain across the lane under the arch: faint ice while idle, coral on a match. */
function Scanner({ s }: { s: State }) {
  const iso = useIso()
  const near = Math.max(
    0,
    ...EVENTS.map((e) => {
      const d = Math.abs(wrapped(s.t - e.emit) - GATE_AT)
      return d < 0.2 ? 1 - d / 0.2 : 0
    }),
  )
  const hit = Math.max(0, ...s.sinceMatch.map((d) => (d >= 0 && d < 0.9 ? 1 - d / 0.9 : 0)))
  const [x1, y1] = iso.at(GATE_X, BACK_PILLAR.y + BACK_PILLAR.d, PILLAR.h)
  const [x2, y2] = iso.at(GATE_X, FRONT_PILLAR.y, PILLAR.h)
  return (
    <g>
      <IsoQuad
        face="right"
        x={GATE_X}
        y={BACK_PILLAR.y + BACK_PILLAR.d}
        z={0}
        d={FRONT_PILLAR.y - BACK_PILLAR.y - BACK_PILLAR.d}
        h={PILLAR.h}
        fill={hit > 0 ? TONES.coral : '#d6e4ff'}
        opacity={0.08 + 0.12 * near + 0.35 * hit}
      />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={hit > 0 ? TONES.coral : '#d6e4ff'} strokeWidth={2} opacity={0.5 + 0.5 * Math.max(near, hit)} />
    </g>
  )
}

/** The arch's top beam, with the rule list on its front face; the matched rule lights coral. */
function Lintel({ s }: { s: State }) {
  const iso = useIso()
  const face = LINTEL.y + LINTEL.d
  const [gx, gy] = iso.at(GATE_X, LANE_Y + 0.3, LINTEL.z + LINTEL.h)
  return (
    <g>
      {s.gate > 0 && <ellipse cx={gx} cy={gy} rx={40} ry={20} fill={TONES.amber} opacity={0.45 * s.gate} filter={iso.ref('glow')} />}
      <IsoSlab {...LINTEL} color={s.gate > 0 ? shade(TONES.amber, 0.3 * s.gate) : TONES.amber} grooves={0} />
      <IsoQuad face="left" x={LINTEL.x + 0.15} y={face} z={LINTEL.z + 0.1} w={LINTEL.w - 0.3} h={LINTEL.h - 0.2} fill="#3a2a05" stroke={INK} strokeWidth={0.6} />
      {[0.42, 0.27, 0.12].map((z, i) => (
        <IsoQuad
          key={z}
          face="left"
          x={LINTEL.x + 0.27}
          y={face}
          z={LINTEL.z + z}
          w={[0.9, 1.1, 0.7][i]}
          h={0.07}
          fill={i === 1 && s.gate > 0 ? TONES.coral : '#c9a54a'}
          opacity={i === 1 && s.gate > 0 ? 0.4 + 0.6 * s.gate : 0.7}
        />
      ))}
    </g>
  )
}

function alertAt(r: number, p: number): Vec3 {
  const q = clamp(p)
  const { at, top } = RECEIVERS[r]
  return [lerp(ALERT_FROM[0], at[0], q), lerp(ALERT_FROM[1], at[1], q), lerp(ALERT_FROM[2], top + 0.2, q) + 1.6 * Math.sin(Math.PI * q)]
}

function AlertMarbles({ t }: { t: number }) {
  return (
    <g>
      {MATCHES.flatMap((m, mi) =>
        RECEIVERS.map((_, r) => {
          const p = (t - (m + FAN_DELAY + r * 0.06)) / FLY_S
          if (p <= 0 || p >= 1) return null
          const q = easeOut(p)
          return <Marble key={`${mi}-${r}`} at={alertAt(r, q)} trail={[0.06, 0.12, 0.18].map((d) => alertAt(r, q - d))} tone="coral" r={6} />
        }),
      )}
    </g>
  )
}

/** Notification dots on each receiver, plus a ring each time an alert lands. */
function Badges({ s }: { s: State }) {
  const iso = useIso()
  return (
    <g>
      {RECEIVERS.map(({ kind, at, top }, r) => {
        const [cx, cy] = iso.at(at[0], at[1], top)
        const [rx, ry] = ellipseRadii(0.45 + 0.6 * (1 - s.rings[r]), iso.unit)
        return (
          <g key={kind}>
            {s.rings[r] > 0 && <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={TONES.coral} strokeWidth={1.6} opacity={s.rings[r]} />}
            {s.badges[r] > 0 && (
              <g opacity={s.badges[r]}>
                <circle cx={cx + 9} cy={cy - 12} r={5} fill={TONES.coral} stroke={INK} strokeWidth={1} />
                <circle cx={cx + 9} cy={cy - 12} r={1.6} fill="#ffffff" />
              </g>
            )}
          </g>
        )
      })}
    </g>
  )
}

function screenFill(s: State, r: number) {
  return s.rings[r] > 0 || s.badges[r] > 0 ? shade(TONES.coral, -0.35 + 0.35 * Math.max(s.rings[r], 0.3)) : '#0b2545'
}

function Phone({ r, s }: { r: number; s: State }) {
  const [x, y] = RECEIVERS[r].at
  const body = { x: x - 0.35, y: y - 0.16, w: 0.7, d: 0.32, h: RECEIVERS[r].top }
  return (
    <g>
      <IsoBox {...body} color={TONES.slate} />
      <IsoQuad face="left" x={body.x + 0.08} y={body.y + body.d} z={0.16} w={body.w - 0.16} h={body.h - 0.32} fill={screenFill(s, r)} stroke={INK} strokeWidth={0.6} />
      <IsoQuad face="left" x={body.x + 0.25} y={body.y + body.d} z={body.h - 0.11} w={body.w - 0.5} h={0.05} fill={INK} opacity={0.7} />
    </g>
  )
}

function Laptop({ r, s }: { r: number; s: State }) {
  const [x, y] = RECEIVERS[r].at
  const base = { x: x - 0.8, y: y - 0.45, w: 1.6, d: 1.05, h: 0.1 }
  const lid = { x: base.x, y: base.y, z: base.h, w: base.w, d: 0.08, h: RECEIVERS[r].top - base.h }
  return (
    <g>
      <IsoBox {...base} color={TONES.slate} />
      <IsoBox {...lid} color={TONES.slate} />
      <IsoQuad face="left" x={lid.x + 0.08} y={lid.y + lid.d} z={lid.z + 0.08} w={lid.w - 0.16} h={lid.h - 0.16} fill={screenFill(s, r)} stroke={INK} strokeWidth={0.6} />
    </g>
  )
}

/** A channel: a block with a speech bubble over it. */
function Chat({ r, s }: { r: number; s: State }) {
  const iso = useIso()
  const [x, y] = RECEIVERS[r].at
  const body = { x: x - 0.55, y: y - 0.55, w: 1.1, d: 1.1, h: RECEIVERS[r].top - 0.15 }
  const [bx, by] = iso.at(x - 0.15, y + 0.15, body.h + 0.95)
  const lit = s.rings[r] > 0 || s.badges[r] > 0
  return (
    <g>
      <IsoBox {...body} color={TONES.lavender} />
      <g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)})`}>
        <path d="M-15,-9 h30 a4,4 0 0 1 4,4 v10 a4,4 0 0 1 -4,4 h-18 l-6,6 v-6 h-6 a4,4 0 0 1 -4,-4 v-10 a4,4 0 0 1 4,-4 z" fill={lit ? shade(TONES.coral, 0.4) : '#e6ecff'} stroke={INK} strokeWidth={1} />
        {[-7, 0, 7].map((dx) => (
          <circle key={dx} cx={dx} cy={0} r={1.8} fill={INK} />
        ))}
      </g>
    </g>
  )
}

/** A rotating-light beacon: slate base, a dome that glows coral while an alert is live. */
function Beacon({ r, s }: { r: number; s: State }) {
  const iso = useIso()
  const [x, y] = RECEIVERS[r].at
  const on = Math.max(s.rings[r], 0.5 * s.badges[r])
  const [cx, cy] = iso.at(x, y, 0.7)
  return (
    <g>
      <IsoCylinder x={x} y={y} r={0.55} h={0.35} color={TONES.slate} />
      {on > 0 && <circle cx={cx} cy={cy} r={18} fill={TONES.coral} opacity={0.5 * on} filter={iso.ref('glow')} />}
      <IsoCylinder x={x} y={y} z={0.35} r={0.36} h={0.55} color={on > 0 ? shade(TONES.coral, 0.25 * on) : shade(TONES.coral, -0.45)} />
    </g>
  )
}

/** "match!" pops over the arch for a moment after each match. */
function MatchNote({ s }: { s: State }) {
  const iso = useIso()
  const [x, y] = iso.at(GATE_X - 0.6, LINTEL.y, LINTEL.z + LINTEL.h + 0.4)
  return (
    <g>
      {s.sinceMatch.map((d, i) => {
        if (d < 0 || d > 1.4) return null
        const k = d / 1.4
        return (
          <HandNote key={i} x={x - 8} y={y - 10 - 14 * easeOut(k)} size={24} anchor="end" color={TONES.coral} opacity={ramp(k, 0, 0.1) * (1 - ramp(k, 0.6, 1))}>
            match!
          </HandNote>
        )
      })}
    </g>
  )
}

function SourceVents() {
  const face = SOURCE.y + SOURCE.d
  return (
    <g>
      {[0.4, 0.75].map((z) => (
        <IsoQuad key={z} face="left" x={SOURCE.x + 0.3} y={face} z={z} w={0.9} h={0.14} fill="#0b2545" />
      ))}
    </g>
  )
}
