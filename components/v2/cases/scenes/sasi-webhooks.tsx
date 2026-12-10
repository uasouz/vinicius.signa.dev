import { clamp, easeInOut, easeOut, lerp, ramp } from '../motion'
import { Callout, HandNote, MonoLabel } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { Marble, MarbleOnTrack, Route, Track } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'before', caption: 'About 1,400 tenants share one webhook endpoint.', ms: 2400 },
  { id: 'spike', caption: 'One tenant spikes and takes all the write capacity. The rest stall.', ms: 3000 },
  { id: 'build', caption: 'A webhook orchestrator builds every tenant its own lane.', ms: 3200 },
  { id: 'flow', caption: 'API Gateway, Lambda, SQS. A failed message waits in the DLQ.', ms: 1800 },
  { id: 'spike2', caption: 'The same spike now fills only its own queue.', ms: 3200 },
  { id: 'drain', caption: 'The queue drains. Every message is processed.', ms: 2600 },
  { id: 'reset', caption: 'Rewind.', ms: 1200 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']
const sec = (id: Step, edge: 'start' | 'end') => (TIMELINE.steps.find((s) => s.id === id)?.[edge] ?? 0) / 1000

const SIZE: Vec2 = [640, 420]
const UNIT = 22
const PLATE_SIZE = { w: 13.4, d: 9.6 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 122)

/* Five tenants stand in for the ~1,400. Messages roll along x; lanes sit side by side along y. */
const LANES = [2.2, 3.8, 5.4, 7.0, 8.6]
const SPIKER = 3
const FAILER = 0
const MID = 2
const TOWER = { x: 0.4, w: 1.1, d: 1.0 }
const TOWER_H = [1.5, 1.2, 1.7, 1.35, 1.25]
const OUT_X = TOWER.x + TOWER.w
const RAIL_X = 3.4
const STOP_X = RAIL_X - 0.3
const ENDPOINT = { x: 5.0, y: LANES[MID] - 0.8, w: 1.8, d: 1.6, h: 1.5 }
const ORCH = { x: 1.6, y: 0.05, w: 1.8, d: 0.95, h: 1.4 }
const GATE = { x: 4.15, w: 0.4, h: 0.95 }
const LAMBDA = { x: 5.8, w: 1.0, d: 0.7, h: 0.85 }
const QUEUE = { x: 7.25, w: 3.95, d: 0.72, h: 0.12 }
const Q_TAIL = QUEUE.x + 0.25
const Q_HEAD = QUEUE.x + QUEUE.w - 0.25
const CONSUMER = { x: 11.95, w: 0.8, d: 0.8, h: 0.8 }
const DLQ = { x: 10.3, w: 0.6, dy: -1.02, d: 0.5, h: 0.38 }
const MARBLE_Z = 0.3
const SPACING = 0.45

/*
 * A deterministic simulation, run once at module load. Tenants emit messages on
 * a fixed schedule; the spiking tenant adds a burst twice. Before the change one
 * endpoint takes a message every SHARED_SERVE_S, first come first served, so a
 * burst backs up every tenant. After it, each lane has its own queue and consumer.
 * Nothing is emitted across the loop seam, so the loop starts and ends empty.
 */
const LOOP = TIMELINE.total / 1000
const DT = 0.02
const SPEED = 4
const QUEUE_SPEED = 6
const BASE_PERIOD = 1.2
const SPIKE_RATE = 7
const SHARED_SERVE_S = 0.17
const SHARED_HOP_SPEED = 7
const LANE_SERVE_S = 0.22
const LANE_HOP_S = 0.3
const FLASH_S = 0.45
const DLQ_FLY_S = 0.7

type Mode = 'shared' | 'lane'
interface Msg {
  id: number
  tenant: number
  mode: Mode
  spike: boolean
  fail: boolean
  emit: number
  /** When it would reach the stop (shared) or the queue tail (lane), rolling freely. */
  reach: number
  /** When the endpoint or the lane's consumer takes it. */
  take: number
}

const hash = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453
  return s - Math.floor(s)
}

function schedule(): Omit<Msg, 'id' | 'take'>[] {
  const out: Omit<Msg, 'id' | 'take'>[] = []
  const travel = (mode: Mode) => ((mode === 'shared' ? STOP_X : Q_TAIL) - OUT_X) / SPEED
  const base = (mode: Mode, from: number, to: number) =>
    LANES.forEach((_, tenant) => {
      let n = 0
      for (let t = from + hash(tenant + 1) * BASE_PERIOD; t < to; t += BASE_PERIOD * (0.75 + 0.5 * hash(tenant * 31 + n++)))
        out.push({ tenant, mode, spike: false, fail: false, emit: t, reach: t + travel(mode) })
    })
  const burst = (mode: Mode, from: number, to: number) => {
    for (let t = from; t < to; t += 1 / SPIKE_RATE) out.push({ tenant: SPIKER, mode, spike: true, fail: false, emit: t, reach: t + travel(mode) })
  }
  base('shared', 0.1, sec('spike', 'end') - 0.4)
  burst('shared', sec('spike', 'start') + 0.2, sec('spike', 'end') - 0.4)
  base('lane', sec('build', 'end') - 1.0, sec('drain', 'start') - 0.4)
  burst('lane', sec('spike2', 'start'), sec('spike2', 'end') - 1.4)
  const failAt = sec('flow', 'start') - 1.1
  out.push({ tenant: FAILER, mode: 'lane', spike: false, fail: true, emit: failAt, reach: failAt + travel('lane') })
  return out.sort((a, b) => a.emit - b.emit)
}

function simulate() {
  const msgs: Msg[] = schedule().map((m, id) => ({ ...m, id, take: Infinity }))
  const sharedHop = (m: Msg) => (Math.abs(LANES[m.tenant] - LANES[MID]) + ENDPOINT.x - STOP_X + 0.3) / SHARED_HOP_SPEED
  let endpointFree = 0
  const laneFree = LANES.map(() => 0)
  const load: number[] = []
  let smooth = 0
  for (let k = 0; k * DT <= LOOP; k++) {
    const t = k * DT
    const waiting = msgs.filter((m) => m.mode === 'shared' && m.reach <= t && m.take > t)
    if (t >= endpointFree && waiting.length > 0) {
      waiting[0].take = t
      endpointFree = t + SHARED_SERVE_S
    }
    laneFree.forEach((free, lane) => {
      if (t < free) return
      const next = msgs.find((m) => m.mode === 'lane' && m.tenant === lane && m.reach <= t && m.take === Infinity)
      if (!next) return
      next.take = t
      laneFree[lane] = t + LANE_SERVE_S
    })
    smooth += (clamp(waiting.length / 9) - smooth) * (DT / 0.35)
    load.push(smooth)
  }
  return { msgs, load, sharedHop }
}

const SIM = simulate()

function laneBuild(p: number, lane: number, piece: number) {
  const start = 0.3 + lane * 0.07 + piece * 0.05
  return easeOut(ramp(p, start, start + 0.18))
}

/** Values every part of the scene reads, derived once per frame. */
function derive(frame: Frame<Step>) {
  const at = frame.at
  const t = frame.elapsed / 1000
  const build = at('build')
  const reset = at('reset')
  const sink = 1 - easeInOut(ramp(reset, 0, 0.5))
  const endpoint = build > 0 ? (reset > 0 ? easeOut(ramp(reset, 0.35, 1)) : 1 - easeInOut(ramp(build, 0, 0.3))) : 1
  const orch = easeOut(ramp(build, 0.08, 0.32)) * (1 - easeInOut(ramp(reset, 0.15, 0.6)))
  const pieces = LANES.map((_, lane) => [0, 1, 2, 3, 4].map((piece) => laneBuild(build, lane, piece) * sink))
  const lanesUp = easeInOut(ramp(build, 0.6, 1)) * sink
  const tick = Math.min(Math.round(t / DT), SIM.load.length - 1)
  const spiking = (from: number, to: number) => (t >= from && t < to ? 0.6 + 0.4 * Math.sin(t * 22) : 0)
  return {
    t,
    step: frame.step.id,
    endpoint,
    orch,
    pieces,
    lanesUp,
    build,
    load: SIM.load[tick] * endpoint,
    shared: t < sec('build', 'end'),
    pulse: Math.max(
      spiking(sec('spike', 'start') + 0.2, sec('spike', 'end') - 0.4),
      spiking(sec('spike2', 'start'), sec('spike2', 'end') - 1.4),
    ),
  }
}
type State = ReturnType<typeof derive>

export default function SasiWebhooksScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'spike2')
  const s = derive(frame)
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="WEBHOOK LANES" />
      {LANES.map((y, i) => (
        <Shadow key={y} x={TOWER.x} y={y - TOWER.d / 2} w={TOWER.w} d={TOWER.d} h={TOWER_H[i]} />
      ))}
      <Shadow {...ENDPOINT} h={ENDPOINT.h * s.endpoint} />
      <Shadow {...ORCH} h={ORCH.h * s.orch} />
      {LANES.map((y, i) => (
        <g key={y}>
          <Shadow x={LAMBDA.x} y={y - LAMBDA.d / 2} w={LAMBDA.w} d={LAMBDA.d} h={LAMBDA.h * s.pieces[i][1]} opacity={0.35} />
          <Shadow x={CONSUMER.x} y={y - CONSUMER.d / 2} w={CONSUMER.w} d={CONSUMER.d} h={CONSUMER.h * s.pieces[i][3]} opacity={0.35} />
        </g>
      ))}

      {LANES.map((y, i) => (
        <g key={y}>
          <Track route={[[OUT_X, y], [RAIL_X, y]]} />
          <Track route={[[RAIL_X, y], [CONSUMER.x + 0.2, y]]} opacity={s.pieces[i][0]} />
        </g>
      ))}
      <Track route={[[RAIL_X, LANES[0]], [RAIL_X, LANES[LANES.length - 1]]]} opacity={s.endpoint} />
      <Track route={[[RAIL_X, LANES[MID]], [ENDPOINT.x + 0.3, LANES[MID]]]} opacity={s.endpoint} />

      <Orchestrator s={s} />
      {LANES.map((_, lane) => (
        <g key={lane}>
          <Lane lane={lane} s={s} />
          {lane === MID && <SharedEndpoint s={s} />}
        </g>
      ))}
      <ProvisionBeams s={s} />

      <Readout s={s} />
      <Callout anchor={[TOWER.x + 0.2, LANES[2] + 0.5, TOWER_H[2]]} dx={-26} dy={-24} title="~1,400 tenants" sub="one tower each" ink="ice" />
      <Callout anchor={[ENDPOINT.x + 1.2, LANES[MID] - 0.4, ENDPOINT.h]} dx={40} dy={-64} title="shared endpoint" sub="one for everyone" ink="ice" opacity={ramp(s.endpoint, 0.6, 1)} />
      <Callout anchor={[ORCH.x + 0.3, ORCH.y + 0.25, ORCH.h]} dx={-24} dy={-26} title="webhook orchestrator" sub="one lane per tenant" opacity={ramp(s.orch, 0.6, 1)} />
      <Callout anchor={[GATE.x + 0.2, LANES[0] - 0.6, GATE.h + 0.2]} dx={20} dy={-80} title="API Gateway" ink="ice" opacity={ramp(s.pieces[0][0], 0.7, 1)} />
      <Callout anchor={[LAMBDA.x + 0.5, LANES[0] - LAMBDA.d / 2, LAMBDA.h]} dx={40} dy={-70} title="Lambda" ink="ice" opacity={ramp(s.pieces[0][1], 0.7, 1)} />
      <Callout anchor={[QUEUE.x + 2.2, LANES[0] - 0.2, QUEUE.h]} dx={30} dy={-86} title="SQS" sub="a queue per tenant" ink="ice" opacity={ramp(s.pieces[0][2], 0.7, 1)} />
      <Callout anchor={[DLQ.x + DLQ.w / 2, LANES[0] + DLQ.dy + DLQ.d / 2, DLQ.h]} dx={22} dy={-34} title="DLQ" sub="failed messages" ink="ice" opacity={ramp(s.pieces[0][4], 0.7, 1)} />
      <HandNote x={604} y={330} size={28} anchor="end" opacity={s.lanesUp}>
        × ~1,400
      </HandNote>
    </IsoScene>
  )
}

function mix(a: string, b: string, p: number) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (n: number, shift: number) => Math.round(lerp((pa >> shift) & 255, (pb >> shift) & 255, clamp(p)))
  return '#' + ((1 << 24) | (ch(0, 16) << 16) | (ch(0, 8) << 8) | ch(0, 0)).toString(16).slice(1)
}

/** One tenant's row: its tower, its stalled messages, and (after the change) its own lane. */
function Lane({ lane, s }: { lane: number; s: State }) {
  const y = LANES[lane]
  const [gate, lambda, queue, consumer, dlq] = s.pieces[lane]
  const mine = SIM.msgs.filter((m) => m.tenant === lane && m.emit <= s.t)
  const lanes = mine.filter((m) => m.mode === 'lane')
  const ahead = (m: Msg, key: 'emit' | 'reach') =>
    mine.reduce((rank, f) => {
      if (f.mode !== m.mode || f[key] >= m[key] || f.id === m.id) return rank
      if (f.take > s.t) return rank + 1
      return s.t - f.take < 0.25 ? rank + 1 - easeOut((s.t - f.take) / 0.25) : rank
    }, 0)
  const tone = (m: Msg) => (m.spike ? 'coral' : 'sky')
  const lastFlash = Math.max(0, ...lanes.filter((m) => !m.fail).map((m) => {
    const k = (s.t - m.take - LANE_HOP_S) / FLASH_S
    return k >= 0 && k < 1 ? 1 - k : 0
  }))
  const failed = lanes.find((m) => m.fail && s.t >= m.take + LANE_HOP_S)

  return (
    <g>
      <Tower lane={lane} pulse={lane === SPIKER ? s.pulse : 0} />
      {dlq > 0.01 && <DlqBin y={y} grow={dlq} />}
      {failed && s.t >= failed.take + LANE_HOP_S + DLQ_FLY_S && dlq > 0.01 && (
        <Marble at={[DLQ.x + DLQ.w / 2, y + DLQ.dy + DLQ.d / 2, DLQ.h + 0.12]} tone="coral" r={5.5} opacity={dlq} shadow={false} />
      )}
      {queue > 0.01 && <QueueSlab y={y} grow={queue} />}
      {gate > 0.01 && <IsoBox x={GATE.x} y={y - 0.6} w={GATE.w} d={0.2} h={GATE.h * gate} color={TONES.lavender} opacity={gate} />}

      {s.shared &&
        mine
          .filter((m) => m.mode === 'shared' && m.take > s.t)
          .map((m) => {
            const x = Math.min(OUT_X + (s.t - m.emit) * SPEED, STOP_X - ahead(m, 'emit') * SPACING)
            if (x < OUT_X + 0.05) return null
            return <Marble key={m.id} at={[x, y, MARBLE_Z]} tone={tone(m)} r={6} opacity={s.endpoint} />
          })}
      {lanes
        .filter((m) => s.t < m.reach)
        .map((m) => (
          <Marble key={m.id} at={[OUT_X + (s.t - m.emit) * SPEED, y, MARBLE_Z]} tone={tone(m)} r={6} />
        ))}

      {gate > 0.01 && <GateFront y={y} grow={gate} />}
      {lambda > 0.01 && <LambdaBox y={y} grow={lambda} />}

      {lanes
        .filter((m) => s.t >= m.reach && s.t < m.take)
        .map((m) => {
          const rank = ahead(m, 'reach')
          const x = Math.min(Q_TAIL + (s.t - m.reach) * QUEUE_SPEED, Q_HEAD - rank * SPACING)
          return <Marble key={m.id} at={[x, y, QUEUE.h + MARBLE_Z]} tone={tone(m)} r={6} />
        })}
      {lanes
        .filter((m) => s.t >= m.take && s.t < m.take + LANE_HOP_S)
        .map((m) => (
          <MarbleOnTrack key={m.id} route={[[Q_HEAD, y], [CONSUMER.x + 0.4, y]]} p={easeInOut((s.t - m.take) / LANE_HOP_S)} tone={tone(m)} z={QUEUE.h + MARBLE_Z} trail={0.08} />
        ))}
      {consumer > 0.01 && <Consumer y={y} grow={consumer} flash={lastFlash} />}
      {failed && s.t < failed.take + LANE_HOP_S + DLQ_FLY_S && <Marble at={dlqArc(y, (s.t - failed.take - LANE_HOP_S) / DLQ_FLY_S)} tone="coral" r={6} />}
    </g>
  )
}

function dlqArc(y: number, p: number): Vec3 {
  const q = easeInOut(clamp(p))
  const from: Vec3 = [CONSUMER.x + 0.2, y, CONSUMER.h + 0.2]
  const to: Vec3 = [DLQ.x + DLQ.w / 2, y + DLQ.dy + DLQ.d / 2, DLQ.h + 0.12]
  return [lerp(from[0], to[0], q), lerp(from[1], to[1], q), lerp(from[2], to[2], q) + 1.1 * Math.sin(Math.PI * q)]
}

function Tower({ lane, pulse }: { lane: number; pulse: number }) {
  const y = LANES[lane] - TOWER.d / 2
  const h = TOWER_H[lane]
  const face = y + TOWER.d
  const rows = Math.floor((h - 0.2) / 0.28)
  return (
    <g>
      <IsoBox x={TOWER.x} y={y} w={TOWER.w} d={TOWER.d} h={h} color={pulse > 0 ? mix(TONES.sky, TONES.coral, pulse) : TONES.sky} />
      {Array.from({ length: rows }, (_, r) => (
        <IsoQuad key={r} face="left" x={TOWER.x + 0.18} y={face} z={0.18 + r * 0.28} w={TOWER.w - 0.36} h={0.12} fill="#0b2545" opacity={0.75} />
      ))}
    </g>
  )
}

function SharedEndpoint({ s }: { s: State }) {
  const iso = useIso()
  if (s.endpoint <= 0.01) return null
  const h = ENDPOINT.h * s.endpoint
  const face = ENDPOINT.y + ENDPOINT.d
  const color = mix(TONES.lavender, TONES.coral, ramp(s.load, 0.15, 0.7))
  const [cx, cy] = iso.at(ENDPOINT.x + ENDPOINT.w / 2, ENDPOINT.y + ENDPOINT.d / 2, h)
  const gaugeH = (h - 0.4) * s.load
  return (
    <g opacity={clamp(s.endpoint * 2)}>
      {s.shared &&
        SIM.msgs
          .filter((m) => m.mode === 'shared' && s.t >= m.take && s.t < m.take + SIM.sharedHop(m))
          .map((m) => (
            <MarbleOnTrack key={m.id} route={sharedHop(m.tenant)} p={easeInOut((s.t - m.take) / SIM.sharedHop(m))} tone={m.spike ? 'coral' : 'sky'} z={MARBLE_Z} trail={0.04} />
          ))}
      {s.load > 0.5 && <ellipse cx={cx} cy={cy} rx={34} ry={18} fill={TONES.coral} opacity={0.45 * ramp(s.load, 0.5, 0.9)} filter={iso.ref('glow')} />}
      <IsoSlab {...ENDPOINT} h={h} color={color} grooves={2} />
      {h > 0.5 && (
        <>
          <IsoQuad face="left" x={ENDPOINT.x + 0.3} y={face} z={0.2} w={0.4} h={h - 0.4} fill="#0b2545" stroke={INK} strokeWidth={0.6} />
          {gaugeH > 0.02 && <IsoQuad face="left" x={ENDPOINT.x + 0.3} y={face} z={0.2} w={0.4} h={gaugeH} fill={s.load > 0.5 ? TONES.coral : TONES.teal} />}
        </>
      )}
    </g>
  )
}

const sharedHop = (tenant: number): Route => [[STOP_X, LANES[tenant]], [RAIL_X, LANES[tenant]], [RAIL_X, LANES[MID]], [ENDPOINT.x + 0.3, LANES[MID]]]

function Orchestrator({ s }: { s: State }) {
  const iso = useIso()
  if (s.orch <= 0.01) return null
  const h = ORCH.h * s.orch
  const busy = s.step === 'build' ? 1 - ramp(s.build, 0.85, 1) : 0
  const [cx, cy] = iso.at(ORCH.x + ORCH.w / 2, ORCH.y + ORCH.d / 2, h)
  const face = ORCH.y + ORCH.d
  return (
    <g opacity={clamp(s.orch * 2)}>
      {busy > 0 && <ellipse cx={cx} cy={cy} rx={40} ry={20} fill={TONES.amber} opacity={0.45 * busy} filter={iso.ref('glow')} />}
      <IsoBox {...ORCH} h={h} color={TONES.amber} />
      {h > 0.8 &&
        [0, 1, 2, 3].map((i) => (
          <IsoQuad key={i} face="left" x={ORCH.x + 0.3 + i * 0.34} y={face} z={0.35} w={0.22} h={h - 0.7} fill={shade(TONES.amber, -0.55)} opacity={0.8} />
        ))}
    </g>
  )
}

/** Dashed amber lines from the orchestrator to each lane while it provisions that lane. */
function ProvisionBeams({ s }: { s: State }) {
  const iso = useIso()
  if (s.step !== 'build' || s.orch < 0.9) return null
  const [ox, oy] = iso.at(ORCH.x + ORCH.w / 2, ORCH.y + ORCH.d, ORCH.h * 0.55)
  return (
    <g>
      {LANES.map((y, lane) => {
        const start = 0.3 + lane * 0.07
        const k = ramp(s.build, start - 0.02, start + 0.3)
        if (k <= 0 || k >= 1) return null
        const [tx, ty] = iso.at(LAMBDA.x + LAMBDA.w / 2, y, LAMBDA.h + 0.2)
        const reach = easeOut(ramp(k, 0, 0.4))
        return (
          <line
            key={y}
            x1={ox}
            y1={oy}
            x2={lerp(ox, tx, reach)}
            y2={lerp(oy, ty, reach)}
            stroke={TONES.amber}
            strokeWidth={1.6}
            strokeDasharray="4 3"
            opacity={Math.sin(Math.PI * k)}
          />
        )
      })}
    </g>
  )
}

function GateFront({ y, grow }: { y: number; grow: number }) {
  return (
    <g opacity={grow}>
      <IsoBox x={GATE.x} y={y + 0.4} w={GATE.w} d={0.2} h={GATE.h * grow} color={TONES.lavender} />
      <IsoBox x={GATE.x - 0.08} y={y - 0.62} z={GATE.h * grow} w={GATE.w + 0.16} d={1.24} h={0.2} color={TONES.lavender} />
    </g>
  )
}

/** The Lambda: a block with a λ drawn on its front face. */
function LambdaBox({ y, grow }: { y: number; grow: number }) {
  const iso = useIso()
  const h = LAMBDA.h * grow
  const face = y + LAMBDA.d / 2
  const x0 = LAMBDA.x + 0.3
  const z0 = 0.15
  const z1 = h - 0.15
  const p = (x: number, z: number) => iso.at(x, face, z).join(',')
  return (
    <g opacity={grow}>
      <IsoBox x={LAMBDA.x} y={y - LAMBDA.d / 2} w={LAMBDA.w} d={LAMBDA.d} h={h} color={TONES.lavender} />
      {grow > 0.6 && (
        <path
          d={`M${p(x0, z1)} L${p(x0 + 0.42, z0)} M${p(x0 + 0.2, (z0 + z1) / 2)} L${p(x0 - 0.02, z0)}`}
          fill="none"
          stroke={INK}
          strokeWidth={2}
          strokeLinecap="round"
          opacity={ramp(grow, 0.6, 1)}
        />
      )}
    </g>
  )
}

function QueueSlab({ y, grow }: { y: number; grow: number }) {
  const w = QUEUE.w * grow
  return (
    <g>
      <IsoSlab x={QUEUE.x} y={y - QUEUE.d / 2} w={w} d={QUEUE.d} h={QUEUE.h} color={TONES.slate} grooves={0} />
      <IsoQuad face="top" x={QUEUE.x + 0.08} y={y - QUEUE.d / 2 + 0.16} z={QUEUE.h} w={Math.max(w - 0.16, 0)} d={QUEUE.d - 0.32} fill="#1a2d4f" stroke={INK} strokeWidth={0.6} />
    </g>
  )
}

function DlqBin({ y, grow }: { y: number; grow: number }) {
  const by = y + DLQ.dy
  const h = DLQ.h * grow
  return (
    <g opacity={grow}>
      <IsoBox x={DLQ.x} y={by} w={DLQ.w} d={DLQ.d} h={h} color={TONES.slate} />
      <IsoQuad face="top" x={DLQ.x + 0.08} y={by + 0.08} z={h} w={DLQ.w - 0.16} d={DLQ.d - 0.16} fill="#0b1830" />
    </g>
  )
}

function Consumer({ y, grow, flash }: { y: number; grow: number; flash: number }) {
  const iso = useIso()
  const h = CONSUMER.h * grow
  const [cx, cy] = iso.at(CONSUMER.x + CONSUMER.w / 2, y, h)
  return (
    <g opacity={grow}>
      <IsoBox x={CONSUMER.x} y={y - CONSUMER.d / 2} w={CONSUMER.w} d={CONSUMER.d} h={h} color={flash > 0 ? mix(TONES.lavender, TONES.teal, flash) : TONES.lavender} />
      {flash > 0 && <ellipse cx={cx} cy={cy} rx={9 + 12 * (1 - flash)} ry={(9 + 12 * (1 - flash)) * 0.55} fill="none" stroke={TONES.teal} strokeWidth={1.5} opacity={flash} />}
    </g>
  )
}

function Readout({ s }: { s: State }) {
  const before = 1 - ramp(s.lanesUp, 0, 0.5)
  const after = ramp(s.lanesUp, 0.5, 1)
  return (
    <g>
      <MonoLabel x={28} y={30}>webhook pipelines</MonoLabel>
      {before > 0 && (
        <HandNote x={26} y={64} size={32} color={TONES.coral} opacity={before}>
          1 shared endpoint
        </HandNote>
      )}
      {after > 0 && (
        <HandNote x={26} y={64} size={32} color={TONES.teal} opacity={after}>
          1 lane per tenant
        </HandNote>
      )}
    </g>
  )
}

