import { clamp, easeInOut, easeOut, lerp, ramp, stagger } from '../motion'
import { Callout } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, ellipseRadii, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoCylinder, IsoQuad, Plate, Shadow } from '../iso/shapes'
import { Marble, MarbleOnTrack, Route, Track, alongRoute } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'ingest', caption: 'Legal documents are split into embedding chips.', ms: 3600 },
  { id: 'ask', caption: 'A question arrives at the vector store.', ms: 1400 },
  { id: 'search', caption: 'pgvector finds the nearest chips.', ms: 1700 },
  { id: 'retrieve', caption: 'Those chips go to the LLM with the question.', ms: 1600 },
  { id: 'stream', caption: 'The answer streams back token by token.', ms: 3200 },
  { id: 'settle', caption: 'An answer grounded in the documents.', ms: 2100 },
  { id: 'reset', caption: 'Rewind.', ms: 1300 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']

const SIZE: Vec2 = [640, 440]
const UNIT = 28
const PLATE_SIZE = { w: 13, d: 8.4 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 108)

const PAPER = '#e3ebfa'
const SHEET = { x: 1.0, y: 0.9, w: 1.7, d: 2.3, h: 0.07 }
const PILE = 5
const PILE_STEP = 0.11
const PILE_TOP = PILE * PILE_STEP
const SHEET_LINES = [0.45, 0.75, 1.05, 1.35]
/** Sheets that leave the pile each loop; each splits into CHIPS_PER_SHEET chips. */
const SHEETS = 2
const CHIPS_PER_SHEET = 3
const CHIP = 0.5

const STORE = { x: 6.6, y: 2.9, r: 1.35, h: 2.4 }
const LLM = { x: 10.1, y: 3.4, w: 2.4, d: 2.5, h: 2.7 }
const LLM_TOP: Vec3 = [LLM.x + LLM.w / 2, LLM.y + LLM.d / 2, LLM.h]
const CLIENT_BASE = { x: 0.9, y: 6.9, w: 2.4, d: 1.3, h: 0.22 }
const CLIENT_SCREEN = { x: 1.0, y: 6.75, z: 0.22, w: 2.2, d: 0.16, h: 1.6 }
const SCREEN_FACE = CLIENT_SCREEN.y + CLIENT_SCREEN.d

const CLIENT_TOP: Vec3 = [2.1, SCREEN_FACE, CLIENT_SCREEN.z + CLIENT_SCREEN.h]
const STREAM_LIFT = 1.3

const INGEST: Route = [[SHEET.x + SHEET.w + 0.35, 2.05], [5.6, 2.05]]
const ASK: Route = [[3.5, 7.55], [STORE.x, 7.55], [STORE.x, STORE.y + STORE.r + 0.25]]

/** Vectors on the store's top face, as offsets from its centre. The first OLD are there from the start. */
const DOTS: Vec2[] = [
  [-0.75, -0.2], [-0.3, -0.7], [0.45, -0.55], [0.85, 0.05], [0.2, 0.8], [-0.55, 0.55], [-0.1, -0.15], [0.6, 0.55], [-0.85, 0.25],
  [0.15, 0.35], [0.55, -0.1], [-0.35, 0.2], [0.0, -0.45], [-0.5, -0.45], [0.3, -0.25],
]
const OLD = DOTS.length - SHEETS * CHIPS_PER_SHEET
const QUERY: Vec2 = [0.22, 0.05]
const NEAREST = DOTS.map((d, i) => ({ i, dist: Math.hypot(d[0] - QUERY[0], d[1] - QUERY[1]) }))
  .sort((a, b) => a.dist - b.dist)
  .slice(0, 3)
  .map((n) => n.i)
const SEARCH_R = Math.hypot(DOTS[NEAREST[2]][0] - QUERY[0], DOTS[NEAREST[2]][1] - QUERY[1]) + 0.12

const TOKENS = 16
const ANSWER_LINES = [1.5, 1.2, 1.6, 0.9]

/** True when a world point's ground position is under the LLM block. */
const overLlm = ([x, y]: Vec3) => x > LLM.x && x < LLM.x + LLM.w && y > LLM.y && y < LLM.y + LLM.d

const dotAt = ([dx, dy]: Vec2, z = STORE.h): Vec3 => [STORE.x + dx, STORE.y + dy, z]

/** A point on a parabolic hop from a to b that peaks `lift` above the straight line. */
function hop(a: Vec3, b: Vec3, p: number, lift: number): Vec3 {
  const q = clamp(p)
  return [lerp(a[0], b[0], q), lerp(a[1], b[1], q), lerp(a[2], b[2], q) + lift * Math.sin(Math.PI * q)]
}

function derive(frame: Frame<Step>) {
  const at = frame.at
  const step = frame.step.id
  const env = 1 - easeInOut(at('reset'))
  const retrieve = at('retrieve')
  return {
    step,
    env,
    elapsed: frame.elapsed,
    ingest: at('ingest'),
    ask: easeInOut(at('ask')),
    search: at('search'),
    /** Nearest chips rise out of the store, then hop to the LLM. */
    rise: easeOut(ramp(retrieve, 0, 0.35)),
    fly: easeInOut(ramp(retrieve, 0.3, 1)),
    stream: at('stream'),
    working: step === 'stream' || (step === 'retrieve' && retrieve > 0.9),
  }
}
type State = ReturnType<typeof derive>

export default function IarojusRagScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'settle')
  const s = derive(frame)
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="RETRIEVAL" />
      <Shadow {...SHEET} h={PILE_TOP} />
      <Shadow {...CLIENT_SCREEN} />
      <Shadow x={STORE.x - STORE.r} y={STORE.y - STORE.r} w={STORE.r * 2} d={STORE.r * 2} h={STORE.h} />
      <Shadow {...LLM} />

      <Track route={INGEST} />
      <Track route={ASK} />
      <IngestChips s={s} />

      <Pile />
      <FlyingSheets s={s} />
      <Client s={s} />
      <Store s={s} />
      <QueryMarble s={s} />
      <Model s={s} />
      <Retrieved s={s} />
      <Tokens s={s} />

      <Callout anchor={[SHEET.x + 0.4, SHEET.y, PILE_TOP]} dx={-26} dy={-46} title="case files" sub="legal documents" ink="ice" />
      <Callout anchor={[STORE.x + 0.95, STORE.y - 0.95, STORE.h]} dx={34} dy={-62} title="pgvector" sub="embeddings" />
      <Callout anchor={[LLM.x + LLM.w, LLM.y + 0.6, LLM.h]} dx={24} dy={-36} title="LLM" sub="OpenAI · Gemini" ink="ice" />
      <Callout anchor={[1.5, SCREEN_FACE, 1.75]} dx={-22} dy={-40} title="question" sub="user app" ink="ice" />
    </IsoScene>
  )
}

/** Chips roll down the ingest track into the store, one sheet's worth after another. */
function IngestChips({ s }: { s: State }) {
  const iso = useIso()
  const chips = []
  for (let k = 0; k < SHEETS; k++)
    for (let c = 0; c < CHIPS_PER_SHEET; c++) {
      const p = rollP(s.ingest, k, c)
      if (p <= 0 || p >= 1) continue
      const [x, y] = alongRoute(INGEST, easeInOut(p), 0)
      const [gx, gy] = iso.at(x, y, 0.2)
      chips.push(
        <g key={`${k}-${c}`}>
          <ellipse cx={gx} cy={gy} rx={11} ry={6} fill={TONES.sky} opacity={0.3} filter={iso.ref('glow')} />
          <ChipBox x={x - CHIP / 2} y={y - CHIP / 2} z={0.08} />
        </g>,
      )
    }
  return <g>{chips}</g>
}

/** A small flat chip with a striped top, read as an embedding vector. */
function ChipBox({ x, y, z, tone = TONES.sky }: { x: number; y: number; z: number; tone?: string }) {
  return (
    <g>
      <IsoBox x={x} y={y} z={z} w={CHIP} d={CHIP} h={0.12} color={tone} />
      {[0.08, 0.18, 0.28].map((o, i) => (
        <IsoQuad key={o} face="top" x={x + 0.06} y={y + o} z={z + 0.12} w={CHIP * (0.45 + 0.17 * ((i * 2) % 3))} d={0.05} fill={shade(tone, -0.5)} />
      ))}
    </g>
  )
}

/** Local progress of chip c of sheet k rolling into the store. */
function rollP(ingest: number, k: number, c: number) {
  const start = 0.2 + k * 0.38 + c * 0.07
  return ramp(ingest, start, start + 0.32)
}

/** Local progress of sheet k: lift off the pile, glide to the track, dissolve. */
function sheetP(ingest: number, k: number) {
  const start = k * 0.38
  return ramp(ingest, start, start + 0.24)
}

function Pile() {
  const topZ = PILE_TOP
  return (
    <g>
      {Array.from({ length: PILE }, (_, i) => (
        <IsoBox key={i} x={SHEET.x + (i % 2) * 0.05} y={SHEET.y - (i % 3) * 0.04} z={i * PILE_STEP} w={SHEET.w} d={SHEET.d} h={SHEET.h} color={PAPER} />
      ))}
      <SheetText x={SHEET.x} y={SHEET.y} z={topZ - PILE_STEP + SHEET.h} lines={SHEET_LINES} />
      <Seal x={SHEET.x} y={SHEET.y} z={topZ - PILE_STEP + SHEET.h} />
    </g>
  )
}

/** A seal on a sheet, so the paper reads as a legal document rather than a box. */
function Seal({ x, y, z }: { x: number; y: number; z: number }) {
  const iso = useIso()
  const [cx, cy] = iso.at(x + 1.3, y + 1.9, z)
  const [rx, ry] = ellipseRadii(0.2, iso.unit)
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={TONES.coral} stroke={shade(TONES.coral, -0.6)} strokeWidth={0.8} />
}

function SheetText({ x, y, z, lines, opacity = 1 }: { x: number; y: number; z: number; lines: number[]; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <IsoQuad face="top" x={x + 0.25} y={y + 0.2} z={z} w={0.9} d={0.12} fill="#6b7fa3" />
      {lines.map((ly, i) => (
        <IsoQuad key={ly} face="top" x={x + 0.25} y={y + ly} z={z} w={i % 2 ? 1.0 : 1.2} d={0.06} fill="#97a6c4" />
      ))}
    </g>
  )
}

function FlyingSheets({ s }: { s: State }) {
  const sheets = []
  for (let k = 0; k < SHEETS; k++) {
    const p = sheetP(s.ingest, k)
    if (p <= 0 || p >= 1) continue
    const move = easeInOut(ramp(p, 0, 0.7))
    const fade = 1 - ramp(p, 0.65, 1)
    const x = lerp(SHEET.x, INGEST[0][0] - SHEET.w / 2, move)
    const z = PILE_TOP + 1.1 * Math.sin((Math.PI / 2) * move) - 0.6 * ramp(p, 0.7, 1)
    sheets.push(
      <g key={k} opacity={fade}>
        <IsoBox x={x} y={SHEET.y} z={z} w={SHEET.w} d={SHEET.d} h={SHEET.h} color={PAPER} />
        <SheetText x={x} y={SHEET.y} z={z + SHEET.h} lines={SHEET_LINES} />
        <Seal x={x} y={SHEET.y} z={z + SHEET.h} />
      </g>,
    )
  }
  return <g>{sheets}</g>
}

function Client({ s }: { s: State }) {
  const iso = useIso()
  // Lines type on as tokens land: line i fills while the stream covers its share.
  const landed = s.step === 'settle' ? 1 : s.step === 'reset' ? 1 : ramp(s.stream, 0.25, 1)
  const total = ANSWER_LINES.reduce((a, b) => a + b, 0)
  let used = 0
  return (
    <g>
      <IsoBox {...CLIENT_BASE} color={TONES.sky} />
      <IsoBox {...CLIENT_SCREEN} color={TONES.sky} />
      <IsoQuad face="left" x={1.15} y={SCREEN_FACE} z={0.38} w={1.9} h={1.3} fill="#0b2545" stroke={INK} strokeWidth={0.8} />
      <IsoQuad face="left" x={1.35} y={SCREEN_FACE} z={1.38} w={1.3} h={0.18} fill="#e6f1ff" />
      {ANSWER_LINES.map((len, i) => {
        const share = clamp((landed * total - used) / len)
        used += len
        if (share <= 0) return null
        const z = 1.1 - i * 0.2
        const [x1, y1] = iso.at(1.35, SCREEN_FACE, z)
        const [x2, y2] = iso.at(1.35 + len * share, SCREEN_FACE, z)
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={TONES.teal} strokeWidth={2.4} strokeLinecap="round" opacity={0.9 * s.env} />
      })}
    </g>
  )
}

function Store({ s }: { s: State }) {
  const iso = useIso()
  const [rx, ry] = ellipseRadii(STORE.r, iso.unit)
  const [cx, cy] = iso.at(STORE.x, STORE.y, STORE.h)
  const searching = s.step === 'search' || s.step === 'retrieve' || s.step === 'stream' || s.step === 'settle' || s.step === 'reset'
  const ring = s.step === 'search' ? easeOut(ramp(s.search, 0, 0.7)) : 1
  const ringOpacity = s.step === 'search' ? 1 : s.step === 'retrieve' ? 1 - ramp(s.rise, 0.5, 1) * 0.6 : 0.4 * s.env
  const [qx, qy] = iso.at(...dotAt(QUERY))
  const [srx, sry] = ellipseRadii(SEARCH_R * ring, iso.unit)
  const lit = searching ? (s.step === 'search' ? ramp(s.search, 0.55, 0.8) : s.env) : 0
  return (
    <g>
      <IsoCylinder {...STORE} color={TONES.amber} />
      {[0.8, 1.6].map((z) => {
        const [bx, by] = iso.at(STORE.x, STORE.y, z)
        return <path key={z} d={`M${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by}`} fill="none" stroke={shade(TONES.amber, -0.6)} strokeWidth={0.9} opacity={0.6} />
      })}
      <ellipse cx={cx} cy={cy} rx={rx * 0.86} ry={ry * 0.86} fill={shade(TONES.amber, -0.55)} opacity={0.55} />
      {DOTS.map((d, i) => {
        const opacity = i < OLD ? 1 : dotArrival(s, i) * s.env
        if (opacity <= 0) return null
        const [x, y] = iso.at(...dotAt(d))
        const near = NEAREST.includes(i)
        const away = near && (s.step === 'retrieve' || s.step === 'stream' || s.step === 'settle' || (s.step === 'reset' && s.env > 0.05))
        return (
          <g key={i} opacity={opacity}>
            {near && lit > 0 && <circle cx={x} cy={y} r={7} fill={TONES.teal} opacity={0.5 * lit} filter={iso.ref('glow')} />}
            <ellipse cx={x} cy={y} rx={3.2} ry={2} fill={near && lit > 0 ? TONES.teal : '#fff4cf'} stroke={INK} strokeWidth={0.6} opacity={away ? 0.35 : 1} />
          </g>
        )
      })}
      {searching && (
        <g opacity={ringOpacity}>
          <ellipse cx={qx} cy={qy} rx={srx} ry={sry} fill={TONES.sky} fillOpacity={0.12} stroke={TONES.sky} strokeWidth={1.4} strokeDasharray="4 3" />
          <ellipse cx={qx} cy={qy} rx={3.6} ry={2.3} fill={TONES.sky} stroke={INK} strokeWidth={0.6} />
        </g>
      )}
    </g>
  )
}

/** Dot i (a new one) appears as its chip reaches the store. */
function dotArrival(s: State, i: number) {
  const n = i - OLD
  const k = Math.floor(n / CHIPS_PER_SHEET)
  const c = n % CHIPS_PER_SHEET
  return ramp(rollP(s.ingest, k, c), 0.9, 1)
}

function QueryMarble({ s }: { s: State }) {
  if (s.step !== 'ask' && s.step !== 'search') return null
  if (s.step === 'ask') return <MarbleOnTrack route={ASK} p={s.ask} tone="sky" trail={0.03} />
  // The query rises from the store's front into the top face, where the search ring opens.
  const p = easeInOut(ramp(s.search, 0, 0.35))
  const from = alongRoute(ASK, 1)
  const to = dotAt(QUERY, STORE.h + 0.25)
  return <Marble at={hop(from, to, p, 0.8)} tone="sky" opacity={1 - ramp(s.search, 0.3, 0.4)} />
}

function Model({ s }: { s: State }) {
  const iso = useIso()
  const face = LLM.y + LLM.d
  const cells = []
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++) {
      const i = r * 5 + c
      const on = s.working ? Math.sin(s.elapsed / 60 + i * 2.3) > 0.1 : Math.sin(s.elapsed / 500 + i * 1.9) > 0.75
      cells.push(<IsoQuad key={i} face="left" x={LLM.x + 0.3 + c * 0.42} y={face} z={0.4 + r * 0.45} w={0.26} h={0.22} fill={on ? TONES.teal : '#2a3562'} stroke={INK} strokeWidth={0.5} />)
    }
  const [gx, gy] = iso.at(...LLM_TOP)
  return (
    <g>
      {s.working && <ellipse cx={gx} cy={gy} rx={34} ry={18} fill={TONES.lavender} opacity={0.35} filter={iso.ref('glow')} />}
      <IsoBox {...LLM} color={TONES.lavender} />
      <IsoQuad face="top" x={LLM.x + 0.3} y={LLM.y + 0.3} z={LLM.h} w={LLM.w - 0.6} d={LLM.d - 0.6} fill={shade(TONES.lavender, -0.2)} stroke={shade(TONES.lavender, -0.7)} strokeWidth={0.6} />
      {cells}
    </g>
  )
}

/** The nearest chips rise from the store and hop with the question into the LLM. */
function Retrieved({ s }: { s: State }) {
  if (s.step !== 'retrieve') return null
  return (
    <g>
      {NEAREST.map((i, n) => {
        const base = dotAt(DOTS[i])
        const up: Vec3 = [base[0], base[1], base[2] + 0.9 * s.rise]
        const p = easeInOut(stagger(s.fly, n, NEAREST.length, 0.75))
        const at = hop(up, [LLM_TOP[0] - 0.3 + n * 0.3, LLM_TOP[1], LLM_TOP[2] + 0.1], p, 1.4)
        return (
          <g key={i} opacity={1 - ramp(p, 0.9, 1)}>
            <ChipBox x={at[0] - CHIP / 2} y={at[1] - CHIP / 2} z={at[2]} tone={TONES.teal} />
          </g>
        )
      })}
      {(() => {
        const at = hop(dotAt(QUERY, STORE.h + 0.9 * s.rise), LLM_TOP, s.fly, 1.6)
        return <Marble at={at} tone="sky" opacity={1 - ramp(s.fly, 0.92, 1)} r={6} shadow={!overLlm(at)} />
      })()}
    </g>
  )
}

/** Answer tokens arc from the LLM to the client screen, one after another. */
function Tokens({ s }: { s: State }) {
  if (s.step !== 'stream') return null
  const out = []
  for (let i = 0; i < TOKENS; i++) {
    const start = (i / TOKENS) * 0.72
    const p = ramp(s.stream, start, start + 0.28)
    if (p <= 0 || p >= 1) continue
    const q = easeInOut(p)
    const at = hop(LLM_TOP, CLIENT_TOP, q, STREAM_LIFT)
    const trail = [0.04, 0.08].map((d) => hop(LLM_TOP, CLIENT_TOP, q - d, STREAM_LIFT))
    out.push(<Marble key={i} at={at} trail={trail} tone="teal" r={4.6} shadow={!overLlm(at)} />)
  }
  return <g>{out}</g>
}
