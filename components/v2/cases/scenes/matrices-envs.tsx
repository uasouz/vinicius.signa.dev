import { clamp, easeInOut, easeOut, lerp, pointAlong, ramp, stagger } from '../motion'
import { Callout } from '../iso/callout'
import { TONES, shade } from '../iso/palette'
import { Vec2, Vec3, ellipseRadii, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoCylinder, IsoQuad, Plate, Shadow } from '../iso/shapes'
import { Marble, MarbleOnTrack, Route, Track } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'run', caption: 'Each agent works through its tasks inside its own sandbox.', ms: 3800 },
  { id: 'contain', caption: 'A bad action hits the glass and stays inside.', ms: 1700 },
  { id: 'report', caption: 'Results roll back to the training core.', ms: 2400 },
  { id: 'train', caption: 'The core trains on every run at once.', ms: 2000 },
  { id: 'sync', caption: 'The updated model goes back to every sandbox.', ms: 1900 },
  { id: 'reset', caption: 'Fresh sandboxes for the next round.', ms: 1400 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']

const SIZE: Vec2 = [640, 430]
const UNIT = 27
const PLATE_SIZE = { w: 14, d: 8 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 112)

const GLASS = '#bfe6ff'
const BOX = { w: 2.4, d: 2.2, h: 1.45 }
const COLS = [0.6, 3.6, 6.6]
const ROWS = [0.5, 5.0]
const SPINE_Y = 3.85
const CORE = { x: 11.6, y: SPINE_Y, r: 1.35, h: 2.5 }
const CORE_IN = CORE.x - CORE.r - 0.1

interface Sandbox {
  i: number
  x: number
  y: number
  /** World x of the sandbox centre, where its stub track meets the spine. */
  cx: number
  /** Where the result leaves the glass: the face toward the spine. */
  door: number
  /** Pads in visiting order, in world coordinates; the agent starts on the first. */
  pads: Vec2[]
}

/** Pad layouts, relative to a sandbox corner. Each sandbox gets a different course. */
const COURSES: Vec2[][] = [
  [[0.5, 0.5], [1.9, 0.55], [1.85, 1.65], [0.6, 1.6]],
  [[0.55, 1.65], [0.5, 0.5], [1.9, 0.6], [1.8, 1.7]],
  [[1.9, 0.5], [0.6, 0.6], [0.65, 1.7], [1.85, 1.6]],
]

const SANDBOXES: Sandbox[] = ROWS.flatMap((y, r) =>
  COLS.map((x, c) => {
    const i = r * COLS.length + c
    return {
      i,
      x,
      y,
      cx: x + BOX.w / 2,
      door: r === 0 ? y + BOX.d : y,
      pads: COURSES[(c + r) % COURSES.length].map(([px, py]) => [x + px, y + py] as Vec2),
    }
  }),
)
const BACK_ROW = SANDBOXES.filter((b) => b.y === ROWS[0])
const FRONT_ROW = SANDBOXES.filter((b) => b.y === ROWS[1])
/** The sandbox whose agent misbehaves during 'contain'. */
const ROGUE = 4
const resultRoute = (b: Sandbox): Route => [[b.cx, b.door], [b.cx, SPINE_Y], [CORE_IN, SPINE_Y]]

function derive(frame: Frame<Step>) {
  const at = frame.at
  const step = frame.step.id
  return {
    step,
    elapsed: frame.elapsed,
    run: at('run'),
    contain: at('contain'),
    report: at('report'),
    train: at('train'),
    sync: at('sync'),
    reset: easeInOut(at('reset')),
  }
}
type State = ReturnType<typeof derive>

/** How far along its course an agent is, 0..1 over the pads; the reset walks it back to the start. */
function course(s: State, b: Sandbox) {
  if (s.step === 'reset') return 1 - s.reset
  return easeInOut(stagger(s.run, b.i, SANDBOXES.length, 0.7))
}

function agentAt(s: State, b: Sandbox): Vec3 {
  const { x, y } = pointAlong(b.pads.map(([px, py]) => ({ x: px, y: py })), course(s, b))
  if (b.i !== ROGUE || s.step !== 'contain') return [x, y, 0.36]
  // Dart at the front glass, bounce, and settle back.
  const out = s.contain < 0.4 ? easeOut(s.contain / 0.4) : 1 - easeInOut(ramp(s.contain, 0.4, 1))
  return [x, lerp(y, b.y + BOX.d - 0.25, out), 0.36]
}

export default function MatricesEnvsScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'sync')
  const s = derive(frame)
  const rogue = SANDBOXES[ROGUE]
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="SANDBOXES" />
      {SANDBOXES.map((b) => (
        <Shadow key={b.i} x={b.x} y={b.y} w={BOX.w} d={BOX.d} h={BOX.h} opacity={0.22} />
      ))}
      <Shadow x={CORE.x - CORE.r} y={CORE.y - CORE.r} w={CORE.r * 2} d={CORE.r * 2} h={CORE.h} />

      <Track route={[[COLS[0] + BOX.w / 2, SPINE_Y], [CORE_IN, SPINE_Y]]} />
      {SANDBOXES.map((b) => (
        <Track key={b.i} route={[[b.cx, b.door], [b.cx, SPINE_Y]]} />
      ))}

      {BACK_ROW.map((b) => (
        <SandboxView key={b.i} b={b} s={s} />
      ))}
      <Results s={s} />
      <CoreRing s={s} half="back" />
      {FRONT_ROW.map((b) => (
        <SandboxView key={b.i} b={b} s={s} />
      ))}
      <Core s={s} />
      <CoreRing s={s} half="front" />
      <Updates s={s} />

      <Callout anchor={[COLS[0] + 0.4, ROWS[0], BOX.h]} dx={-22} dy={-40} title="sandboxes" sub="one run each" ink="ice" />
      <Callout anchor={agentAt(s, SANDBOXES[1])} dx={24} dy={-78} title="agent" sub="works the tasks" ink="ice" />
      <Callout anchor={[CORE.x + 0.9, CORE.y - 0.9, CORE.h]} dx={22} dy={-56} title="training core" sub="learns from runs" />
      <Callout
        anchor={[rogue.x + BOX.w - 0.1, rogue.y + BOX.d, 0.9]}
        dx={90}
        dy={80}
        title="contained"
        sub="stays in its box"
        opacity={s.step === 'contain' ? ramp(s.contain, 0.3, 0.45) : s.step === 'report' ? 1 - ramp(s.report, 0, 0.25) : 0}
      />
    </IsoScene>
  )
}

/** One glass sandbox: back walls and floor, then its pads and agent, then the front glass. */
function SandboxView({ b, s }: { b: Sandbox; s: State }) {
  const iso = useIso()
  const p = course(s, b)
  const steps = b.pads.length - 1
  const agent = agentAt(s, b)
  const hit = b.i === ROGUE && s.step === 'contain' && s.contain >= 0.4 ? 1 - ramp(s.contain, 0.4, 0.85) : 0
  const synced = s.step === 'sync' ? ramp(s.sync, 0.55 + b.i * 0.04, 0.75 + b.i * 0.04) : 0
  const flash = synced > 0 && synced < 1 ? 1 - synced : 0
  const { x, y } = b
  const { w, d, h } = BOX
  const [tx, ty] = iso.at(b.cx, y + d / 2, h)
  return (
    <g>
      {/* Back walls and floor. */}
      <IsoQuad face="top" x={x} y={y} z={0.01} w={w} d={d} fill="#0e2240" stroke={GLASS} strokeOpacity={0.35} strokeWidth={0.8} />
      <IsoQuad face="left" x={x} y={y} z={0} w={w} h={h} fill={TONES.sky} fillOpacity={0.05} stroke={GLASS} strokeOpacity={0.3} strokeWidth={0.8} />
      <IsoQuad face="right" x={x} y={y} z={0} d={d} h={h} fill={TONES.sky} fillOpacity={0.04} stroke={GLASS} strokeOpacity={0.3} strokeWidth={0.8} />

      {b.pads.map(([px, py], k) => {
        const lit = k > 0 && p >= k / steps - 0.001
        return (
          <IsoBox key={k} x={px - 0.24} y={py - 0.24} w={0.48} d={0.48} h={0.08} color={lit ? TONES.teal : k === 0 ? TONES.lavender : TONES.slate} />
        )
      })}
      <path
        d={iso.path(b.pads.map(([px, py]) => [px, py, 0.09] as Vec3))}
        fill="none"
        stroke={GLASS}
        strokeOpacity={0.35}
        strokeWidth={1}
        strokeDasharray="2 4"
      />
      <Marble at={agent} tone="lavender" r={6} />

      {/* Front glass: left (+y) and right (+x) faces, then the lid. */}
      <IsoQuad
        face="left"
        x={x}
        y={y + d}
        z={0}
        w={w}
        h={h}
        fill={hit > 0 ? TONES.coral : TONES.sky}
        fillOpacity={hit > 0 ? 0.08 + 0.4 * hit : 0.09}
        stroke={hit > 0 ? TONES.coral : GLASS}
        strokeOpacity={0.7}
        strokeWidth={hit > 0 ? 1.6 : 1}
      />
      <IsoQuad face="right" x={x + w} y={y} z={0} d={d} h={h} fill={TONES.sky} fillOpacity={0.13} stroke={GLASS} strokeOpacity={0.7} strokeWidth={1} />
      <IsoQuad
        face="top"
        x={x}
        y={y}
        z={h}
        w={w}
        d={d}
        fill={flash > 0 ? TONES.lavender : TONES.sky}
        fillOpacity={0.06 + 0.35 * flash}
        stroke={GLASS}
        strokeOpacity={0.75}
        strokeWidth={1}
      />
      {/* A glint across the front glass. */}
      <path d={iso.path([[x + 0.3, y + d, 0.35], [x + 0.85, y + d, h - 0.2]])} stroke="#ffffff" strokeOpacity={0.28} strokeWidth={2} strokeLinecap="round" />
      <path d={iso.path([[x + 0.65, y + d, 0.3], [x + 0.95, y + d, 0.8]])} stroke="#ffffff" strokeOpacity={0.2} strokeWidth={1.2} strokeLinecap="round" />
      {flash > 0 && <ellipse cx={tx} cy={ty} rx={30 * (1 - flash) + 8} ry={(30 * (1 - flash) + 8) * 0.55} fill="none" stroke={TONES.lavender} strokeWidth={1.5} opacity={flash} />}
    </g>
  )
}

/** Each sandbox's result rolls out of its door, down the spine, and into the core. */
function Results({ s }: { s: State }) {
  if (s.step !== 'report') return null
  return (
    <g>
      {SANDBOXES.map((b) => {
        const p = stagger(s.report, b.i, SANDBOXES.length, 0.55)
        if (p <= 0 || p >= 1) return null
        return <MarbleOnTrack key={b.i} route={resultRoute(b)} p={easeInOut(p)} tone="teal" trail={0.025} />
      })}
    </g>
  )
}

function Core({ s }: { s: State }) {
  const iso = useIso()
  const [cx, cy] = iso.at(CORE.x, CORE.y, CORE.h)
  const [rx, ry] = ellipseRadii(CORE.r * 0.6, iso.unit)
  // The core warms as results arrive, glows hardest while it trains, and cools during the sync.
  const intake = s.step === 'report' ? ramp(s.report, 0.3, 1) * 0.4 : 0
  const glow = s.step === 'train' ? 0.4 + 0.6 * Math.sin(Math.PI * s.train) : s.step === 'sync' ? 0.4 * (1 - s.sync) : intake
  return (
    <g>
      {glow > 0 && <ellipse cx={cx} cy={cy} rx={56} ry={30} fill={TONES.amber} opacity={0.4 * glow} filter={iso.ref('glow')} />}
      <IsoCylinder {...CORE} color={TONES.amber} />
      {[0.8, 1.6].map((z) => {
        const [bx, by] = iso.at(CORE.x, CORE.y, z)
        const [orx, ory] = ellipseRadii(CORE.r, iso.unit)
        return <path key={z} d={`M${bx - orx},${by} A${orx},${ory} 0 0 0 ${bx + orx},${by}`} fill="none" stroke={shade(TONES.amber, -0.6)} strokeWidth={0.9} opacity={0.6} />
      })}
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={shade(TONES.amber, 0.5 * glow)} stroke={shade(TONES.amber, -0.6)} strokeWidth={1} />
    </g>
  )
}

/** A dashed ring floating around the core, turning faster while it trains. Drawn in two halves around the core. */
function CoreRing({ s, half }: { s: State; half: 'back' | 'front' }) {
  const iso = useIso()
  const [cx, cy] = iso.at(CORE.x, CORE.y, CORE.h * 0.62)
  const [rx, ry] = ellipseRadii(CORE.r + 0.45, iso.unit)
  // A slow turn all loop, plus an extra turn while training. Both are continuous in time, so the dashes never jump.
  const offset = -(s.elapsed * 0.02 + easeInOut(s.train) * 140)
  const sweep = half === 'back' ? 1 : 0
  const d = `M${cx - rx},${cy} A${rx},${ry} 0 0 ${sweep} ${cx + rx},${cy}`
  return (
    <path
      d={d}
      fill="none"
      stroke={TONES.amber}
      strokeWidth={half === 'front' ? 2 : 1.4}
      strokeDasharray="10 7"
      strokeDashoffset={offset.toFixed(1)}
      opacity={(half === 'front' ? 0.75 : 0.4) + 0.25 * Math.sin(Math.PI * s.train)}
    />
  )
}

/** The updated model arcs from the core to every sandbox's lid. */
function Updates({ s }: { s: State }) {
  if (s.step !== 'sync') return null
  const from: Vec3 = [CORE.x, CORE.y, CORE.h + 0.2]
  return (
    <g>
      {SANDBOXES.map((b) => {
        const p = ramp(s.sync, b.i * 0.04, 0.55 + b.i * 0.04)
        if (p <= 0 || p >= 1) return null
        const to: Vec3 = [b.cx, b.y + BOX.d / 2, BOX.h + 0.15]
        const point = (q: number): Vec3 => {
          const e = clamp(q)
          return [lerp(from[0], to[0], e), lerp(from[1], to[1], e), lerp(from[2], to[2], e) + 2.2 * Math.sin(Math.PI * e)]
        }
        const q = easeInOut(p)
        return <Marble key={b.i} at={point(q)} trail={[0.05, 0.1, 0.15].map((t) => point(q - t))} tone="lavender" r={5.5} shadow={false} />
      })}
    </g>
  )
}
