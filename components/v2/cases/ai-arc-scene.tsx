import { easeInOut, Point, pointAlong, ramp } from './motion'
import { COLOR, Edge, Node, Packet, SvgText, Tone } from './primitives'
import SceneFrame from './scene-frame'
import { SceneProps } from './scene-props'
import { defineTimeline } from './timeline'
import { useScenePlayback } from './use-scene-playback'

const HEIGHT = 236

const timeline = defineTimeline([
  { id: 'iarojus-index', ms: 2600, caption: 'IAROJUS: legal documents become embeddings, searched in pgvector.' },
  { id: 'iarojus-answer', ms: 2400, caption: 'An LLM turns the matches into a streamed answer.' },
  { id: 'matrices', ms: 3000, caption: 'Matrices: sandboxed environments where LLMs train safely and fast.' },
  { id: 'carsale-call', ms: 2400, caption: 'CarOnSale: a caller’s voice reaches an AI voice agent.' },
  { id: 'carsale-resolve', ms: 2600, caption: 'The agent runs tools and workflow steps until the request is resolved.' },
])
type StepId = (typeof timeline.steps)[number]['id']

const STAGES = ['IAROJUS', 'Matrices', 'CarOnSale'] as const
type Stage = (typeof STAGES)[number]

const STAGE_OF_STEP: Record<StepId, Stage> = {
  'iarojus-index': 'IAROJUS',
  'iarojus-answer': 'IAROJUS',
  matrices: 'Matrices',
  'carsale-call': 'CarOnSale',
  'carsale-resolve': 'CarOnSale',
}

// The track: one line, three stops.
const TRACK_Y = 26
const STOP_X = [44, 220, 396]

// IAROJUS: five nodes, snaking right, down, then left.
const COL_W = 126
const COL_X = [3, 157, 311]
const ROW_Y = [96, 176]
const NODE_H = 44
const iarojus = {
  documents: { x: COL_X[0], y: ROW_Y[0], w: COL_W, h: NODE_H },
  embeddings: { x: COL_X[1], y: ROW_Y[0], w: COL_W, h: NODE_H },
  pgvector: { x: COL_X[2], y: ROW_Y[0], w: COL_W, h: NODE_H },
  llm: { x: COL_X[2], y: ROW_Y[1], w: COL_W, h: NODE_H },
  answer: { x: COL_X[1], y: ROW_Y[1], w: COL_W, h: NODE_H },
  context: { x: COL_X[0], y: ROW_Y[1], w: COL_W, h: NODE_H },
}

// Matrices: an LLM looping through environments inside a sandbox.
const SANDBOX = { x: 150, y: 96, w: 285, h: 130 }
const matricesLlm = { x: 5, y: 139, w: 100, h: NODE_H }
const ENV = { w: 80, h: 44, gap: 8, y: 156 }
const envRect = (k: number) => ({ x: SANDBOX.x + 12 + k * (ENV.w + ENV.gap), y: ENV.y, w: ENV.w, h: ENV.h })

// CarOnSale: four nodes in a row.
const CAR_W = 90
const CAR_X = [4, 118, 232, 346]
const car = {
  caller: { x: CAR_X[0], y: 130, w: CAR_W, h: 52 },
  agent: { x: CAR_X[1], y: 130, w: CAR_W, h: 52 },
  tools: { x: CAR_X[2], y: 130, w: CAR_W, h: 52 },
  resolved: { x: CAR_X[3], y: 130, w: CAR_W, h: 52 },
}

type Box = { x: number; y: number; w: number; h: number }
const mid = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
const right = (b: Box): Point => ({ x: b.x + b.w, y: b.y + b.h / 2 })
const left = (b: Box): Point => ({ x: b.x, y: b.y + b.h / 2 })
const bottom = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h })
const top = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y })

const matricesLoop = [0, 1, 2].flatMap((k) => [mid(matricesLlm), mid(envRect(k))]).concat(mid(matricesLlm))

/** Where the packet travels during each step, and over which part of the step. */
const PACKET_PATH: Record<StepId, { points: Point[]; from: number; to: number }> = {
  'iarojus-index': { points: [mid(iarojus.documents), mid(iarojus.embeddings), mid(iarojus.pgvector)], from: 0, to: 0.9 },
  'iarojus-answer': { points: [mid(iarojus.pgvector), mid(iarojus.llm), mid(iarojus.answer)], from: 0, to: 0.9 },
  matrices: { points: matricesLoop, from: 0.3, to: 0.95 },
  'carsale-call': { points: [mid(car.caller), mid(car.agent)], from: 0.1, to: 0.9 },
  'carsale-resolve': {
    points: [mid(car.agent), mid(car.tools), mid(car.agent), mid(car.tools), mid(car.resolved)],
    from: 0,
    to: 0.9,
  },
}

export default function AiArcScene({ study }: SceneProps) {
  const playback = useScenePlayback(timeline)
  const { frame } = playback
  const { at } = frame

  const stage = STAGE_OF_STEP[frame.step.id]
  const stageIndex = STAGES.indexOf(stage)
  const reading = {
    value: stage,
    tone: (frame.done ? 'good' : 'accent') as Tone,
  }

  const markerX =
    STOP_X[0] +
    (STOP_X[1] - STOP_X[0]) * easeInOut(ramp(at('matrices'), 0, 0.25)) +
    (STOP_X[2] - STOP_X[1]) * easeInOut(ramp(at('carsale-call'), 0, 0.25))

  const iarojusOpacity = 1 - ramp(at('matrices'), 0, 0.2)
  const matricesOpacity = ramp(at('matrices'), 0.1, 0.3) * (1 - ramp(at('carsale-call'), 0, 0.2))
  const carOpacity = ramp(at('carsale-call'), 0.1, 0.3)

  const path = PACKET_PATH[frame.step.id]
  const run = easeInOut(ramp(at(frame.step.id), path.from, path.to))
  const packetAt = pointAlong(path.points, run)

  return (
    <SceneFrame study={study} timeline={timeline} playback={playback} height={HEIGHT} reading={reading}>
      {/* the track */}
      <Edge from={{ x: STOP_X[0], y: TRACK_Y }} to={{ x: STOP_X[2], y: TRACK_Y }} />
      <Edge from={{ x: STOP_X[0], y: TRACK_Y }} to={{ x: markerX, y: TRACK_Y }} tone="accent" />
      {STAGES.map((name, i) => (
        <g key={name}>
          <circle
            cx={STOP_X[i]}
            cy={TRACK_Y}
            r={8}
            fill={COLOR.card}
            stroke={i <= stageIndex ? COLOR.accent : COLOR.neutral}
            strokeWidth={2}
          />
          <SvgText x={STOP_X[i]} y={TRACK_Y + 34} tone={i === stageIndex ? 'accent' : i < stageIndex ? 'light' : 'muted'}>
            {name}
          </SvgText>
        </g>
      ))}
      <Packet at={{ x: markerX, y: TRACK_Y }} radius={5} />

      {/* behind the nodes, so a packet slips into a box instead of covering its label */}
      <Packet at={packetAt} tone="accent" opacity={at(frame.step.id) > 0 ? 1 : 0} />

      {/* stage 1 */}
      <g opacity={iarojusOpacity}>
        <Edge from={right(iarojus.documents)} to={left(iarojus.embeddings)} />
        <Edge from={right(iarojus.embeddings)} to={left(iarojus.pgvector)} />
        <Edge from={bottom(iarojus.pgvector)} to={top(iarojus.llm)} />
        <Edge from={left(iarojus.llm)} to={right(iarojus.answer)} />
        <Node {...iarojus.documents} label="legal" sub="documents" />
        <Node {...iarojus.embeddings} label="embeddings" />
        <Node {...iarojus.pgvector} label="pgvector" sub="search" />
        <Node {...iarojus.llm} label="LLM" sub="OpenAI/Gemini" />
        <Node {...iarojus.answer} label="streamed" sub="answer" tone="good" subTone="good" />
        <Node {...iarojus.context} label="multi-tenant" sub="legal SaaS" dashed />
      </g>

      {/* stage 2 */}
      <g opacity={matricesOpacity}>
        <rect
          x={SANDBOX.x}
          y={SANDBOX.y}
          width={SANDBOX.w}
          height={SANDBOX.h}
          rx={10}
          fill="none"
          stroke={COLOR.good}
          strokeWidth={2}
          strokeDasharray="6 5"
        />
        <SvgText x={SANDBOX.x + 12} y={SANDBOX.y + 26} anchor="start" tone="good">
          sandbox
        </SvgText>
        <SvgText x={SANDBOX.x + SANDBOX.w - 12} y={SANDBOX.y + 26} anchor="end" tone="muted">
          safe + fast
        </SvgText>
        <Edge from={right(matricesLlm)} to={{ x: SANDBOX.x, y: mid(matricesLlm).y }} dashed />
        <Node {...matricesLlm} label="LLM" sub="training" />
        {[0, 1, 2].map((k) => (
          <Node key={k} {...envRect(k)} label="env" tone="good" />
        ))}
      </g>

      {/* stage 3 */}
      <g opacity={carOpacity}>
        <Edge from={right(car.caller)} to={left(car.agent)} />
        <Edge from={right(car.agent)} to={left(car.tools)} />
        <Edge from={right(car.tools)} to={left(car.resolved)} />
        <Node {...car.caller} label="caller’s" sub="voice" />
        <Node {...car.agent} label="AI voice" sub="agent" tone="accent" subTone="accent" />
        <Node {...car.tools} label="tools" sub="workflow" />
        <Node {...car.resolved} label="resolved" sub="request" tone="good" subTone="good" />
      </g>

    </SceneFrame>
  )
}
