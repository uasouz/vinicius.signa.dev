import { clamp, easeInOut, easeOut, lerp, ramp } from '../motion'
import { Callout } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { Marble, MarbleOnTrack, Route, Track } from '../iso/track'
import { defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'calm', caption: 'A steady trickle of events. One worker is enough.', ms: 2500 },
  { id: 'surge', caption: 'Load rises and a backlog builds in the queue.', ms: 2800 },
  { id: 'scale', caption: 'Workers spawn to drain it.', ms: 2400 },
  { id: 'fan', caption: 'Deliveries fan out to every endpoint.', ms: 2800 },
  { id: 'ebb', caption: 'Load falls. Idle workers despawn.', ms: 3000 },
  { id: 'rest', caption: 'Back to one worker on duty.', ms: 2500 },
] as const)

/*
 * The motion comes from a small deterministic simulation, run once at module
 * load: events arrive at a rate that rises and falls over one loop, wait in the
 * queue, and an autoscaler spawns or retires workers from the backlog. It runs
 * for three loops and the scene shows the middle one, so the system is already
 * in its periodic state and loop end meets loop start.
 */
const LOOP_S = TIMELINE.total / 1000
const DT = 0.05
const SLOTS = 6
const ENDPOINTS = 5
const INBOUND_S = 0.7
const HOP_S = 0.35
const SERVICE_S = 0.55
const FLY_S = 0.8
const FLASH_S = 0.45
const SPAWN_S = 0.6

function rate(t: number) {
  const calm = 0.8
  const peak = 5.2
  if (t < 2.5) return calm
  if (t < 5.3) return lerp(calm, peak, easeInOut(ramp(t, 2.5, 5.3)))
  if (t < 9.5) return peak
  if (t < 12.5) return lerp(peak, calm, easeInOut(ramp(t, 9.5, 12.5)))
  return calm
}

interface SimEvent {
  id: number
  emit: number
  enq: number
  pick: number
  slot: number
  done: number
  endpoint: number
}

interface Sim {
  events: SimEvent[]
  /** presence[tick][slot] in 0..1: how far a worker has risen out of the plate. */
  presence: number[][]
  busy: boolean[][]
}

function simulate(): Sim {
  type Phase = 'off' | 'up' | 'on' | 'down'
  const workers = Array.from({ length: SLOTS }, (_, i) => ({ phase: (i === 0 ? 'on' : 'off') as Phase, since: -10, busyUntil: 0 }))
  const events: SimEvent[] = []
  const queue: SimEvent[] = []
  const presence: number[][] = []
  const busy: boolean[][] = []
  let acc = 0
  let threshold = 1
  let lastScale = -10
  let nextEnq = 0
  const ticks = Math.round((LOOP_S * 3) / DT)
  for (let k = 0; k <= ticks; k++) {
    const t = k * DT
    acc += rate(t % LOOP_S) * DT
    while (acc >= threshold) {
      acc -= threshold
      const id = events.length
      threshold = 0.6 + 0.8 * fract(Math.sin(id * 12.9898) * 43758.5453)
      events.push({ id, emit: t, enq: t + INBOUND_S, pick: Infinity, slot: 0, done: Infinity, endpoint: (id * 3) % ENDPOINTS })
    }
    while (nextEnq < events.length && events[nextEnq].enq <= t) queue.push(events[nextEnq++])

    workers.forEach((w) => {
      if (w.phase === 'up' && t - w.since >= SPAWN_S) w.phase = 'on'
      if (w.phase === 'down' && t - w.since >= SPAWN_S) w.phase = 'off'
    })
    workers.forEach((w, slot) => {
      if (w.phase !== 'on' || w.busyUntil > t || queue.length === 0) return
      const ev = queue.shift()!
      ev.pick = t
      ev.slot = slot
      ev.done = t + HOP_S + SERVICE_S
      w.busyUntil = ev.done
    })

    const active = workers.filter((w) => w.phase === 'up' || w.phase === 'on').length
    if (queue.length > active * 1.5 && active < SLOTS && t - lastScale > 0.35) {
      const w = workers.find((x) => x.phase === 'off')
      if (w) {
        w.phase = 'up'
        w.since = t
        lastScale = t
      }
    } else if (queue.length === 0 && active > 1 && t - lastScale > 0.6) {
      const idle = [...workers].reverse().find((w) => w.phase === 'on' && t - w.busyUntil > 1.2)
      if (idle) {
        idle.phase = 'down'
        idle.since = t
        lastScale = t
      }
    }

    presence.push(
      workers.map((w) =>
        w.phase === 'on' ? 1 : w.phase === 'up' ? clamp((t - w.since) / SPAWN_S) : w.phase === 'down' ? 1 - clamp((t - w.since) / SPAWN_S) : 0,
      ),
    )
    busy.push(workers.map((w) => w.busyUntil > t))
  }
  return { events, presence, busy }
}

function fract(n: number) {
  return n - Math.floor(n)
}

const SIM = simulate()

const SIZE: Vec2 = [640, 430]
const UNIT = 24
const PLATE_SIZE = { w: 15, d: 8.4 }
// Shifted left of centre: the right side carries the workers and endpoints callouts.
const CENTRED = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 118)
const ORIGIN: Vec2 = [CENTRED[0] - 26, CENTRED[1]]

const PRODUCER = { x: 0.6, y: 3.4, w: 1.6, d: 1.6, h: 1.5 }
const QUEUE = { x: 3.2, y: 3.7, w: 4.4, d: 1.0, h: 0.35 }
const QUEUE_Y = QUEUE.y + QUEUE.d / 2
const QUEUE_HEAD = QUEUE.x + QUEUE.w - 0.3
const QUEUE_TAIL = QUEUE.x + 0.25
const SPACING = 0.36
const CAPACITY = Math.floor((QUEUE_HEAD - QUEUE_TAIL) / SPACING) + 1
const ROLL_SPEED = 7
const MARBLE_ON_QUEUE = QUEUE.h + 0.28
const INBOUND: Route = [[PRODUCER.x + PRODUCER.w, QUEUE_Y], [QUEUE_TAIL, QUEUE_Y]]
const RAIL_X = 8.2
const WORKER = { x: 8.8, w: 1.0, d: 0.9, h: 1.25 }
const SLOT_Y = [1.1, 2.3, 3.5, 4.7, 5.9, 7.1]
const RAIL: Route = [[RAIL_X, SLOT_Y[0]], [RAIL_X, SLOT_Y[SLOTS - 1]]]
const ENDPOINT = { x: 13.1, w: 0.9, d: 0.9, h: 0.8 }
const ENDPOINT_Y = [1.2, 2.7, 4.2, 5.7, 7.2]

const hopRoute = (slot: number): Route => [[QUEUE_HEAD, QUEUE_Y], [RAIL_X, QUEUE_Y], [RAIL_X, SLOT_Y[slot]], [WORKER.x + WORKER.w / 2, SLOT_Y[slot]]]

export default function SasiWebhooksScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'fan')
  // Show the middle simulated loop, so the system is already in its periodic state.
  const t = LOOP_S + frame.elapsed / 1000
  const tick = Math.min(Math.round(t / DT), SIM.presence.length - 1)
  const presence = SIM.presence[tick]
  const busy = SIM.busy[tick]
  const live = SIM.events.filter((e) => e.emit <= t && e.done + FLY_S + FLASH_S >= t)
  const waiting = live.filter((e) => e.enq <= t && e.pick > t)
  const flashes = ENDPOINT_Y.map((_, i) =>
    Math.max(0, ...live.filter((e) => e.endpoint === i && t >= e.done + FLY_S).map((e) => 1 - (t - e.done - FLY_S) / FLASH_S)),
  )

  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="WEBHOOK FAN-OUT" />
      <Shadow {...PRODUCER} />
      <Shadow {...QUEUE} />
      {SLOT_Y.map((y, i) => (
        <Shadow key={i} x={WORKER.x} y={y - WORKER.d / 2} w={WORKER.w} d={WORKER.d} h={WORKER.h * easeOut(presence[i])} />
      ))}
      {ENDPOINT_Y.map((y) => (
        <Shadow key={y} x={ENDPOINT.x} y={y - ENDPOINT.d / 2} w={ENDPOINT.w} d={ENDPOINT.d} h={ENDPOINT.h} />
      ))}

      <Track route={INBOUND} />
      <Track route={RAIL} />
      {SLOT_Y.map((y, i) => (
        <Track key={y} route={[[RAIL_X, y], [WORKER.x, y]]} opacity={0.35 + 0.65 * presence[i]} />
      ))}

      <IsoBox {...PRODUCER} color={TONES.sky} />
      <ProducerPorts />
      <IsoSlab {...QUEUE} color={TONES.slate} grooves={1} />
      <IsoQuad face="top" x={QUEUE.x + 0.1} y={QUEUE.y + 0.25} z={QUEUE.h} w={QUEUE.w - 0.2} d={QUEUE.d - 0.5} fill="#1a2d4f" stroke={INK} strokeWidth={0.6} />

      {live
        .filter((e) => t < e.enq)
        .map((e) => (
          <MarbleOnTrack key={e.id} route={INBOUND} p={easeInOut((t - e.emit) / INBOUND_S)} tone="sky" trail={0.08} />
        ))}
      {waiting.map((e) => (
        <QueuedMarble key={e.id} e={e} t={t} live={live} />
      ))}
      {live
        .filter((e) => t >= e.pick && t < e.pick + HOP_S)
        .map((e) => (
          <MarbleOnTrack key={e.id} route={hopRoute(e.slot)} p={easeInOut((t - e.pick) / HOP_S)} tone="sky" trail={0.03} />
        ))}

      {SLOT_Y.map((y, i) => (
        <Worker key={y} y={y} presence={presence[i]} busy={busy[i]} />
      ))}
      {ENDPOINT_Y.map((y, i) => (
        <Endpoint key={y} y={y} flash={flashes[i]} />
      ))}
      {live
        .filter((e) => t >= e.done && t < e.done + FLY_S)
        .map((e) => (
          <Marble key={e.id} at={deliveryAt(e, (t - e.done) / FLY_S)} trail={[0.06, 0.12, 0.18].map((d) => deliveryAt(e, (t - e.done) / FLY_S - d))} tone="teal" />
        ))}

      <Callout anchor={[PRODUCER.x + 0.8, PRODUCER.y, PRODUCER.h]} dx={-20} dy={-54} title="events" sub="from the platform" ink="ice" />
      <Callout anchor={[QUEUE.x + 1.4, QUEUE.y, QUEUE.h]} dx={24} dy={-70} title="queue" sub="backlog builds here" ink="ice" />
      <Callout anchor={[WORKER.x + 0.5, SLOT_Y[0] - 0.45, WORKER.h]} dx={34} dy={-40} title="workers" sub="spawn with load" />
      <Callout anchor={[ENDPOINT.x + ENDPOINT.w / 2, ENDPOINT_Y[0], ENDPOINT.h]} dx={22} dy={-44} title="endpoints" sub="receivers" ink="ice" />
    </IsoScene>
  )
}

/** A waiting event rolls down the queue to its place; places close up smoothly as the head leaves. */
function QueuedMarble({ e, t, live }: { e: SimEvent; t: number; live: SimEvent[] }) {
  let rank = 0
  for (const f of live) {
    if (f.enq >= e.enq || f.id === e.id) continue
    if (f.pick > t) rank += 1
    else if (t - f.pick < 0.3) rank += 1 - easeOut((t - f.pick) / 0.3)
  }
  if (rank >= CAPACITY) return null
  const target = QUEUE_HEAD - rank * SPACING
  const x = Math.min(target, QUEUE_TAIL + (t - e.enq) * ROLL_SPEED)
  return <Marble at={[x, QUEUE_Y, MARBLE_ON_QUEUE]} tone="sky" r={6.5} />
}

function deliveryAt(e: SimEvent, p: number): Vec3 {
  const q = clamp(p)
  const x = lerp(WORKER.x + WORKER.w / 2, ENDPOINT.x + ENDPOINT.w / 2, q)
  const y = lerp(SLOT_Y[e.slot], ENDPOINT_Y[e.endpoint], q)
  const z = lerp(WORKER.h + 0.3, ENDPOINT.h + 0.3, q) + 2.0 * Math.sin(Math.PI * q)
  return [x, y, z]
}

function Worker({ y, presence, busy }: { y: number; presence: number; busy: boolean }) {
  const iso = useIso()
  if (presence <= 0.01) {
    return <IsoQuad face="top" x={WORKER.x} y={y - WORKER.d / 2} z={0} w={WORKER.w} d={WORKER.d} fill="none" stroke="#3d5a85" strokeWidth={1} strokeDasharray="3 3" />
  }
  const h = WORKER.h * easeOut(presence)
  const [cx, cy] = iso.at(WORKER.x + WORKER.w / 2, y, h)
  return (
    <g>
      {busy && <ellipse cx={cx} cy={cy} rx={16} ry={9} fill={TONES.amber} opacity={0.5} filter={iso.ref('glow')} />}
      <IsoBox x={WORKER.x} y={y - WORKER.d / 2} w={WORKER.w} d={WORKER.d} h={h} color={busy ? shade(TONES.amber, 0.25) : TONES.amber} opacity={0.4 + 0.6 * presence} />
    </g>
  )
}

function Endpoint({ y, flash }: { y: number; flash: number }) {
  const iso = useIso()
  const [cx, cy] = iso.at(ENDPOINT.x + ENDPOINT.w / 2, y, ENDPOINT.h)
  return (
    <g>
      <IsoBox x={ENDPOINT.x} y={y - ENDPOINT.d / 2} w={ENDPOINT.w} d={ENDPOINT.d} h={ENDPOINT.h} color={flash > 0 ? shade(TONES.lavender, 0.5 * flash) : TONES.lavender} />
      {flash > 0 && <ellipse cx={cx} cy={cy} rx={10 + 14 * (1 - flash)} ry={(10 + 14 * (1 - flash)) * 0.55} fill="none" stroke={TONES.teal} strokeWidth={1.5} opacity={flash} />}
    </g>
  )
}

/** Two small vents on the producer's face, so it reads as a source rather than a crate. */
function ProducerPorts() {
  const face = PRODUCER.y + PRODUCER.d
  return (
    <g>
      {[0.45, 0.85].map((z) => (
        <IsoQuad key={z} face="left" x={PRODUCER.x + 0.3} y={face} z={z} w={1.0} h={0.16} fill="#0b2545" />
      ))}
    </g>
  )
}
