import { clamp, easeInOut, easeOut, lerp, ramp } from '../motion'
import { Callout, HandNote, MonoLabel } from '../iso/callout'
import { INK, TONES, Tone, shade } from '../iso/palette'
import { Vec2, Vec3, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoCylinder, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { Marble, MarbleOnTrack, Route, Track } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'assemble', caption: 'The backend sends UI schema, and each app builds its screen from it.', ms: 2400 },
  { id: 'collect', caption: 'The apps collect data and send it in real time.', ms: 2000 },
  { id: 'offline', caption: 'The connection drops. Each phone keeps collecting and stores it locally.', ms: 3000 },
  { id: 'sync', caption: 'Back online, every phone syncs its stack in one burst.', ms: 2000 },
  { id: 'route', caption: 'The backend routes each message to monitoring, data processing and webhooks.', ms: 3000 },
  { id: 'push', caption: 'Push notifications go back to the phones.', ms: 2200 },
  { id: 'reset', caption: 'Rewind.', ms: 1200 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']
const START = Object.fromEntries(TIMELINE.steps.map((s) => [s.id, s.start / 1000])) as Record<Step, number>

const SIZE: Vec2 = [640, 420]
const UNIT = 23
const PLATE_SIZE = { w: 13, d: 9 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 128)

const PHONE_Y = [1.6, 4.5, 7.4]
const PHONE = { x: 0.9, w: 0.32, d: 1.3, h: 2.1 }
const SCREEN_X = PHONE.x + PHONE.w
const STACK_X = 2.1
const STACK_DY = 0.25
const STACK_STEP = 0.5
const BACKEND = { x: 5.6, y: 3.5, w: 2.0, d: 2.0, h: 1.9 }
const BACKEND_TOP: Vec3 = [BACKEND.x + BACKEND.w / 2, BACKEND.y + BACKEND.d / 2, BACKEND.h + 0.15]
const RAIL_X = 8.9

interface Destination {
  name: 'monitoring' | 'processing' | 'webhooks'
  y: number
}
const DESTS: Destination[] = [
  { name: 'monitoring', y: 1.5 },
  { name: 'processing', y: 4.5 },
  { name: 'webhooks', y: 7.4 },
]
const DEST_X = 10.3
const destRoute = (d: number): Route => [[BACKEND.x + BACKEND.w - 0.3, BACKEND_TOP[1]], [RAIL_X, BACKEND_TOP[1]], [RAIL_X, DESTS[d].y], [DEST_X + 0.3, DESTS[d].y]]

/** Screen tiles each phone builds from the UI schema: header, card, button. */
const TILES: { z: number; h: number; tone: Tone }[] = [
  { z: 1.5, h: 0.3, tone: 'sky' },
  { z: 0.85, h: 0.5, tone: 'lavender' },
  { z: 0.35, h: 0.3, tone: 'teal' },
]

/*
 * Everything moves on a script built at module load from the step boundaries.
 * A message is either sent live along the link, or kept in the phone's local
 * stack while offline and synced later. All of it reaches a destination before
 * 'push', so the loop ends as empty as it starts.
 */
const TILE_FLY_S = 0.7
const LINK_FLY_S = 0.9
const STACK_DROP_S = 0.35
const ROUTE_S = 1.0
const PUSH_FLY_S = 0.8
const OFFLINE_PER_PHONE = 4

interface Msg {
  id: number
  phone: number
  born: number
  /** Kept locally: its place in the phone's stack. Null for a message sent live. */
  slot: number | null
  /** Leaves the phone (live) or the stack (synced) along the link. */
  leave: number
  arrive: number
  route: number
  dest: number
}

function script(): Msg[] {
  const msgs: Omit<Msg, 'id' | 'route' | 'dest'>[] = []
  PHONE_Y.forEach((_, phone) => {
    for (let k = 0; k < 2; k++) {
      const born = START.collect + 0.05 + phone * 0.15 + k * 0.5
      msgs.push({ phone, born, slot: null, leave: born + 0.15, arrive: born + 0.15 + LINK_FLY_S })
    }
    for (let k = 0; k < OFFLINE_PER_PHONE; k++) {
      const leave = START.sync + 0.2 + (OFFLINE_PER_PHONE - 1 - k) * 0.18 + phone * 0.1
      msgs.push({ phone, born: START.offline + 0.3 + phone * 0.15 + k * 0.6, slot: k, leave, arrive: leave + LINK_FLY_S })
    }
  })
  let synced = 0
  return msgs
    .sort((a, b) => a.arrive - b.arrive)
    .map((m, id) => ({
      ...m,
      id,
      dest: id % DESTS.length,
      route: m.slot === null ? m.arrive + 0.15 : START.route + 0.1 + synced++ * 0.15,
    }))
}
const MSGS = script()
const SYNCED = MSGS.filter((m) => m.slot !== null)

/** A point along the arc from a to b, lifted by `lift` at the middle. */
function arc(a: Vec3, b: Vec3, p: number, lift = 1.4): Vec3 {
  const q = clamp(p)
  return [lerp(a[0], b[0], q), lerp(a[1], b[1], q), lerp(a[2], b[2], q) + lift * Math.sin(Math.PI * q)]
}
const antenna = (phone: number): Vec3 => [PHONE.x + PHONE.w / 2, PHONE_Y[phone], PHONE.h + 0.2]
const screenAt = (phone: number, z: number): Vec3 => [SCREEN_X + 0.05, PHONE_Y[phone], z]
const stackAt = (phone: number, slot: number): Vec3 => [STACK_X, PHONE_Y[phone] + STACK_DY, 0.42 + slot * STACK_STEP]
/** Synced messages wait in a ring over the backend until it routes them. */
const poolAt = (rank: number): Vec3 => {
  const a = (rank / SYNCED.length) * Math.PI * 2
  return [BACKEND_TOP[0] + 0.75 * Math.cos(a), BACKEND_TOP[1] + 0.75 * Math.sin(a), BACKEND_TOP[2] + 0.35]
}

function derive(frame: Frame<Step>) {
  const at = frame.at
  const t = frame.elapsed / 1000
  const env = 1 - easeInOut(ramp(at('reset'), 0, 0.7))
  const broken = easeInOut(ramp(at('offline'), 0, 0.12)) * (1 - easeInOut(ramp(at('sync'), 0, 0.15)))
  const tiles = PHONE_Y.map((_, phone) => TILES.map((_, j) => ramp(t, tileStart(phone, j) + TILE_FLY_S, tileStart(phone, j) + TILE_FLY_S + 0.12) * env))
  const banner = PHONE_Y.map((_, phone) => ramp(t, pushStart(phone) + PUSH_FLY_S, pushStart(phone) + PUSH_FLY_S + 0.15) * env)
  return {
    t,
    step: frame.step.id,
    env,
    broken,
    tiles,
    banner,
    offlineNote: ramp(at('offline'), 0.15, 0.3) * (1 - ramp(at('sync'), 0.7, 1)),
    pushNote: ramp(at('push'), 0.1, 0.3) * env,
  }
}
type State = ReturnType<typeof derive>
const tileStart = (phone: number, j: number) => 0.2 + phone * 0.35 + j * 0.18
const pushStart = (phone: number) => START.push + 0.1 + phone * 0.15

export default function SasiAlertsScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'push')
  const s = derive(frame)
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="OFFLINE SYNC" />
      {PHONE_Y.map((y) => (
        <Shadow key={y} x={PHONE.x} y={y - PHONE.d / 2} w={PHONE.w} d={PHONE.d} h={PHONE.h} />
      ))}
      <Shadow {...BACKEND} />
      {DESTS.map((d) => (
        <Shadow key={d.name} x={DEST_X} y={d.y - 0.7} w={1.4} d={1.4} h={1.1} opacity={0.35} />
      ))}

      {DESTS.map((_, d) => (
        <Track key={d} route={destRoute(d)} />
      ))}
      <RoutedMarbles s={s} />

      {PHONE_Y.map((_, phone) => (
        <PhoneUnit key={phone} phone={phone} s={s} />
      ))}
      <Backend s={s} />
      {DESTS.map((d, i) => (
        <DestinationUnit key={d.name} d={i} s={s} />
      ))}

      {PHONE_Y.map((_, phone) => (
        <Link key={phone} phone={phone} broken={s.broken} />
      ))}
      <AirMarbles s={s} />

      <Readout />
      <Callout anchor={screenAt(1, 1.1)} dx={-34} dy={-30} title="UI schema" sub="backend-driven UI" ink="ice" opacity={ramp(s.tiles[1][0], 0, 1)} />
      <Callout anchor={[BACKEND.x + 1.6, BACKEND.y + 0.3, BACKEND.h]} dx={40} dy={-66} title="backend" sub="routes every message" />
      <Callout anchor={stackAt(0, 2)} dx={36} dy={-60} title="offline first" sub="stored on the phone" ink="ice" opacity={s.offlineNote} />
      <Callout anchor={screenAt(0, 1.5)} dx={50} dy={-48} title="push notifications" ink="ice" opacity={s.pushNote} />
      <Callout anchor={[DEST_X + 0.7, DESTS[0].y - 0.3, 1.2]} dx={26} dy={-40} title="monitoring" ink="ice" />
      <Callout anchor={[DEST_X + 1.4, DESTS[1].y, 0.6]} dx={30} dy={-6} title="data processing" ink="ice" />
      <Callout anchor={[DEST_X + 1.0, DESTS[2].y + 0.7, 0.3]} dx={30} dy={46} title="webhooks (per tenant)" ink="ice" />
    </IsoScene>
  )
}

/** One phone: its body, a screen built from schema tiles, a push banner, and its local stack. */
function PhoneUnit({ phone, s }: { phone: number; s: State }) {
  const y = PHONE_Y[phone] - PHONE.d / 2
  const stacked = MSGS.filter((m) => m.phone === phone && m.slot !== null && s.t >= m.born + STACK_DROP_S && s.t < m.leave)
  const ring = ramp(s.t, pushStart(phone) + PUSH_FLY_S, pushStart(phone) + PUSH_FLY_S + 0.7)
  const iso = useIso()
  const [rx, ry] = iso.at(SCREEN_X, PHONE_Y[phone], PHONE.h / 2)
  return (
    <g>
      <IsoBox x={PHONE.x} y={y} w={PHONE.w} d={PHONE.d} h={PHONE.h} color={TONES.sky} />
      <IsoQuad face="right" x={SCREEN_X} y={y + 0.1} z={0.15} d={PHONE.d - 0.2} h={PHONE.h - 0.3} fill="#0b2545" stroke={INK} strokeWidth={0.6} />
      {TILES.map((tile, j) =>
        s.tiles[phone][j] > 0 ? (
          <IsoQuad key={j} face="right" x={SCREEN_X} y={y + 0.2} z={tile.z} d={PHONE.d - 0.4} h={tile.h} fill={TONES[tile.tone]} opacity={0.85 * s.tiles[phone][j]} />
        ) : null,
      )}
      {s.banner[phone] > 0 && (
        <IsoQuad face="right" x={SCREEN_X} y={y + 0.15} z={PHONE.h - 0.42} d={PHONE.d - 0.3} h={0.2} fill={TONES.amber} opacity={s.banner[phone]} />
      )}
      {ring > 0 && ring < 1 && <ellipse cx={rx} cy={ry} rx={14 + 22 * ring} ry={(14 + 22 * ring) * 0.6} fill="none" stroke={TONES.amber} strokeWidth={1.6} opacity={1 - ring} />}
      <IsoCylinder x={STACK_X} y={PHONE_Y[phone] + STACK_DY} r={0.32} h={0.12} color={TONES.slate} opacity={0.4 + 0.6 * clamp(stacked.length)} />
      {stacked.map((m) => (
        <Marble key={m.id} at={stackAt(phone, m.slot ?? 0)} tone="sky" r={6} shadow={false} />
      ))}
    </g>
  )
}

function Backend({ s }: { s: State }) {
  const iso = useIso()
  const busy = backendBusy(s.t)
  const [cx, cy] = iso.at(...BACKEND_TOP)
  const face = BACKEND.y + BACKEND.d
  return (
    <g>
      {busy > 0 && <ellipse cx={cx} cy={cy} rx={44} ry={22} fill={TONES.amber} opacity={0.4 * busy} filter={iso.ref('glow')} />}
      <IsoSlab {...BACKEND} color={TONES.amber} grooves={3} />
      {[0, 1, 2, 3].map((i) => (
        <IsoQuad key={i} face="left" x={BACKEND.x + 0.3 + i * 0.4} y={face} z={0.3} w={0.22} h={BACKEND.h - 0.6} fill={shade(TONES.amber, -0.55)} opacity={0.75} />
      ))}
    </g>
  )
}

/** The backend glows while messages are arriving or leaving it. */
function backendBusy(t: number) {
  return MSGS.some((m) => t >= m.arrive - 0.1 && t < m.route + 0.3) ? 1 : 0
}

function DestinationUnit({ d, s }: { d: number; s: State }) {
  const iso = useIso()
  const y = DESTS[d].y - 0.7
  const hit = Math.max(0, ...MSGS.filter((m) => m.dest === d).map((m) => {
    const k = (s.t - m.route - ROUTE_S) / 0.5
    return k >= 0 && k < 1 ? 1 - k : 0
  }))
  const [cx, cy] = iso.at(DEST_X + 0.7, DESTS[d].y, 1.1)
  const glow = hit > 0 && <ellipse cx={cx} cy={cy} rx={10 + 14 * (1 - hit)} ry={(10 + 14 * (1 - hit)) * 0.55} fill="none" stroke={TONES.teal} strokeWidth={1.5} opacity={hit} />
  const color = hit > 0 ? shade(TONES.lavender, 0.4 * hit) : TONES.lavender
  if (DESTS[d].name === 'monitoring') {
    const face = y + 1.4
    const pts = [0.2, 0.55, 0.35, 0.75, 0.5].map((v, i) => iso.at(DEST_X + 0.2 + i * 0.25, face, 0.35 + v * 0.6).join(',')).join(' ')
    return (
      <g>
        <IsoBox x={DEST_X} y={y} w={1.4} d={1.4} h={1.2} color={color} />
        <IsoQuad face="left" x={DEST_X + 0.12} y={face} z={0.2} w={1.16} h={0.9} fill="#0b2545" stroke={INK} strokeWidth={0.6} />
        <polyline points={pts} fill="none" stroke={TONES.teal} strokeWidth={1.6} strokeLinejoin="round" />
        {glow}
      </g>
    )
  }
  if (DESTS[d].name === 'processing') {
    return (
      <g>
        <IsoSlab x={DEST_X} y={y} w={1.4} d={1.4} h={1.0} color={color} grooves={3} />
        {glow}
      </g>
    )
  }
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <IsoSlab key={i} x={DEST_X} y={y + i * 0.5} w={1.4} d={0.38} h={0.22} color={hit > 0 ? shade(TONES.slate, 0.4 * hit) : TONES.slate} grooves={0} />
      ))}
      {glow}
    </g>
  )
}

/** The phone's connection: a beam to the backend that breaks while offline. */
function Link({ phone, broken }: { phone: number; broken: number }) {
  const iso = useIso()
  const from = antenna(phone)
  const half = (a: number, b: number) =>
    iso.path(Array.from({ length: 13 }, (_, i) => arc(from, BACKEND_TOP, lerp(a, b, i / 12))))
  const gap = 0.09 * broken
  const [mx, my] = iso.at(...arc(from, BACKEND_TOP, 0.5))
  const color = broken > 0.5 ? TONES.coral : TONES.sky
  return (
    <g fill="none" strokeLinecap="round">
      <path d={half(0, 0.5 - gap)} stroke={color} strokeWidth={1.6} strokeDasharray={broken > 0 ? '5 4' : undefined} opacity={0.75 - 0.25 * broken} />
      <path d={half(0.5 + gap, 1)} stroke={color} strokeWidth={1.6} strokeDasharray={broken > 0 ? '5 4' : undefined} opacity={0.75 - 0.25 * broken} />
      {broken > 0 && (
        <path d={`M${mx - 4},${my - 4} L${mx + 4},${my + 4} M${mx + 4},${my - 4} L${mx - 4},${my + 4}`} stroke={TONES.coral} strokeWidth={2} opacity={broken} />
      )}
    </g>
  )
}

/** Schema tiles flying out, data flying in, offline data dropping to its stack, and push rings flying back. */
function AirMarbles({ s }: { s: State }) {
  const iso = useIso()
  const t = s.t
  const tiles = PHONE_Y.flatMap((_, phone) =>
    TILES.map((tile, j) => {
      const p = (t - tileStart(phone, j)) / TILE_FLY_S
      if (p <= 0 || p >= 1) return null
      const [x, y, z] = arc(BACKEND_TOP, screenAt(phone, tile.z + tile.h / 2), easeInOut(p), 1.6)
      return <IsoBox key={`${phone}-${j}`} x={x - 0.22} y={y - 0.22} z={z - 0.06} w={0.44} d={0.44} h={0.12} color={TONES[tile.tone]} />
    }),
  )
  const data = MSGS.map((m) => {
    if (t < m.born || t >= m.arrive) return null
    if (m.slot === null) {
      if (t < m.leave) return <Marble key={m.id} at={screenAt(m.phone, 0.9)} tone="sky" r={6} opacity={ramp(t, m.born, m.leave)} />
      const p = easeInOut((t - m.leave) / LINK_FLY_S)
      return <Marble key={m.id} at={arc(antenna(m.phone), BACKEND_TOP, p)} trail={[0.05, 0.1].map((d) => arc(antenna(m.phone), BACKEND_TOP, p - d))} tone="sky" r={6} />
    }
    const slot = m.slot
    if (t < m.born + STACK_DROP_S) {
      const p = easeOut((t - m.born) / STACK_DROP_S)
      const from = screenAt(m.phone, 0.9)
      const to = stackAt(m.phone, slot)
      return <Marble key={m.id} at={[lerp(from[0], to[0], p), lerp(from[1], to[1], p), lerp(from[2], to[2], p) + 0.4 * Math.sin(Math.PI * p)]} tone="sky" r={6} shadow={false} />
    }
    if (t < m.leave) return null
    const target = poolAt(SYNCED.indexOf(m))
    const p = easeInOut((t - m.leave) / LINK_FLY_S)
    const from = stackAt(m.phone, slot)
    return <Marble key={m.id} at={arc(from, target, p, 1.7)} trail={[0.05, 0.1].map((d) => arc(from, target, p - d, 1.7))} tone="sky" r={6} />
  })
  const pooled = SYNCED.filter((m) => t >= m.arrive && t < m.route).map((m) => (
    <Marble key={m.id} at={poolAt(SYNCED.indexOf(m))} tone="sky" r={5.5} shadow={false} />
  ))
  const push = PHONE_Y.map((_, phone) => {
    const p = (t - pushStart(phone)) / PUSH_FLY_S
    if (p <= 0 || p >= 1) return null
    const [x, y] = iso.at(...arc(BACKEND_TOP, antenna(phone), easeInOut(p)))
    return (
      <g key={phone}>
        <circle cx={x} cy={y} r={9} fill="none" stroke={TONES.amber} strokeWidth={2} />
        <circle cx={x} cy={y} r={4} fill={TONES.amber} />
      </g>
    )
  })
  return (
    <g>
      {tiles}
      {data}
      {pooled}
      {push}
    </g>
  )
}

/** Messages the backend routes along the ground to their destination. */
function RoutedMarbles({ s }: { s: State }) {
  return (
    <g>
      {MSGS.filter((m) => s.t >= m.route && s.t < m.route + ROUTE_S).map((m) => (
        <MarbleOnTrack key={m.id} route={destRoute(m.dest)} p={easeInOut((s.t - m.route) / ROUTE_S)} tone="teal" trail={0.04} />
      ))}
    </g>
  )
}

function Readout() {
  return (
    <g>
      <MonoLabel x={28} y={30}>users served</MonoLabel>
      <HandNote x={26} y={58} size={26} color={TONES.teal}>
        hundreds of thousands
      </HandNote>
      <HandNote x={26} y={84} size={26} color={TONES.teal}>
        to millions of users
      </HandNote>
    </g>
  )
}
