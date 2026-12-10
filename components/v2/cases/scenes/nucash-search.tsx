import { clamp, easeInOut, easeOut, ramp } from '../motion'
import { Callout, HandNote, MonoLabel } from '../iso/callout'
import { INK, TONES, shade } from '../iso/palette'
import { Vec2, Vec3, plateOrigin } from '../iso/projection'
import IsoScene, { useIso } from '../iso/scene'
import { IsoBox, IsoQuad, IsoSlab, Plate, Shadow } from '../iso/shapes'
import { MarbleOnTrack, Route, Track } from '../iso/track'
import { Frame, defineTimeline } from '../timeline'
import { SceneProps } from '../scene-props'
import { useSceneLoop } from '../use-scene-loop'

const TIMELINE = defineTimeline([
  { id: 'request', caption: 'A search leaves the app for MySQL.', ms: 1400 },
  { id: 'scan', caption: 'No usable index: MySQL reads the table row after row.', ms: 4600 },
  { id: 'answer', caption: 'The answer comes back after about 140 s.', ms: 1100 },
  { id: 'build', caption: 'Add the right index. Put a query cache in front.', ms: 2000 },
  { id: 'snap', caption: 'Same search, straight down the index to its row: 210 ms.', ms: 1300 },
  { id: 'repeat', caption: 'A repeat search stops at the cache.', ms: 1200 },
  { id: 'settle', caption: '140 s → 210 ms.', ms: 2600 },
  { id: 'reset', caption: 'Rewind.', ms: 1000 },
] as const)
type Step = (typeof TIMELINE.steps)[number]['id']

const SIZE: Vec2 = [640, 450]
const UNIT = 26
const PLATE_SIZE = { w: 15, d: 8.6 }
const ORIGIN = plateOrigin(SIZE[0], PLATE_SIZE, UNIT, 104)

const CLIENT_BASE = { x: 0.9, y: 5.9, w: 2.3, d: 1.5, h: 0.22 }
const CLIENT_SCREEN = { x: 1.0, y: 5.75, z: 0.22, w: 2.1, d: 0.16, h: 1.55 }
const API = { x: 4.4, y: 3.1, w: 2.2, d: 2.1, h: 3.2 }
const CACHE = { x: 7.25, y: 5.15, w: 1.5, d: 1.5 }
const DB = { x: 9.6, y: 0.8, w: 4.6, d: 5.2, h: 1.0 }
const COLS = 6
const ROWS = 8

const ROUTE_DB: Route = [[3.2, 6.6], [5.5, 6.6], [5.5, 4.15], [10.4, 4.15]]
const ROUTE_CACHE: Route = [[3.2, 6.6], [5.5, 6.6], [5.5, 4.15], [8.0, 4.15], [8.0, 5.9]]
const CACHE_BRANCH: Route = [[8.0, 4.15], [8.0, 5.9]]

const IDX_ROOT: Vec2 = [11.9, 3.4]
const IDX_NODE = 0.5
const IDX_NODES: Vec3[] = (
  [
    [0, 0, 3.7],
    [-1.1, 1.1, 2.75],
    [1.1, -1.1, 2.75],
    [-1.65, 1.65, 1.85],
    [-0.55, 0.55, 1.85],
    [0.55, -0.55, 1.85],
    [1.65, -1.65, 1.85],
  ] as const
).map(([dx, dy, z]) => [IDX_ROOT[0] + dx, IDX_ROOT[1] + dy, z])
const IDX_EDGES: Array<[number, number]> = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]]
const HIT_PATH = [0, 1, 4]
const LEAF = IDX_NODES[4]
const HIT_CELL =
  Math.floor((LEAF[1] - DB.y) / (DB.d / ROWS)) * COLS + Math.floor((LEAF[0] - DB.x) / (DB.w / COLS))

/** Values every part of the scene reads, derived once per frame. */
function derive(frame: Frame<Step>) {
  const at = frame.at
  const step = frame.step.id
  const env = 1 - easeInOut(at('reset'))
  const slowTrip = clamp((frame.elapsed - TIMELINE.steps[0].start) / (TIMELINE.steps[2].end - TIMELINE.steps[0].start))
  const snap = at('snap')
  const repeat = at('repeat')
  return {
    step,
    env,
    slowTrip,
    scan: at('scan'),
    scanFade: 1 - ramp(at('build'), 0, 0.6),
    index: easeOut(at('build')) * env,
    cache: easeOut(ramp(at('build'), 0.25, 1)) * env,
    snapOut: easeInOut(ramp(snap, 0, 0.35)),
    beam: ramp(snap, 0.3, 0.5),
    snapBack: easeInOut(ramp(snap, 0.55, 0.9)),
    hitLit: snap >= 0.4 && step !== 'reset' ? 1 : step === 'reset' ? env : 0,
    repeatOut: easeOut(ramp(repeat, 0, 0.4)),
    repeatBack: easeInOut(ramp(repeat, 0.45, 0.85)),
    flash: step === 'repeat' ? 1 - ramp(repeat, 0.38, 0.75) : 0,
    busy: step === 'request' || step === 'scan' || step === 'answer' || step === 'snap' || step === 'repeat',
  }
}
type State = ReturnType<typeof derive>

export default function NucashSearchScene({ study }: SceneProps) {
  const { ref, frame } = useSceneLoop(TIMELINE, 'settle')
  const s = derive(frame)
  return (
    <IsoScene study={study} frame={frame} loopRef={ref} size={SIZE} unit={UNIT} origin={ORIGIN}>
      <Plate {...PLATE_SIZE} caption="SEARCH PATH" />
      <Shadow {...CLIENT_SCREEN} />
      <Shadow {...API} />
      <Shadow {...DB} length={0.6} />
      <Shadow {...CACHE} h={s.cache * 2.1} />

      <Track route={ROUTE_DB} />
      <Track route={CACHE_BRANCH} opacity={0.3 + 0.7 * s.cache} />
      <Marbles s={s} />

      <Client s={s} />
      <ApiServer s={s} elapsed={frame.elapsed} />
      <CacheTower s={s} />
      <Database s={s} />
      <IndexTree s={s} />
      <Beam s={s} />

      <Readout s={s} />
      <Callout anchor={[1.6, 5.83, 1.6]} dx={-24} dy={-34} title="client" sub="search box" />
      <Callout anchor={[5.5, 4.15, API.h]} dx={40} dy={-46} title="API" sub="search endpoint" />
      <Callout anchor={[14.2, 4.6, 0.5]} dx={-14} dy={78} title="MySQL" sub="the table searched" ink="ice" />
      <Callout
        anchor={[IDX_ROOT[0] + 0.25, IDX_ROOT[1] - 0.25, 4.2]}
        dx={40}
        dy={-30}
        title="index"
        sub="by key, not by row"
        opacity={ramp(s.index, 0.6, 1)}
      />
      <Callout
        anchor={[7.5, 6.65, 0.6]}
        dx={-64}
        dy={46}
        title="query cache"
        sub="repeats stop here"
        opacity={ramp(s.cache, 0.7, 1)}
      />
    </IsoScene>
  )
}

function Marbles({ s }: { s: State }) {
  const slow =
    s.step === 'request' ? { p: easeInOut(ramp(s.slowTrip, 0, 0.2)) * 0.995, show: true }
    : s.step === 'answer' ? { p: 1 - easeInOut(ramp(s.slowTrip, 0.86, 1)), show: s.slowTrip < 0.995 }
    : { p: 1, show: false }
  return (
    <g>
      {slow.show && <MarbleOnTrack route={ROUTE_DB} p={slow.p} tone="coral" />}
      {s.step === 'snap' && s.snapOut < 1 && <MarbleOnTrack route={ROUTE_DB} p={s.snapOut} tone="teal" trail={0.06} />}
      {s.step === 'snap' && s.snapBack > 0 && s.snapBack < 1 && (
        <MarbleOnTrack route={ROUTE_DB} p={1 - s.snapBack} tone="teal" trail={0.06} />
      )}
      {s.step === 'repeat' && s.repeatBack < 1 && (
        <MarbleOnTrack route={ROUTE_CACHE} p={0.93 * (s.repeatBack > 0 ? 1 - s.repeatBack : s.repeatOut)} tone="sky" trail={0.04} />
      )}
    </g>
  )
}

function Client({ s }: { s: State }) {
  const iso = useIso()
  const face = CLIENT_SCREEN.y + CLIENT_SCREEN.d
  const showResults = s.step === 'build' || s.step === 'settle' || (s.step === 'answer' && s.slowTrip > 0.99) || (s.step === 'snap' && s.snapBack >= 1) || (s.step === 'repeat' && s.repeatBack >= 1)
  return (
    <g>
      <IsoBox {...CLIENT_BASE} color={TONES.sky} />
      <IsoBox {...CLIENT_SCREEN} color={TONES.sky} />
      <IsoQuad face="left" x={1.15} y={face} z={0.38} w={1.8} h={1.24} fill="#0b2545" stroke={INK} strokeWidth={0.8} />
      <IsoQuad face="left" x={1.35} y={face} z={1.2} w={1.4} h={0.22} fill="#e6f1ff" />
      {[0.95, 0.75, 0.55].map((z, i) => {
        const [x1, y1] = iso.at(1.35, face, z)
        const [x2, y2] = iso.at(2.5 - i * 0.2, face, z)
        return <line key={z} x1={x1} y1={y1} x2={x2} y2={y2} stroke={TONES.teal} strokeWidth={2.5} strokeLinecap="round" opacity={showResults ? 0.9 : 0} />
      })}
    </g>
  )
}

function ApiServer({ s, elapsed }: { s: State; elapsed: number }) {
  const iso = useIso()
  const face = API.y + API.d
  const leds = []
  for (let k = 0; k < 4; k++)
    for (let j = 0; j < 4; j++) {
      const [lx, ly] = iso.at(API.x + 0.35 + j * 0.28, face, (API.h * (k + 0.5)) / 4)
      const i = k * 4 + j
      const on = Math.sin(elapsed / (s.busy ? 70 : 450) + i * 1.7) > (s.busy ? -0.1 : 0.55)
      leds.push(<ellipse key={i} cx={lx} cy={ly} rx={2.2} ry={1.8} fill={on ? (i % 5 === 2 ? TONES.amber : TONES.teal) : '#24325a'} stroke={INK} strokeWidth={0.6} />)
    }
  return (
    <g>
      <IsoSlab {...API} color={TONES.lavender} grooves={3} />
      {leds}
    </g>
  )
}

function CacheTower({ s }: { s: State }) {
  const slab = 0.58
  const gap = 0.12
  const height = s.cache * 3 * (slab + gap)
  const color = s.flash > 0 ? shade(TONES.amber, 0.55 * s.flash) : TONES.amber
  return (
    <g>
      {[0, 1, 2].map((i) => {
        const z = i * (slab + gap)
        const visible = clamp(height - z, 0, slab)
        if (visible <= 0.01) return null
        return <IsoBox key={i} {...CACHE} z={z} h={visible} color={i === 2 ? color : shade(TONES.amber, -0.06 * (2 - i))} />
      })}
    </g>
  )
}

function Database({ s }: { s: State }) {
  const cw = DB.w / COLS
  const rh = DB.d / ROWS
  const inset = 0.07
  const lit = Math.floor(s.scan * COLS * ROWS)
  const scanning = s.step === 'scan'
  const scanned = s.scan > 0 && s.scanFade > 0
  const cells = []
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c
      let fill = '#7a3d45'
      let opacity = 1
      if (scanning && i === lit) fill = '#fff3d6'
      else if (scanned && i < lit) {
        fill = TONES.coral
        opacity = 0.35 + 0.65 * s.scanFade
      }
      if (i === HIT_CELL && s.hitLit > 0) {
        fill = TONES.teal
        opacity = s.hitLit
      }
      cells.push(
        <IsoQuad
          key={i}
          face="top"
          x={DB.x + c * cw + inset}
          y={DB.y + r * rh + inset}
          z={DB.h}
          w={cw - inset * 2}
          d={rh - inset * 2}
          fill={fill}
          opacity={opacity}
          stroke={INK}
          strokeWidth={0.4}
          strokeOpacity={0.5}
        />,
      )
    }
  return (
    <g>
      <IsoSlab {...DB} color={TONES.coral} grooves={2} />
      <IsoQuad face="top" x={DB.x} y={DB.y} z={DB.h} w={DB.w} d={DB.d} fill="#5a2a34" />
      {cells}
    </g>
  )
}

function IndexTree({ s }: { s: State }) {
  const iso = useIso()
  if (s.index <= 0) return null
  const lit = s.step === 'snap' || s.step === 'repeat' || s.step === 'settle' || s.step === 'reset'
  return (
    <g opacity={clamp(s.index * 3)}>
      {IDX_EDGES.map(([a, b], i) => {
        const grow = clamp(s.index * 7 - i - 1)
        if (grow <= 0) return null
        const [x1, y1] = iso.at(...IDX_NODES[a])
        const B = IDX_NODES[b]
        const [x2, y2] = iso.at(B[0], B[1], B[2] + IDX_NODE)
        const on = lit && HIT_PATH.includes(a) && HIT_PATH.includes(b)
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x1 + (x2 - x1) * grow}
            y2={y1 + (y2 - y1) * grow}
            stroke={on ? TONES.teal : '#8fa3c7'}
            strokeWidth={on ? 2.4 : 1.1}
            strokeDasharray={on ? undefined : '3 3'}
          />
        )
      })}
      {IDX_NODES.map(([x, y, z], i) => {
        const grow = easeBackOut(clamp(s.index * 7 - i))
        if (grow <= 0) return null
        const size = IDX_NODE * grow
        const on = lit && HIT_PATH.includes(i)
        return (
          <IsoBox
            key={i}
            x={x - size / 2}
            y={y - size / 2}
            z={z + (IDX_NODE - size) / 2}
            w={size}
            d={size}
            h={size}
            color={on ? TONES.teal : TONES.lavender}
          />
        )
      })}
    </g>
  )
}

function Beam({ s }: { s: State }) {
  const iso = useIso()
  if (s.step !== 'snap' || s.beam <= 0 || s.snapBack >= 1) return null
  const [x1, y1] = iso.at(LEAF[0], LEAF[1], LEAF[2])
  const [, y2] = iso.at(LEAF[0], LEAF[1], DB.h)
  const ye = y1 + (y2 - y1) * s.beam
  return (
    <g>
      <line x1={x1} y1={y1} x2={x1} y2={ye} stroke={TONES.teal} strokeWidth={7} opacity={0.35} filter={iso.ref('glow')} />
      <line x1={x1} y1={y1} x2={x1} y2={ye} stroke={TONES.teal} strokeWidth={2} />
    </g>
  )
}

function Readout({ s }: { s: State }) {
  const slow = s.step === 'request' || s.step === 'scan' || s.step === 'answer' || s.step === 'build'
  let value: string
  if (slow) {
    const seconds = 140 * Math.pow(s.slowTrip, 1.6)
    value = `${seconds >= 100 ? seconds.toFixed(0) : seconds.toFixed(1)} s`
  } else {
    value = `${Math.round(210 * (s.step === 'snap' ? easeOut(ramp(s.snapOut + s.snapBack, 0, 2)) : 1))} ms`
  }
  return (
    <g opacity={s.step === 'reset' ? s.env : 1}>
      <MonoLabel x={28} y={36}>request time</MonoLabel>
      <HandNote x={26} y={78} size={44} color={slow ? TONES.coral : TONES.teal}>
        {value}
      </HandNote>
    </g>
  )
}

function easeBackOut(p: number) {
  const c = 1.7
  return p <= 0 ? 0 : 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2)
}
