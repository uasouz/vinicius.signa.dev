import { easeInOut, lerp, pointAlong, ramp } from './motion'
import { COLOR, Edge, Node, Packet, SvgText, Tone } from './primitives'
import SceneFrame from './scene-frame'
import { SceneProps } from './scene-props'
import { defineTimeline, Frame } from './timeline'
import { useScenePlayback } from './use-scene-playback'

const SLOW_SECONDS = 140
const FAST_SECONDS = 0.21
const HEIGHT = 244

const timeline = defineTimeline([
  { id: 'before', ms: 4400, caption: 'Before: every search makes the database scan everything.' },
  { id: 'reply', ms: 1000, caption: 'About 140 seconds later, the answer finally arrives.' },
  { id: 'index', ms: 1500, caption: 'Fix 1: index the data correctly, so the database jumps to the match.' },
  { id: 'cache', ms: 1100, caption: 'Fix 2: cache queries, so repeats skip the database.' },
  { id: 'fast', ms: 2300, caption: 'After: the same search answers in 210 ms.' },
  { id: 'repeat', ms: 2300, caption: 'A repeat search is served by the cache. The database is not touched.' },
])
type StepId = (typeof timeline.steps)[number]['id']

const APP = { x: 4, y: 100, w: 96, h: 56 }
const API = { x: 172, y: 100, w: 96, h: 56 }
const DB = { x: 340, y: 100, w: 96, h: 56 }
const CACHE = { x: 172, y: 8, w: 96, h: 48 }
const center = (n: { x: number; y: number; w: number; h: number }) => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 })

const ROW_Y = center(APP).y
const OUT_PATH = [center(APP), center(API), center(DB)]
const BACK_PATH = [center(DB), center(API), center(APP)]
const ROUND_TRIP = [center(APP), center(API), center(DB), center(API), center(APP)]
const CACHE_TRIP = [center(APP), center(API), center(CACHE), center(API), center(APP)]

const CELL_COLS = 8
const CELL_ROWS = 3
const CELLS = CELL_COLS * CELL_ROWS
const INDEX_HITS = [9, 10]

/** The timer climbs in plain seconds, then falls on a log scale so 140 s to 210 ms reads as a drop. */
function readTimer({ at }: Frame<StepId>) {
  const climbing = at('before') * SLOW_SECONDS
  const drop = easeInOut(ramp(at('fast'), 0, 0.85))
  const seconds = at('fast') > 0 ? SLOW_SECONDS * Math.pow(FAST_SECONDS / SLOW_SECONDS, drop) : climbing
  const fill =
    at('fast') > 0
      ? Math.max(Math.log(seconds / FAST_SECONDS) / Math.log(SLOW_SECONDS / FAST_SECONDS), 0.02)
      : seconds / SLOW_SECONDS
  return { seconds, fill, dropping: at('fast') > 0 }
}

function formatDuration(seconds: number) {
  if (seconds >= 10) return `${Math.round(seconds)} s`
  if (seconds >= 1) return `${seconds.toFixed(1)} s`
  if (seconds === 0) return '0.0 s'
  return `${Math.round(seconds * 1000)} ms`
}

export default function SearchLatencyScene({ study }: SceneProps) {
  const playback = useScenePlayback(timeline)
  const { frame } = playback
  const { at } = frame

  // Packet: slow and red on the way to a full scan, quick and teal after the fixes.
  const slowOut = ramp(at('before'), 0, 0.28)
  const slowBack = at('reply')
  const fastRun = easeInOut(ramp(at('fast'), 0, 0.85))
  const cacheRun = easeInOut(ramp(at('repeat'), 0, 0.85))
  const packet =
    at('repeat') > 0
      ? { point: pointAlong(CACHE_TRIP, cacheRun), run: cacheRun, tone: 'good' as Tone }
      : at('fast') > 0
        ? { point: pointAlong(ROUND_TRIP, fastRun), run: fastRun, tone: 'good' as Tone }
        : at('reply') > 0
          ? { point: pointAlong(BACK_PATH, easeInOut(slowBack)), run: slowBack, tone: 'bad' as Tone }
          : { point: pointAlong(OUT_PATH, easeInOut(slowOut)), run: slowOut, tone: 'bad' as Tone }
  const flying = packet.run > 0 && packet.run < 1

  // Database: full scan paints every cell red, the index lookup touches two.
  const indexed = at('index') >= 0.3
  const scanned = Math.floor(ramp(at('before'), 0.28, 1) * CELLS)
  const lit = (i: number) => {
    if (indexed) return at('fast') >= 0.35 && INDEX_HITS.includes(i) ? COLOR.good : COLOR.neutral
    return i < scanned ? COLOR.bad : COLOR.neutral
  }
  const dbTone: Tone = indexed ? 'good' : at('before') >= 0.28 ? 'bad' : 'neutral'
  const dbTag = indexed ? 'index lookup' : at('before') >= 0.28 ? 'full scan' : ''
  const cacheIn = ramp(at('cache'), 0, 0.6)
  const repeatHit = at('repeat') >= 0.4

  const timer = readTimer(frame)
  const reading = {
    value: formatDuration(timer.seconds),
    fill: timer.fill,
    tone: (timer.dropping && at('fast') >= 0.6 ? 'good' : at('before') > 0 ? 'bad' : 'neutral') as Tone,
  }

  return (
    <SceneFrame study={study} timeline={timeline} playback={playback} height={HEIGHT} reading={reading}>
      <Edge from={{ x: APP.x + APP.w, y: ROW_Y }} to={{ x: API.x, y: ROW_Y }} />
      <Edge from={{ x: API.x + API.w, y: ROW_Y }} to={{ x: DB.x, y: ROW_Y }} />
      <Edge
        from={{ x: center(API).x, y: API.y }}
        to={{ x: center(API).x, y: CACHE.y + CACHE.h }}
        tone="good"
        dashed
        opacity={cacheIn}
      />

      {/* drawn before the nodes, so a packet slips behind a box instead of covering its label */}
      <Packet at={packet.point} tone={packet.tone} opacity={flying ? 1 : 0} />

      <Node {...APP} label="App" />
      <Node {...API} label="/search" sub="API" />
      <g opacity={lerp(1, 0.45, ramp(at('repeat'), 0, 0.3))}>
        <Node {...DB} label="MySQL" tone={dbTone} />
        <SvgText x={DB.x + DB.w} y={DB.y + DB.h + 24} anchor="end" tone={dbTone === 'neutral' ? 'muted' : dbTone}>
          {dbTag}
        </SvgText>
        {Array.from({ length: CELLS }, (_, i) => (
          <rect
            key={i}
            x={DB.x + (i % CELL_COLS) * 12}
            y={DB.y + DB.h + 40 + Math.floor(i / CELL_COLS) * 12}
            width={9}
            height={9}
            rx={2}
            fill={lit(i)}
          />
        ))}
      </g>

      <Node {...CACHE} label="cache" tone="good" opacity={cacheIn} />
      <SvgText x={CACHE.x + CACHE.w + 10} y={CACHE.y + 30} anchor="start" tone="good" opacity={repeatHit ? 1 : 0}>
        cache hit
      </SvgText>

    </SceneFrame>
  )
}
