import { clamp, easeInOut, easeOut, ramp, stagger } from '../motion'
import { Callout } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, ellipseRadii, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoCylinder, IsoQuad, Plate, Shadow } from '../iso/shapes'
import { MarbleOnTrack, Route, Track } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'ring', caption: 'A customer calls.', ms: 1800 },
  { id: 'listen', caption: 'Their voice reaches the agent.', ms: 1700 },
  { id: 'work', caption: 'The agent routes the call through workflow steps, calling tools on the way.', ms: 5600 },
  { id: 'reply', caption: 'It answers with the result.', ms: 1700 },
  { id: 'resolved', caption: 'Call resolved.', ms: 1900 },
  { id: 'reset', caption: 'Ready for the next call.', ms: 1100 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']

const SIZE: Vec2 = [640, 440]
const UNIT = 28
const PLATE_SIZE = { w: 14, d: 7.4 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 112)

const PHONE = { x: 1.1, y: 5.6, w: 0.38, d: 1.05, h: 1.75 }
const PHONE_FOOT: Vec2 = [PHONE.x + PHONE.w / 2, PHONE.y + PHONE.d / 2]
const STAND = { x: 0.8, y: 5.35, w: 1.0, d: 1.55, h: 0.16 }
const CORE = { x: 4.6, y: 3.0, r: 1.1, h: 2.3 }
const BARS = 5

const VOICE: Route = [[PHONE.x + PHONE.w + 0.3, 6.15], [CORE.x, 6.15], [CORE.x, CORE.y + CORE.r + 0.15]]
const REPLY: Route = [...VOICE].reverse()

/** Workflow steps in visiting order, and the loop that joins them, out of the core and back into it. */
const STEPS: Vec2[] = [[8.0, 2.2], [11.2, 2.2], [11.2, 5.0], [8.0, 5.0]]
const PAD = 1.1
const WORKFLOW: Route = [[CORE.x + CORE.r + 0.05, 2.2], ...STEPS, [5.3, 5.0], [5.3, CORE.y + 0.95]]

interface Tool {
  /** The step (index into STEPS) that calls it. */
  step: number
  box: { x: number; y: number; w: number; d: number; h: number }
  stub: Route
  shape: 'box' | 'drum' | 'rack'
}

const TOOLS: Tool[] = [
  { step: 1, box: { x: 12.5, y: 1.7, w: 1.0, d: 1.0, h: 1.1 }, stub: [[11.75, 2.2], [12.5, 2.2]], shape: 'box' },
  { step: 2, box: { x: 12.5, y: 4.5, w: 1.0, d: 1.0, h: 1.0 }, stub: [[11.75, 5.0], [12.5, 5.0]], shape: 'drum' },
  { step: 3, box: { x: 7.5, y: 6.15, w: 1.0, d: 0.9, h: 0.8 }, stub: [[8.0, 5.55], [8.0, 6.15]], shape: 'rack' },
]

/*
 * The 'work' step as a schedule: the call moves to each workflow step and
 * dwells there; a dwell with a tool sends a request out along the tool's stub
 * and back. Weights are relative durations.
 */
type Phase = { kind: 'move'; to: number; weight: number } | { kind: 'dwell'; at: number; tool: number | null; weight: number }
const PHASES: Phase[] = [
  { kind: 'move', to: 1, weight: 1.0 },
  { kind: 'dwell', at: 1, tool: null, weight: 0.5 },
  { kind: 'move', to: 2, weight: 1.0 },
  { kind: 'dwell', at: 2, tool: 0, weight: 1.2 },
  { kind: 'move', to: 3, weight: 0.9 },
  { kind: 'dwell', at: 3, tool: 1, weight: 1.2 },
  { kind: 'move', to: 4, weight: 1.0 },
  { kind: 'dwell', at: 4, tool: 2, weight: 1.2 },
  { kind: 'move', to: WORKFLOW.length - 1, weight: 1.1 },
]
const PHASE_TOTAL = PHASES.reduce((sum, ph) => sum + ph.weight, 0)

/** Fraction of WORKFLOW's length at each of its waypoints. */
const WAYPOINT_P = (() => {
  const lengths = WORKFLOW.slice(1).map((pt, i) => Math.hypot(pt[0] - WORKFLOW[i][0], pt[1] - WORKFLOW[i][1]))
  const total = lengths.reduce((a, b) => a + b, 0)
  let walked = 0
  return [0, ...lengths.map((len) => (walked += len) / total)]
})()

interface WorkState {
  /** Fraction of WORKFLOW the call has travelled. */
  p: number
  /** Index of the tool being called and the request's round-trip progress, if any. */
  call: { tool: number; p: number } | null
  /** Tools whose call has come back, in order. */
  called: number
}

function workState(work: number): WorkState {
  let t = work * PHASE_TOTAL
  let p = 0
  let called = 0
  for (const ph of PHASES) {
    const local = clamp(t / ph.weight)
    if (ph.kind === 'move') {
      const from = p
      p = from + (WAYPOINT_P[ph.to] - from) * easeInOut(local)
      if (local < 1) return { p, call: null, called }
    } else {
      if (local < 1) return { p, call: ph.tool === null ? null : { tool: ph.tool, p: local }, called }
      if (ph.tool !== null) called += 1
    }
    t -= ph.weight
  }
  return { p: 1, call: null, called }
}

function derive(frame: Frame<Step>) {
  const at = frame.at
  const step = frame.step.id
  const env = 1 - easeInOut(at('reset'))
  const working = step === 'work' ? workState(at('work')) : null
  const done = at('work') >= 1
  return {
    step,
    env,
    elapsed: frame.elapsed,
    ring: at('ring'),
    listen: at('listen'),
    work: working,
    /** How many tools have answered so far; all of them once the work is done, until the reset fades them. */
    toolsLit: done ? TOOLS.length : working?.called ?? 0,
    reply: at('reply'),
    resolved: at('resolved'),
    speaking: step === 'listen' || step === 'reply' || (step === 'ring' && at('ring') > 0.7),
  }
}
type State = ReturnType<typeof derive>

export default function CaronsaleVoiceScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'resolved')
  const s = derive(frame)
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="VOICE AGENT" />
      <Shadow {...PHONE} />
      <Shadow x={CORE.x - CORE.r} y={CORE.y - CORE.r} w={CORE.r * 2} d={CORE.r * 2} h={CORE.h} />
      {TOOLS.map((tool) => (
        <Shadow key={tool.step} {...tool.box} />
      ))}

      <Track route={VOICE} />
      <Track route={WORKFLOW} />
      {TOOLS.map((tool) => (
        <Track key={tool.step} route={tool.stub} />
      ))}
      <Pads s={s} />
      <GroundRings s={s} />

      <Phone s={s} />
      <Core s={s} />
      <Marbles s={s} />
      {TOOLS.map((tool, i) => (
        <ToolBlock key={tool.step} tool={tool} lit={i < s.toolsLit ? s.env : s.work?.call?.tool === i ? ramp(s.work.call.p, 0.4, 0.5) : 0} />
      ))}
      <SoundWaves s={s} />

      <Callout anchor={[PHONE.x, PHONE.y + 0.3, PHONE.h]} dx={-20} dy={-44} title="caller" sub="phone line" ink="ice" />
      <Callout anchor={[CORE.x - 0.4, CORE.y - 0.4, CORE.h + 0.4]} dx={-34} dy={-66} title="voice agent" sub="listens and speaks" />
      <Callout anchor={[9.6, 2.2, 0.2]} dx={18} dy={-92} title="workflow" sub="step by step" ink="ice" />
      <Callout anchor={[TOOLS[0].box.x + 0.9, TOOLS[0].box.y + 0.1, TOOLS[0].box.h]} dx={18} dy={-40} title="tools" sub="per step" ink="ice" />
    </IsoScene>
  )
}

function Pads({ s }: { s: State }) {
  const iso = useIso()
  return (
    <g>
      {STEPS.map(([x, y], i) => {
        const reached = s.work ? s.work.p >= WAYPOINT_P[i + 1] - 0.002 : s.step === 'reply' || s.step === 'resolved' || s.step === 'reset'
        const here = s.work !== null && Math.abs(s.work.p - WAYPOINT_P[i + 1]) < 0.002
        const [cx, cy] = iso.at(x, y, 0.12)
        return (
          <g key={i}>
            {here && <ellipse cx={cx} cy={cy} rx={30} ry={16} fill={TONES.lavender} opacity={0.35} filter={iso.ref('glow')} />}
            <IsoBox x={x - PAD / 2} y={y - PAD / 2} w={PAD} d={PAD} h={0.12} color={reached ? shade(TONES.lavender, 0.25 * s.env) : TONES.lavender} />
            <IsoQuad face="top" x={x - PAD / 2 + 0.18} y={y - PAD / 2 + 0.18} z={0.12} w={PAD - 0.36} d={PAD - 0.36} fill="none" stroke={shade(TONES.lavender, -0.55)} strokeWidth={0.9} />
            <StepNumber x={x} y={y} n={i + 1} />
          </g>
        )
      })}
    </g>
  )
}

/** Dots on a pad, one per step number, so the loop reads as an ordered workflow. */
function StepNumber({ x, y, n }: { x: number; y: number; n: number }) {
  const iso = useIso()
  return (
    <g>
      {Array.from({ length: n }, (_, k) => {
        const [cx, cy] = iso.at(x - ((n - 1) * 0.16) / 2 + k * 0.16, y, 0.12)
        return <ellipse key={k} cx={cx} cy={cy} rx={2.2} ry={1.4} fill={shade(TONES.lavender, -0.6)} />
      })}
    </g>
  )
}

/** Rings spreading on the ground around the phone: sky while it rings, teal once the call is resolved. */
function GroundRings({ s }: { s: State }) {
  const iso = useIso()
  const ringing = s.step === 'ring'
  const resolved = s.step === 'resolved'
  if (!ringing && !resolved) return null
  const progress = ringing ? s.ring : s.resolved
  const color = ringing ? TONES.sky : TONES.teal
  const [cx, cy] = iso.at(PHONE_FOOT[0], PHONE_FOOT[1], 0)
  return (
    <g>
      {[0, 1, 2].map((k) => {
        const p = ramp(progress, k * 0.22, k * 0.22 + 0.55)
        if (p <= 0 || p >= 1) return null
        const [rx, ry] = ellipseRadii(0.5 + 0.9 * easeOut(p), iso.unit)
        return <ellipse key={k} cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={color} strokeWidth={1.6} opacity={0.8 * (1 - p)} />
      })}
    </g>
  )
}

function Phone({ s }: { s: State }) {
  const iso = useIso()
  const face = PHONE.x + PHONE.w
  const ringing = s.step === 'ring' ? 0.5 + 0.5 * Math.sin(s.elapsed / 70) : 0
  const resolved = s.step === 'resolved' ? 1 : s.step === 'reset' ? s.env : s.step === 'reply' ? ramp(s.reply, 0.85, 1) : 0
  const onCall = s.step === 'listen' || s.step === 'work' || s.step === 'reply'
  const screen = resolved > 0 ? shade(TONES.teal, -0.55 * (1 - resolved)) : ringing > 0 ? shade(TONES.sky, -0.5 + 0.4 * ringing) : '#0b2545'
  const [kx, ky] = iso.at(face, PHONE.y + 0.5, 1.0)
  return (
    <g>
      <IsoBox {...STAND} color={TONES.slate} />
      <IsoBox {...PHONE} z={STAND.h} color={TONES.sky} />
      <IsoQuad face="right" x={face} y={PHONE.y + 0.1} z={STAND.h + 0.2} d={PHONE.d - 0.2} h={PHONE.h - 0.4} fill={screen} stroke={INK} strokeWidth={0.8} />
      {onCall &&
        [0, 1, 2, 3, 4].map((k) => {
          const amp = 0.08 + 0.18 * Math.abs(Math.sin(s.elapsed / 110 + k * 1.4))
          const y = PHONE.y + 0.25 + k * 0.14
          const [x1, y1] = iso.at(face, y, 1.0 - amp)
          const [x2, y2] = iso.at(face, y, 1.0 + amp)
          return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={TONES.sky} strokeWidth={2} strokeLinecap="round" />
        })}
      {resolved > 0 && (
        <path d={`M${kx - 7},${ky - 1} L${kx - 2},${ky + 5} L${kx + 8},${ky - 7}`} fill="none" stroke="#e6fff8" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" opacity={resolved} />
      )}
    </g>
  )
}

function Core({ s }: { s: State }) {
  const iso = useIso()
  const [cx, cy] = iso.at(CORE.x, CORE.y, CORE.h)
  const [rx, ry] = ellipseRadii(CORE.r * 0.78, iso.unit)
  const thinking = s.step === 'work'
  const bars = Array.from({ length: BARS }, (_, i) => {
    const off = (i - (BARS - 1) / 2) * 0.3
    const level = s.speaking ? 0.2 + 0.55 * Math.abs(Math.sin(s.elapsed / 95 + i * 1.3)) : thinking ? 0.14 + 0.08 * Math.sin(s.elapsed / 300 + i) : 0.12
    return { x: CORE.x + off, y: CORE.y - off, level }
  })
  return (
    <g>
      {(s.speaking || thinking) && <ellipse cx={cx} cy={cy} rx={50} ry={26} fill={TONES.amber} opacity={s.speaking ? 0.4 : 0.2} filter={iso.ref('glow')} />}
      <IsoCylinder {...CORE} color={TONES.amber} />
      {[0.75, 1.5].map((z) => {
        const [bx, by] = iso.at(CORE.x, CORE.y, z)
        const [orx, ory] = ellipseRadii(CORE.r, iso.unit)
        return <path key={z} d={`M${bx - orx},${by} A${orx},${ory} 0 0 0 ${bx + orx},${by}`} fill="none" stroke={shade(TONES.amber, -0.6)} strokeWidth={0.9} opacity={0.6} />
      })}
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={shade(TONES.amber, -0.55)} opacity={0.6} />
      {bars.map((b, i) => (
        <IsoBox key={i} x={b.x - 0.1} y={b.y - 0.1} z={CORE.h} w={0.2} d={0.2} h={b.level} color={TONES.teal} />
      ))}
    </g>
  )
}

function Marbles({ s }: { s: State }) {
  const out = []
  if (s.step === 'listen') {
    // The caller's words travel as a short burst of sky marbles.
    for (let k = 0; k < 3; k++) {
      const p = stagger(s.listen, k, 3, 0.7)
      if (p > 0 && p < 1) out.push(<MarbleOnTrack key={`v${k}`} route={VOICE} p={easeInOut(p)} tone="sky" trail={0.03} />)
    }
  }
  if (s.work) {
    out.push(<MarbleOnTrack key="call" route={WORKFLOW} p={s.work.p} tone="sky" trail={0.015} />)
    const call = s.work.call
    if (call) {
      const stub = TOOLS[call.tool].stub
      const there = call.p < 0.45 ? easeInOut(call.p / 0.45) : call.p > 0.55 ? 1 - easeInOut(ramp(call.p, 0.55, 1)) : 1
      if (call.p < 0.97) out.push(<MarbleOnTrack key="req" route={stub} p={there} tone={call.p > 0.5 ? 'teal' : 'lavender'} trail={0} />)
    }
  }
  if (s.step === 'reply') {
    const p = easeInOut(ramp(s.reply, 0, 0.85))
    if (p < 1) out.push(<MarbleOnTrack key="reply" route={REPLY} p={p} tone="teal" trail={0.03} />)
  }
  return <g>{out}</g>
}

function ToolBlock({ tool, lit }: { tool: Tool; lit: number }) {
  const iso = useIso()
  const { x, y, w, d, h } = tool.box
  const color = shade(TONES.slate, 0.35 * lit)
  const [tx, ty] = iso.at(x + w / 2, y + d / 2, h)
  return (
    <g>
      {lit > 0 && <ellipse cx={tx} cy={ty} rx={24} ry={13} fill={TONES.teal} opacity={0.45 * lit} filter={iso.ref('glow')} />}
      {tool.shape === 'drum' ? (
        <IsoCylinder x={x + w / 2} y={y + d / 2} r={w / 2} h={h} color={color} />
      ) : (
        <IsoBox x={x} y={y} w={w} d={d} h={h} color={color} />
      )}
      {tool.shape === 'box' && (
        <IsoQuad face="left" x={x + 0.18} y={y + d} z={0.3} w={w - 0.36} h={0.5} fill={lit > 0 ? TONES.teal : '#0b2545'} stroke={INK} strokeWidth={0.6} />
      )}
      {tool.shape === 'drum' && <ToolTop x={x + w / 2} y={y + d / 2} z={h} lit={lit} />}
      {tool.shape === 'rack' &&
        [0.22, 0.48].map((z) => <IsoQuad key={z} face="left" x={x + 0.15} y={y + d} z={z} w={w - 0.3} h={0.14} fill={lit > 0 ? TONES.teal : '#0b2545'} />)}
    </g>
  )
}

function ToolTop({ x, y, z, lit }: { x: number; y: number; z: number; lit: number }) {
  const iso = useIso()
  const [cx, cy] = iso.at(x, y, z)
  const [rx, ry] = ellipseRadii(0.25, iso.unit)
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={lit > 0 ? TONES.teal : '#0b2545'} stroke={INK} strokeWidth={0.6} />
}

/** Sound arcs off the phone while it rings, and off the core while it speaks. */
function SoundWaves({ s }: { s: State }) {
  const iso = useIso()
  const sources: Array<{ at: Vec3; on: number; color: string }> = [
    { at: [PHONE.x + PHONE.w, PHONE.y, STAND.h + PHONE.h - 0.2], on: s.step === 'ring' ? 1 - ramp(s.ring, 0.85, 1) : 0, color: TONES.sky },
    { at: [CORE.x + CORE.r * 0.7, CORE.y - CORE.r * 0.7, CORE.h + 0.5], on: s.step === 'reply' ? Math.sin(Math.PI * s.reply) : 0, color: TONES.teal },
  ]
  return (
    <g>
      {sources.map(({ at, on, color }, i) => {
        if (on <= 0) return null
        const [x, y] = iso.at(...at)
        return (
          <g key={i} opacity={on}>
            {[0, 1, 2].map((k) => {
              const phase = ((s.elapsed / 600 + k / 3) % 1 + 1) % 1
              const r = 6 + 16 * phase
              return (
                <path
                  key={k}
                  d={`M${x + r * 0.55},${y - r * 0.85} A${r},${r} 0 0 1 ${x + r * 0.55},${y + r * 0.85}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeLinecap="round"
                  opacity={1 - phase}
                />
              )
            })}
          </g>
        )
      })}
    </g>
  )
}
