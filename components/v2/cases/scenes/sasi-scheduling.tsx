import { clamp, easeInOut, easeOut, lerp, ramp } from '../motion'
import { Callout, HandNote, MonoLabel } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, ellipseRadii, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoCylinder, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { Marble, MarbleOnTrack, Route, Track } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'open', caption: 'Users start booking their week.', ms: 2400 },
  { id: 'rush', caption: 'Bookings rush in and one instance runs hot.', ms: 2600 },
  { id: 'scale', caption: 'The scheduling service scales out.', ms: 2000 },
  { id: 'fill', caption: 'Every instance books slots and the calendar fills.', ms: 3600 },
  { id: 'settle', caption: '200,000+ users a week, watched in Grafana and Loki.', ms: 2600 },
  { id: 'reset', caption: 'A new week begins.', ms: 1600 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']
const STEP = Object.fromEntries(TIMELINE.steps.map((s) => [s.id, s])) as Record<Step, (typeof TIMELINE.steps)[number]>

const SIZE: Vec2 = [640, 440]
const UNIT = 25
const PLATE_SIZE = { w: 15, d: 8.6 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 112)

const PAWNS: Vec2[] = [[0.9, 4.1], [1.8, 3.8], [1.3, 5.0], [2.2, 4.8], [0.8, 6.0], [1.7, 6.1]]
const RAIL_X = 4.4
const SLOT_Y = [2.4, 3.65, 4.9, 6.15]
const INSTANCE = { x: 5.3, w: 1.1, d: 0.95, h: 1.8 }
const PAD = { x: 5.0, y: 1.75, w: 1.75, d: 5.05, h: 0.16 }
const INBOUND: Route = [[2.8, 4.9], [RAIL_X, 4.9]]
const RAIL: Route = [[RAIL_X, SLOT_Y[0]], [RAIL_X, SLOT_Y[SLOT_Y.length - 1]]]
const CAL = { x: 8.5, y: 0.9, w: 5.6, d: 4.4, h: 0.45 }
const COLS = 7
const ROWS = 4
const HEADER_D = 0.55
const CELL_W = CAL.w / COLS
const CELL_D = (CAL.d - HEADER_D) / ROWS
/** The counter's ink while it climbs; it turns teal at 200k+. */
const COUNT_INK = '#ccd6f6'
const BOARD = { x: 0.7, y: 0.8, w: 2.9, d: 0.32, h: 1.7 }

/*
 * Bookings come from a deterministic schedule built once at module load. Each
 * booking walks a fixed path: out of the users, along the rail to an instance,
 * a short stay there, then an arc into one calendar cell. Instances 1-3 rise
 * on the timeline, and a booking only picks an instance that is fully up and
 * will stay up until it leaves. Bookings near the loop end also play at
 * (time - total), so the stream never stops across the wrap.
 */
const LOOP = TIMELINE.total / 1000
const IN_S = 0.8
const HOP_S = 0.45
const STAY_S = 0.35
const FLY_S = 0.75
const LIFE = IN_S + HOP_S + STAY_S + FLY_S
const SCALE_UP = [STEP.scale.start + 150, STEP.scale.start + 650, STEP.scale.start + 1150].map((ms) => ms / 1000)
const RISE_S = 0.6
const SCALE_DOWN = STEP.reset.start / 1000
const LAST_PICK = SCALE_DOWN - (STAY_S + 0.1)

function rate(t: number) {
  const calm = 1.3
  const peak = 7.5
  const rush = STEP.rush.start / 1000
  const fill = STEP.fill.start / 1000
  const settle = STEP.settle.start / 1000
  if (t < rush) return calm
  if (t < fill) return lerp(calm, peak, easeInOut(ramp(t, rush, rush + 1.6)))
  return lerp(peak, calm + 0.7, easeInOut(ramp(t, fill + 1.6, settle + 1.2)))
}

/** 0..1, how far instance i stands out of the pad at time t (s). Instance 0 always stands. */
function presence(i: number, t: number) {
  if (i === 0) return 1
  const up = ramp(t, SCALE_UP[i - 1], SCALE_UP[i - 1] + RISE_S)
  const down = ramp(t, SCALE_DOWN + (3 - i) * 0.25, SCALE_DOWN + (3 - i) * 0.25 + RISE_S)
  return up * (1 - down)
}

interface Booking {
  id: number
  emit: number
  slot: number
  cell: number
}

function hash(n: number) {
  const s = Math.sin(n * 12.9898) * 43758.5453
  return s - Math.floor(s)
}

function schedule(): Booking[] {
  const out: Booking[] = []
  let acc = 0
  let threshold = 1
  let turn = 0
  for (let k = 0; k * 0.02 < LOOP; k++) {
    const t = k * 0.02
    acc += rate(t) * 0.02
    if (acc < threshold) continue
    acc -= threshold
    const id = out.length
    threshold = 0.7 + 0.6 * hash(id + 3)
    const pick = t + IN_S + HOP_S
    const ready = SLOT_Y.map((_, i) => i).filter((i) => presence(i, t + IN_S) >= 1 && (i === 0 || pick < LAST_PICK))
    const slot = ready[turn++ % ready.length]
    // Weekdays book more often than weekends.
    const col = Math.min(COLS - 1, Math.floor(Math.pow(hash(id + 17), 1.25) * COLS))
    const row = Math.floor(hash(id + 41) * ROWS)
    out.push({ id, emit: t, slot, cell: row * COLS + col })
  }
  return out
}

const BOOKINGS = schedule()
/** Bookings that land before the week resets; these are the ones the calendar counts. */
const COUNTED = BOOKINGS.filter((b) => b.emit + LIFE < SCALE_DOWN)
/** The counter reads 200k+ once the bookings landed by the start of 'settle' are in. */
const FULL_WEEK = COUNTED.filter((b) => b.emit + LIFE <= STEP.settle.start / 1000).length

const exitRoute = (b: Booking): Route => {
  const [px, py] = PAWNS[b.id % PAWNS.length]
  return [[px, py], [2.8, py], [2.8, 4.9], [RAIL_X, 4.9]]
}
const hopRoute = (slot: number): Route => [[RAIL_X, 4.9], [RAIL_X, SLOT_Y[slot]], [INSTANCE.x, SLOT_Y[slot]]]
const cellCentre = (cell: number): Vec3 => [
  CAL.x + (cell % COLS + 0.5) * CELL_W,
  CAL.y + HEADER_D + (Math.floor(cell / COLS) + 0.5) * CELL_D,
  CAL.h,
]

function derive(frame: Frame<Step>) {
  const t = frame.elapsed / 1000
  const env = 1 - easeInOut(frame.at('reset'))
  const landed = COUNTED.filter((b) => b.emit + LIFE <= t)
  const heat = new Array(COLS * ROWS).fill(0)
  landed.forEach((b) => (heat[b.cell] += 1))
  return {
    t,
    env,
    heat: heat.map((h) => clamp(h / 2.5) * env),
    users: clamp(landed.length / FULL_WEEK),
    readout: env * easeOut(ramp(t, 0, 0.6)),
    presence: SLOT_Y.map((_, i) => presence(i, t)),
    /** Each booking in flight, with its local time; bookings from the loop end replay at the start. */
    live: BOOKINGS.flatMap((b) =>
      [t - b.emit, t + LOOP - b.emit].filter((age) => age >= 0 && age < LIFE + 0.5).map((age) => ({ b, age })),
    ),
  }
}
type State = ReturnType<typeof derive>

export default function SasiSchedulingScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'settle')
  const s = derive(frame)
  const busy = SLOT_Y.map((_, i) => s.live.some(({ b, age }) => b.slot === i && age >= IN_S + HOP_S && age < IN_S + HOP_S + STAY_S))
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="WEEKLY BOOKINGS" />
      <Shadow {...BOARD} />
      <Shadow {...PAD} />
      {SLOT_Y.map((y, i) => (
        <Shadow key={y} x={INSTANCE.x} y={y - INSTANCE.d / 2} z={PAD.h} w={INSTANCE.w} d={INSTANCE.d} h={INSTANCE.h * easeOut(s.presence[i])} />
      ))}
      <Shadow {...CAL} length={0.6} />

      <Track route={[[2.8, PAWNS[1][1]], [2.8, PAWNS[5][1]]]} />
      <Track route={INBOUND} />
      <Track route={RAIL} />
      {SLOT_Y.map((y, i) => (
        <Track key={y} route={[[RAIL_X, y], [INSTANCE.x, y]]} opacity={0.35 + 0.65 * s.presence[i]} />
      ))}

      <Dashboard t={s.t} env={s.env} />
      {s.live
        .filter(({ age }) => age < IN_S)
        .map(({ b, age }) => (
          <MarbleOnTrack key={`${b.id}-${age > LOOP / 2}`} route={exitRoute(b)} p={easeInOut(age / IN_S)} tone="sky" trail={0.05} />
        ))}
      <Users />
      {s.live
        .filter(({ age }) => age >= IN_S && age < IN_S + HOP_S)
        .map(({ b, age }) => (
          <MarbleOnTrack key={`${b.id}-${age > LOOP / 2}`} route={hopRoute(b.slot)} p={easeInOut((age - IN_S) / HOP_S)} tone="sky" trail={0.04} />
        ))}

      <IsoSlab {...PAD} color={TONES.slate} grooves={0} />
      {SLOT_Y.map((y, i) => (
        <Instance key={y} y={y} presence={s.presence[i]} busy={busy[i]} />
      ))}
      <Calendar s={s} />
      {s.live
        .filter(({ age }) => age >= LIFE - FLY_S && age < LIFE)
        .map(({ b, age }) => {
          const p = (age - (LIFE - FLY_S)) / FLY_S
          return (
            <Marble key={`${b.id}-${age > LOOP / 2}`} at={arcAt(b, p)} trail={[0.07, 0.14, 0.21].map((d) => arcAt(b, p - d))} tone="teal" r={6} />
          )
        })}
      <Landings s={s} />

      <Readout s={s} />
      <Callout anchor={[1.8, 3.8, 0.95]} dx={-22} dy={-44} title="users" sub="every week" ink="ice" />
      <Callout anchor={[INSTANCE.x + 0.55, SLOT_Y[0] - 0.4, PAD.h + INSTANCE.h]} dx={36} dy={-62} title="scheduling" sub="Go and Node.js" />
      <Callout anchor={[CAL.x + CAL.w / 2, CAL.y + CAL.d, CAL.h]} dx={26} dy={50} title="calendar" sub="booked slots" ink="ice" />
      <Callout anchor={[BOARD.x + 0.3, BOARD.y + BOARD.d, BOARD.h - 0.2]} dx={-18} dy={-34} title="Grafana + Loki" sub="metrics and logs" ink="ice" />
    </IsoScene>
  )
}

function arcAt(b: Booking, p: number): Vec3 {
  const q = clamp(p)
  const [cx, cy, cz] = cellCentre(b.cell)
  const x = lerp(INSTANCE.x + INSTANCE.w / 2, cx, q)
  const y = lerp(SLOT_Y[b.slot], cy, q)
  const z = lerp(PAD.h + INSTANCE.h + 0.3, cz + 0.25, q) + 2.2 * Math.sin(Math.PI * q)
  return [x, y, z]
}

/** People-shaped pawns: a short body with a glossy head. */
function Users() {
  const iso = useIso()
  return (
    <g>
      {PAWNS.map(([x, y]) => {
        const [hx, hy] = iso.at(x, y, 0.78)
        return (
          <g key={`${x}-${y}`}>
            <IsoCylinder x={x} y={y} r={0.26} h={0.55} color={TONES.sky} />
            <circle cx={hx} cy={hy} r={iso.unit * 0.2} fill={iso.ref('marble-sky')} stroke={INK} strokeWidth={1} />
          </g>
        )
      })}
    </g>
  )
}

function Instance({ y, presence, busy }: { y: number; presence: number; busy: boolean }) {
  const iso = useIso()
  const y0 = y - INSTANCE.d / 2
  if (presence <= 0.01) {
    return <IsoQuad face="top" x={INSTANCE.x} y={y0} z={PAD.h} w={INSTANCE.w} d={INSTANCE.d} fill="none" stroke="#3d5a85" strokeWidth={1} strokeDasharray="3 3" />
  }
  const h = INSTANCE.h * easeOut(presence)
  const [cx, cy] = iso.at(INSTANCE.x + INSTANCE.w / 2, y, PAD.h + h)
  const face = y0 + INSTANCE.d
  return (
    <g opacity={0.4 + 0.6 * presence}>
      {busy && <ellipse cx={cx} cy={cy} rx={17} ry={9} fill={TONES.amber} opacity={0.55} filter={iso.ref('glow')} />}
      <IsoSlab x={INSTANCE.x} y={y0} z={PAD.h} w={INSTANCE.w} d={INSTANCE.d} h={h} color={busy ? shade(TONES.amber, 0.25) : TONES.amber} grooves={2} />
      {h > 0.6 && [0.25, 0.5, 0.75].map((f) => {
        const [lx, ly] = iso.at(INSTANCE.x + INSTANCE.w * f, face, PAD.h + h - 0.28)
        return <ellipse key={f} cx={lx} cy={ly} rx={1.9} ry={1.5} fill={busy ? TONES.teal : '#5c4a12'} stroke={INK} strokeWidth={0.5} />
      })}
    </g>
  )
}

function Calendar({ s }: { s: State }) {
  const iso = useIso()
  const inset = 0.08
  return (
    <g>
      <IsoSlab {...CAL} color={TONES.lavender} grooves={1} />
      <IsoQuad face="top" x={CAL.x} y={CAL.y} z={CAL.h} w={CAL.w} d={HEADER_D} fill={shade(TONES.lavender, -0.3)} />
      {Array.from({ length: COLS }, (_, c) => {
        const [x1, y1] = iso.at(CAL.x + (c + 0.3) * CELL_W, CAL.y + HEADER_D / 2, CAL.h)
        const [x2, y2] = iso.at(CAL.x + (c + 0.7) * CELL_W, CAL.y + HEADER_D / 2, CAL.h)
        return <line key={c} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e6ecff" strokeWidth={2} strokeLinecap="round" opacity={c >= 5 ? 0.45 : 0.85} />
      })}
      {s.heat.map((h, cell) => {
        const x = CAL.x + (cell % COLS) * CELL_W + inset
        const y = CAL.y + HEADER_D + Math.floor(cell / COLS) * CELL_D + inset
        return (
          <g key={cell}>
            <IsoQuad face="top" x={x} y={y} z={CAL.h} w={CELL_W - inset * 2} d={CELL_D - inset * 2} fill="#27355f" stroke={INK} strokeWidth={0.5} strokeOpacity={0.6} />
            {h > 0 && <IsoQuad face="top" x={x} y={y} z={CAL.h} w={CELL_W - inset * 2} d={CELL_D - inset * 2} fill={TONES.teal} opacity={0.25 + 0.75 * h} />}
          </g>
        )
      })}
    </g>
  )
}

/** A ring where each booking lands, fading over half a second. */
function Landings({ s }: { s: State }) {
  const iso = useIso()
  const [rx, ry] = ellipseRadii(0.35, iso.unit)
  return (
    <g fill="none" stroke={TONES.teal} strokeWidth={1.5}>
      {s.live
        .filter(({ age }) => age >= LIFE)
        .map(({ b, age }) => {
          const k = clamp((age - LIFE) / 0.5)
          const [cx, cy] = iso.at(...cellCentre(b.cell))
          return <ellipse key={`${b.id}-${age > LOOP / 2}`} cx={cx} cy={cy} rx={rx * (1 + k)} ry={ry * (1 + k)} opacity={1 - k} />
        })}
    </g>
  )
}

/** A Grafana-style board: a live request graph on top, Loki log lines under it. */
function Dashboard({ t, env }: { t: number; env: number }) {
  const iso = useIso()
  const face = BOARD.y + BOARD.d
  const x0 = BOARD.x + 0.2
  const x1 = BOARD.x + BOARD.w - 0.2
  const N = 24
  const graph = Array.from({ length: N }, (_, i) => {
    const at = t - (N - 1 - i) * 0.25
    const r = rate(((at % LOOP) + LOOP) % LOOP)
    return iso.at(lerp(x0, x1, i / (N - 1)), face, 0.75 + 0.75 * (r / 8)).map((n) => n.toFixed(1)).join(',')
  }).join(' ')
  const tick = Math.floor(t * 3)
  return (
    <g>
      <IsoBox {...BOARD} color={TONES.slate} />
      <IsoQuad face="left" x={BOARD.x + 0.12} y={face} z={0.12} w={BOARD.w - 0.24} h={BOARD.h - 0.24} fill="#0b1a33" stroke={INK} strokeWidth={0.8} />
      <polyline points={graph} fill="none" stroke={TONES.teal} strokeWidth={1.6} strokeLinejoin="round" opacity={0.6 + 0.4 * env} />
      {[0.55, 0.4, 0.25].map((z, i) => {
        const len = 0.4 + 0.5 * hash(tick + i * 7)
        return <IsoQuad key={z} face="left" x={x0} y={face} z={z} w={(x1 - x0) * len} h={0.07} fill={i === 0 ? TONES.sky : '#5b7399'} opacity={0.85} />
      })}
    </g>
  )
}

function Readout({ s }: { s: State }) {
  const done = s.users >= 0.999
  const k = Math.min(199, Math.round(200 * easeOut(s.users)))
  return (
    <g opacity={s.readout}>
      <MonoLabel x={612} y={36} anchor="end">
        users this week
      </MonoLabel>
      <HandNote x={612} y={78} size={44} anchor="end" color={done ? TONES.teal : COUNT_INK}>
        {done ? '200k+' : k === 0 ? '0' : `${k}k`}
      </HandNote>
    </g>
  )
}
