import { easeInOut, easeOut, lerp, pointAlong, ramp, stagger } from './motion'
import { COLOR, Edge, Node, Packet, SvgText, Tone } from './primitives'
import SceneFrame from './scene-frame'
import { SceneProps } from './scene-props'
import { defineTimeline } from './timeline'
import { useScenePlayback } from './use-scene-playback'

const SLOW_WEEKS = 12
const FAST_WEEKS = 2
const HEIGHT = 302

const timeline = defineTimeline([
  { id: 'copies', ms: 4200, caption: 'Before: each team builds its own copies of auth, observability and orchestration.' },
  { id: 'collapse', ms: 2200, caption: 'Then: those blocks collapse into one shared platform layer.' },
  { id: 'shrink', ms: 1800, caption: 'Each team’s lane shrinks to its own product code.' },
  { id: 'ship', ms: 1800, caption: 'Teams ship reliable, secure, uniform services with less effort.' },
])

const TEAMS = ['Team A', 'Team B', 'Team C']
const BLOCKS = ['auth', 'observability', 'orchestration']
const COL_X = [2, 150, 298]
const COL_W = 136
const COL_BOTTOM = 204
const TOP_BEFORE = 10
const TOP_AFTER = 130
const CHIP_W = 130
const CHIP_H = 32
const CHIP_Y0 = TOP_BEFORE + 40
const CHIP_GAP = 40
const PLATFORM = { x: 2, y: 214, w: 432, h: 84 }
const SLOT_Y = PLATFORM.y + 40
const SHIP_Y = COL_BOTTOM - 17

const chipX = (col: number) => COL_X[col] + (COL_W - CHIP_W) / 2
const colCenter = (col: number) => COL_X[col] + COL_W / 2

function formatWeeks(weeks: number) {
  const n = Math.round(weeks)
  return `${n} ${n === 1 ? 'week' : 'weeks'}`
}

export default function PlatformLayerScene({ study }: SceneProps) {
  const playback = useScenePlayback(timeline)
  const { at } = playback.frame

  const collapse = easeInOut(ramp(at('collapse'), 0, 0.8))
  const top = lerp(TOP_BEFORE, TOP_AFTER, easeInOut(at('shrink')))
  const platformIn = ramp(at('collapse'), 0.35, 1)

  // Delivery time: climbs to 12 weeks while teams rebuild, then falls to 2 as lanes shrink.
  const weeks =
    at('shrink') > 0
      ? lerp(SLOW_WEEKS, FAST_WEEKS, easeInOut(at('shrink')))
      : SLOW_WEEKS * easeOut(at('copies'))
  const reading = {
    value: formatWeeks(weeks),
    fill: weeks / SLOW_WEEKS,
    tone: (at('shrink') >= 0.5 ? 'good' : at('copies') > 0 ? 'bad' : 'neutral') as Tone,
  }

  // Work packets: slow through every copy before, a short hop after.
  const packets = TEAMS.map((_, col) => {
    if (at('ship') > 0) {
      const t = ramp(at('ship'), col * 0.1, 0.8 + col * 0.1) * 2
      const run = t >= 2 ? 1 : t % 1
      return { run, tone: 'good' as Tone, point: pointAlong([{ x: colCenter(col), y: top + 18 }, { x: colCenter(col), y: SHIP_Y }], easeInOut(run)) }
    }
    const run = ramp(at('copies'), 0.3 + col * 0.06, 1)
    return {
      run,
      tone: 'bad' as Tone,
      point: pointAlong([{ x: colCenter(col), y: TOP_BEFORE + 18 }, { x: colCenter(col), y: SHIP_Y }], run),
    }
  })

  return (
    <SceneFrame study={study} timeline={timeline} playback={playback} height={HEIGHT} reading={reading}>
      {/* shared layer: a faint ghost before, the real thing after the collapse */}
      <rect
        x={PLATFORM.x}
        y={PLATFORM.y}
        width={PLATFORM.w}
        height={PLATFORM.h}
        rx={8}
        fill={COLOR.card}
        fillOpacity={platformIn}
        stroke={platformIn > 0.5 ? COLOR.good : COLOR.neutral}
        strokeWidth={2}
        strokeDasharray={platformIn > 0.5 ? undefined : '5 4'}
      />
      <SvgText x={PLATFORM.x + PLATFORM.w / 2} y={PLATFORM.y + 26} tone="muted" opacity={1 - ramp(at('collapse'), 0, 0.4)}>
        no shared layer
      </SvgText>
      <SvgText x={PLATFORM.x + PLATFORM.w / 2} y={PLATFORM.y + 26} tone="good" opacity={platformIn}>
        shared platform
      </SvgText>
      {BLOCKS.map((block, slot) => (
        <Node key={block} x={chipX(slot)} y={SLOT_Y} w={CHIP_W} h={CHIP_H} label={block} tone="good" opacity={platformIn} />
      ))}

      {TEAMS.map((team, col) => (
        <g key={team}>
          <Edge from={{ x: colCenter(col), y: COL_BOTTOM }} to={{ x: colCenter(col), y: PLATFORM.y }} tone="good" opacity={platformIn} />
          {/* outline of the lane it used to be, so the saved space stays visible */}
          <rect
            x={COL_X[col]}
            y={TOP_BEFORE}
            width={COL_W}
            height={COL_BOTTOM - TOP_BEFORE}
            rx={8}
            fill="none"
            stroke={COLOR.neutral}
            strokeWidth={1.5}
            strokeDasharray="5 4"
            opacity={0.7 * ramp(at('shrink'), 0, 0.5)}
          />
          <SvgText x={colCenter(col)} y={(TOP_BEFORE + TOP_AFTER) / 2 + 6} tone="good" opacity={ramp(at('shrink'), 0.5, 1)}>
            −{SLOW_WEEKS - FAST_WEEKS} weeks
          </SvgText>
          <rect
            x={COL_X[col]}
            y={top}
            width={COL_W}
            height={COL_BOTTOM - top}
            rx={8}
            fill={COLOR.card}
            fillOpacity={0.5}
            stroke={COLOR.neutral}
            strokeWidth={1.5}
          />
          <SvgText x={colCenter(col)} y={top + 24} tone="accent">
            {team}
          </SvgText>
          <SvgText x={colCenter(col)} y={COL_BOTTOM - 8} tone="muted">
            ship
          </SvgText>
          <Packet at={packets[col].point} tone={packets[col].tone} opacity={packets[col].run > 0 && packets[col].run < 1 ? 1 : 0} />
          {BLOCKS.map((block, slot) => {
            const appear = stagger(ramp(at('copies'), 0, 0.7), col * 3 + slot, 9, 0.3)
            const homeY = CHIP_Y0 + slot * CHIP_GAP
            return (
              <Node
                key={block}
                x={lerp(chipX(col), chipX(slot), collapse)}
                y={lerp(homeY, SLOT_Y, collapse)}
                w={CHIP_W}
                h={CHIP_H}
                label={block}
                tone="bad"
                opacity={appear * (1 - ramp(at('collapse'), 0.6, 1))}
              />
            )
          })}
        </g>
      ))}
    </SceneFrame>
  )
}
