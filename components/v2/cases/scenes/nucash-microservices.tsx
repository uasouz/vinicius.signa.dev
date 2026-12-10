import { ReactNode } from 'react'
import { clamp, easeInOut, easeOut, lerp, ramp, stagger } from '../motion'
import { Callout, HandNote, MonoLabel } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoQuad, Plate, Shadow } from '../iso/shapes'
import { MarbleOnTrack, Route, Track, alongRoute } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'queue', caption: 'Every change goes into one PHP monolith and waits.', ms: 4200 },
  { id: 'release', caption: 'One release ships them all together, about every 3 weeks.', ms: 1600 },
  { id: 'split', caption: 'Split the monolith into Node.js and Go services.', ms: 2600 },
  { id: 'flow', caption: 'Each service ships on its own, so changes flow straight through.', ms: 3800 },
  { id: 'settle', caption: '3 weeks → 12 days.', ms: 2400 },
  { id: 'reset', caption: 'Rewind.', ms: 1600 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']
const STEP_S = Object.fromEntries(TIMELINE.steps.map((s) => [s.id, { start: s.start / 1000, end: s.end / 1000 }])) as Record<
  Step,
  { start: number; end: number }
>

const SIZE: Vec2 = [640, 440]
const UNIT = 24
const PLATE_SIZE = { w: 14.4, d: 8.2 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 112)

interface Box {
  x: number
  y: number
  w: number
  d: number
  h: number
}

const TEAM: Box = { x: 0.6, y: 6.15, w: 1.6, d: 1.5, h: 1.2 }
const BUS_Y = 6.9
const MONO: Box = { x: 6, y: 2.2, w: 4.8, d: 3.6, h: 3.4 }
const MONO_DOOR: Vec2 = [MONO.x + MONO.w / 2, MONO.y + MONO.d]
const COLS = 3
const ROWS = 2
const SERVICE = { w: 1.5, d: 1.5, h: 1.6 }
/** Back services sit between the front ones, so each branch track has a clear lane. */
const SERVICE_AT: Vec2[][] = [
  [[5.3, 0.8], [8.7, 0.8], [12.1, 0.8]],
  [[3.6, 3.6], [7.0, 3.6], [10.4, 3.6]],
]

interface Piece {
  index: number
  from: Box
  to: Box
  /** Where a deploy enters: the middle of the service's front (+y) face. */
  door: Vec2
}
/** The monolith is cut into a 3×2 grid; each cell slides out to its own spot as a service. */
const PIECES: Piece[] = Array.from({ length: COLS * ROWS }, (_, index) => {
  const c = index % COLS
  const r = Math.floor(index / COLS)
  const w = MONO.w / COLS
  const d = MONO.d / ROWS
  const [x, y] = SERVICE_AT[r][c]
  return {
    index,
    from: { x: MONO.x + c * w, y: MONO.y + r * d, w, d, h: MONO.h },
    to: { x, y, ...SERVICE },
    door: [x + SERVICE.w / 2, y + SERVICE.d],
  }
})

const SOURCE: Vec2 = [TEAM.x + TEAM.w, BUS_Y]
const INBOUND: Route = [SOURCE, [MONO_DOOR[0], BUS_Y], MONO_DOOR]
const BUS_END = Math.max(...PIECES.map((p) => p.door[0]))
const BUS: Route = [[MONO_DOOR[0], BUS_Y], [BUS_END, BUS_Y]]
const routeTo = (p: Piece): Route => [SOURCE, [p.door[0], BUS_Y], p.door]

/* Before: five changes roll up to the monolith and wait in line for the release. */
const WAIT_EMIT = [0.3, 1.0, 1.7, 2.4, 3.1]
const WAIT_ROLL_S = 1.2
const INBOUND_LEN = MONO_DOOR[0] - SOURCE[0] + (BUS_Y - MONO_DOOR[1])
/** Route fraction of the i-th place in line; the head waits just outside the door. */
const waitAt = (i: number) => (INBOUND_LEN - 0.9 - i * 0.42) / INBOUND_LEN

/* After: a steady stream of deploys, each to one service, with no waiting. */
const DEPLOY_S = 0.75
const FLASH_S = 0.45
const SLOT_ORDER = [4, 0, 5, 2, 3, 1]
const DEPLOYS: Array<{ emit: number; piece: Piece }> = []
for (let t = STEP_S.flow.start + 0.2, k = 0; t < STEP_S.settle.end - 0.35; t += 0.34, k++) {
  DEPLOYS.push({ emit: t, piece: PIECES[SLOT_ORDER[k % SLOT_ORDER.length]] })
}

/** Values every part of the scene reads, derived once per frame. */
function derive(frame: Frame<Step>) {
  const at = frame.at
  const reset = at('reset')
  const split = at('split')
  return {
    t: frame.elapsed / 1000,
    step: frame.step.id,
    release: at('release'),
    crack: Math.sin(Math.PI * ramp(split, 0, 0.3)),
    /** 0 = one monolith, 1 = every service in place. */
    apart: reset > 0 ? 1 - easeInOut(ramp(reset, 0.25, 1)) : ramp(split, 0.2, 1),
    tracks: ramp(split, 0.7, 1) * (1 - ramp(reset, 0.2, 0.5)),
    after: easeInOut(ramp(at('flow'), 0, 0.3)) * (1 - easeInOut(ramp(reset, 0.4, 1))),
    monoLabel: 1 - ramp(split, 0, 0.3) + ramp(reset, 0.7, 1),
    serviceLabels: ramp(split, 0.75, 1) * (1 - ramp(reset, 0, 0.3)),
  }
}
type State = ReturnType<typeof derive>

/** A piece's box at a given apart amount; the pieces leave one after another. */
function pieceBox(p: Piece, apart: number): Box & { e: number } {
  const e = easeInOut(stagger(apart, p.index, PIECES.length, 0.55))
  const { from, to } = p
  return { x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e), w: lerp(from.w, to.w, e), d: lerp(from.d, to.d, e), h: lerp(from.h, to.h, e), e }
}

export default function NucashMicroservicesScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'settle')
  const s = derive(frame)
  const whole = s.apart === 0
  const boxes = PIECES.map((p) => pieceBox(p, s.apart))
  const flashes = PIECES.map((p) => {
    const hits = DEPLOYS.filter((d) => d.piece === p && s.t >= d.emit + DEPLOY_S && s.t < d.emit + DEPLOY_S + FLASH_S)
    return Math.max(0, ...hits.map((d) => 1 - (s.t - d.emit - DEPLOY_S) / FLASH_S))
  })

  // Painter's order: services and deploy marbles sorted back to front together.
  const solids: Array<{ depth: number; node: ReactNode }> = whole
    ? [{ depth: 0, node: <Monolith key="mono" s={s} /> }]
    : PIECES.map((p, i) => ({
        depth: boxes[i].x + boxes[i].w / 2 + boxes[i].y + boxes[i].d / 2,
        node: <Service key={`p${i}`} box={boxes[i]} flash={flashes[i]} />,
      }))
  const deploys = DEPLOYS.filter((d) => s.t >= d.emit && s.t < d.emit + DEPLOY_S).map((d) => {
    const p = easeInOut((s.t - d.emit) / DEPLOY_S)
    const [x, y] = alongRoute(routeTo(d.piece), p)
    // On the bus every marble is in front of every service.
    const depth = y > SERVICE_AT[1][0][1] + SERVICE.d ? Infinity : x + y
    return {
      depth,
      node: <MarbleOnTrack key={`d${d.emit}`} route={routeTo(d.piece)} p={p} tone="teal" trail={0.035} opacity={1 - ramp(p, 0.88, 1)} />,
    }
  })

  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="MONOLITH SPLIT" />
      <Shadow {...TEAM} />
      {whole ? <Shadow {...MONO} /> : boxes.map((b, i) => <Shadow key={i} {...b} />)}

      <Track route={INBOUND.slice(0, 2)} />
      <Track route={INBOUND.slice(1)} opacity={1 - s.tracks} />
      <Track route={BUS} opacity={s.tracks} />
      {PIECES.map((p) => (
        <Track key={p.index} route={[[p.door[0], BUS_Y], p.door]} opacity={s.tracks} />
      ))}

      <Team />
      {[...solids, ...deploys].sort((a, b) => a.depth - b.depth).map((item) => item.node)}
      <WaitingLine s={s} />

      <Readout s={s} />
      <Callout anchor={[TEAM.x + 0.8, TEAM.y, TEAM.h]} dx={-22} dy={-46} title="team" sub="every change" ink="ice" />
      <Callout anchor={[MONO.x + 2.4, MONO.y, MONO.h]} dx={34} dy={-36} title="PHP monolith" sub="ships all at once" opacity={clamp(s.monoLabel)} />
      <Callout anchor={[...centerTop(PIECES[1].to)]} dx={34} dy={-46} title="services" sub="node.js and go" opacity={s.serviceLabels} />
      <Callout anchor={[BUS_END, BUS_Y, 0.1]} dx={22} dy={40} title="own deploys" sub="one service at a time" ink="ice" opacity={s.serviceLabels} />
    </IsoScene>
  )
}

function centerTop(b: Box): Vec3 {
  return [b.x + b.w / 2, b.y + b.d / 2, b.h]
}

function Team() {
  const face = TEAM.y + TEAM.d
  return (
    <g>
      <IsoBox {...TEAM} color={TONES.sky} />
      <IsoQuad face="left" x={TEAM.x + 0.2} y={face} z={0.25} w={TEAM.w - 0.4} h={0.7} fill="#0b2545" stroke={INK} strokeWidth={0.8} />
      <IsoQuad face="left" x={TEAM.x + 0.35} y={face} z={0.62} w={0.7} h={0.12} fill={TONES.teal} opacity={0.8} />
    </g>
  )
}

/** Before the split: changes roll up to the monolith's door and wait in line; the release takes them all in. */
function WaitingLine({ s }: { s: State }) {
  if (s.step !== 'queue' && s.step !== 'release') return null
  return (
    <g>
      {WAIT_EMIT.map((emit, i) => {
        if (s.t < emit) return null
        const roll = easeOut(clamp((s.t - emit) / WAIT_ROLL_S))
        const go = easeInOut(stagger(ramp(s.release, 0, 0.6), i, WAIT_EMIT.length, 0.45))
        const p = lerp(roll * waitAt(i), 1, go)
        return <MarbleOnTrack key={i} route={INBOUND} p={p} tone="sky" trail={roll < 1 || (go > 0 && go < 1) ? 0.03 : 0} opacity={1 - ramp(go, 0.85, 1)} />
      })}
    </g>
  )
}

/** The monolith; seams glow where it will split, and it flashes when the release ships. */
function Monolith({ s }: { s: State }) {
  const iso = useIso()
  const flash = s.step === 'release' ? Math.sin(Math.PI * ramp(s.release, 0.6, 1)) : 0
  const { x, y, w, d, h } = MONO
  const cw = w / COLS
  const ry = y + d / ROWS
  const seams: Vec3[][] = [
    ...[1, 2].map((c): Vec3[] => [[x + c * cw, y, h], [x + c * cw, y + d, h], [x + c * cw, y + d, 0]]),
    [[x, ry, h], [x + w, ry, h], [x + w, ry, 0]],
  ]
  return (
    <g>
      <IsoBox {...MONO} color={flash > 0 ? shade(TONES.coral, 0.45 * flash) : TONES.coral} />
      <IsoQuad face="left" x={MONO_DOOR[0] - 0.35} y={MONO_DOOR[1]} z={0} w={0.7} h={0.55} fill={shade(TONES.coral, -0.7)} />
      {seams.map((pts, i) => (
        <path
          key={i}
          d={iso.path(pts)}
          fill="none"
          stroke={s.crack > 0 ? TONES.amber : shade(TONES.coral, -0.55)}
          strokeWidth={0.8 + 1.6 * s.crack}
          opacity={0.3 + 0.7 * s.crack}
        />
      ))}
    </g>
  )
}

function Service({ box, flash }: { box: Box & { e: number }; flash: number }) {
  const iso = useIso()
  const base = mix(TONES.coral, TONES.amber, box.e)
  const [cx, cy] = iso.at(...centerTop(box))
  const ring = 12 + 14 * (1 - flash)
  return (
    <g>
      {flash > 0 && <ellipse cx={cx} cy={cy} rx={20} ry={11} fill={TONES.amber} opacity={0.5 * flash} filter={iso.ref('glow')} />}
      <IsoBox {...box} color={flash > 0 ? shade(base, 0.45 * flash) : base} />
      <IsoQuad face="left" x={box.x + box.w / 2 - 0.25} y={box.y + box.d} z={0} w={0.5} h={0.4 * box.e} fill={shade(base, -0.7)} opacity={box.e} />
      {flash > 0 && <ellipse cx={cx} cy={cy} rx={ring} ry={ring * 0.55} fill="none" stroke={TONES.teal} strokeWidth={1.5} opacity={flash} />}
    </g>
  )
}

function Readout({ s }: { s: State }) {
  return (
    <g>
      <MonoLabel x={612} y={36} anchor="end">
        delivery cycle
      </MonoLabel>
      <HandNote x={614} y={78} size={44} anchor="end" color={TONES.coral} opacity={1 - s.after}>
        3 weeks
      </HandNote>
      <HandNote x={614} y={78} size={44} anchor="end" color={TONES.teal} opacity={s.after}>
        12 days
      </HandNote>
    </g>
  )
}

/** Linear blend of two hex colours. */
function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (shift: number) => Math.round(lerp((pa >> shift) & 255, (pb >> shift) & 255, t))
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)
}
